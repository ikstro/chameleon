# [ОТЛОЖЕНО] Ручной режим: замки на отдельных шейдах (per-theme)

> Статус: **отложено**. Делается ПОСЛЕ рефактора `regenerateLightShades` (см. отдельный план рефактора). Этот документ — спецификация клиентской фичи, к реализации не приступать без отдельного решения.

## Контекст (запрос клиентов)

Нужно управлять концами растяжки. Сейчас единственная ручка — базовый цвет: он кладётся в середину (500), концы достраиваются по жёстко зашитым константам алгоритма; правка отдельного шейда невозможна — любое изменение пересчитывает весь ряд. Главный кейс: в тёмной теме нужен серый (а не чёрный) тёмный фон — крайний тёмный шейд с оттенком серого и плавный переход от середины к нему.

Решения по продукту:
1. **Любой шейд + замки** — закрепить (lock) любой шейд с произвольным цветом; пересчёт «обтекает» закреплённые точки.
2. **Отдельно по темам** — у dark свои замки, переживающие авто-вывод из light (частичный отказ от инварианта «light = источник правды» для закреплённых шейдов).
3. **Полный color picker** — выбор любого цвета.

Итог: каждый шейд получает флаг `locked`. Закреплённый шейд хранит ручной цвет; незакреплённые между «якорями» (концы + база + замки) интерполируются перцептивно (LAB через colord `mix`). Когда замков нет — поведение алгоритма не меняется.

## Предусловие

Опирается на хелпер `regenerateLightShades(baseColor, shadeCount, a11yMode, existingShades?)` из storeActions (создаётся в рамках рефактора). Здесь он расширяется поддержкой замков.

## Модель данных

[src/types.ts](src/types.ts#L20-L24) — в `ColorShade` добавить `locked?: boolean`. Поле `value` уже хранит цвет (для закреплённых — ручной). Персист и экспорт менять не нужно: шейды лежат в `global.palettes`, экспортируются по `value`. Обратная совместимость: `undefined` = не заперт.

## Ядро: интерполяция вокруг замков

Новый файл `src/utils/shadeLocks.ts`:

```
applyLockedShades(generated: ColorShade[], previous?: ColorShade[]): ColorShade[]
```
- Переносит `locked` + ручной `value` из `previous` в `generated` **по совпадению `name`** (имена уникальны: '50','100',… — устойчиво к смене кол-ва шейдов).
- Если замков нет → вернуть `generated` без изменений (нулевая регрессия).
- Иначе: якоря = индексы `{ 0, baseIndex (isBase), last }` ∪ индексы замков. Закреплённым — ручной `value`; концам/базе — алгоритмический. Для каждой пары соседних якорей `(a,b)` незакреплённые `i` между = `colord(value[a]).mix(value[b], (i-a)/(b-a)).toHex()`.
- Результат: гладкий ряд через закреплённые точки; половина ряда вне замков остаётся алгоритмической (кейс «от середины к тёмному краю»).

colord c `mix`-плагином уже подключён ([darkThemeGenerator.ts:1-9](src/utils/darkThemeGenerator.ts#L1-L9)).

## Сохранение замков при регенерации

**Light** — добавить `applyLockedShades(newShades, existingShades)` внутри `regenerateLightShades`. `addPalette` — без изменений (нет previous).

**Dark** ([src/utils/darkThemeGenerator.ts](src/utils/darkThemeGenerator.ts)) — `generateDarkTheme` делается единственным «хранителем» dark-замков. После сборки `darkPalettes` (обе ветки: a11y [L231-396](src/utils/darkThemeGenerator.ts#L231-L396) и обычная `transformPalette` [L420](src/utils/darkThemeGenerator.ts#L420)) для каждой палитры найти прежнюю dark-палитру `store.global.dark` по `name` и прогнать `applyLockedShades(generatedDark, previousDark.shades)`. Это и даёт «отвязку»: при изменении light dark-замки выживают. Большой рефактор файла НЕ делать — только аддитивный пост-проход в конце.

## Новые экшены (по `store.activeTheme`)

В `globalTokenActions`:
- `setShadeColor(paletteId, shadeIndex, color)` — в активной теме: шейду `value=color, locked=true`, затем `applyLockedShades` по палитре. Если тема `light` → потом `generateDarkTheme()` (dark пере-выведется, сохранив свои замки). Если `dark` → только запись в dark, **без** `generateDarkTheme`.
- `toggleShadeLock(paletteId, shadeIndex)` — lock: `locked=true` с текущим `value`. Unlock: `locked=false`, затем перегенерировать ряд из `baseColor` (light — через `regenerateLightShades`; dark — через `generateDarkTheme`) + `applyLockedShades` с оставшимися замками → шейд вернётся к алгоритмическому.

Маппинг dark→light по `name` уже есть в соседних экшенах ([L126-134](src/storeActions.ts#L126-L134)).

## UI

Новый `src/components/ShadeEditorPopover.tsx` — лёгкий popover через портал (паттерн `Tooltip` из [ColorBox.tsx:16-41](src/components/ColorBox.tsx#L16-L41)). Содержит: нативный `<input type="color">` (как в [ColorPaletteRow.tsx:206-216](src/components/ColorPaletteRow.tsx#L206-L216)), hex-инпут, переключатель Lock/Unlock (`Toggle` из [src/components/ui/toggle.tsx](src/components/ui/toggle.tsx)), кнопку Copy. Правка цвета → авто-lock.

[src/components/ColorBox.tsx](src/components/ColorBox.tsx) — **клик по свотчу открывает редактор** (popover). Текущее «клик = копировать» убирается, копирование — кнопкой Copy внутри popover. Бейдж-замок поверх закреплённого свотча (`locked`).

Проброс пропсов `paletteId / shadeIndex / theme / locked` + колбэков `onSetColor / onToggleLock` через [ColorPaletteRow.tsx:255-277](src/components/ColorPaletteRow.tsx#L255-L277) из `GlobalTokens.tsx`.

## Граничные случаи

- Замков нет → вывод алгоритма без изменений.
- Уменьшение кол-ва шейдов ниже имени с замком → замок теряется (нет совпадения по `name`). Приемлемо.
- A11Y-переключение / смена базы → имена сохраняются, замки переносятся по `name`.
- Reset (`chameleon-tokens-storage`) → замки очищаются вместе со стором.

## Решённое по UX

- Клик по свотчу = открыть редактор; копирование — кнопкой в popover.
- Индикатор ручного режима — бейдж-замок поверх свотча (отдельный индикатор на строке палитры не делаем).

## Verification

`npm run build` (тестов/линтера нет). Затем ручной тест в Figma:
1. Light: lock крайний тёмный шейд, задать цвет → промежуточные пересчитались, остальные не тронуты.
2. Dark: крайнему тёмному задать тёмно-серый, lock → серый фон.
3. Сменить базу палитры в light → dark-серый замок выжил, незакреплённые dark пере-вывелись.
4. Сменить кол-во шейдов / A11Y → замки с существующими именами на месте.
5. Export → закреплённые `value` ушли в экспорт.
6. Reload → замки восстановились из localStorage.
