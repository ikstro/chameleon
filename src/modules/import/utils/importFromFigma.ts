import { useTokensStore } from '../../../store';
import { ColorPalette, ColorShade } from '../../../types';
import { globalTokenActions } from '../../../storeActions';
import { generateA11yColorShades } from '../../../utils/colorShadeGenerator';
import { generateShades } from '../../../store';
import { generateDarkTheme } from '../../../utils/darkThemeGenerator';

// Функция для изменения режима a11y с корректным обновлением палитр
const changeA11yMode = (newMode: boolean) => {
  // Обновляем состояние
  useTokensStore.setState({ a11yMode: newMode });
  
  // Получаем обновленное состояние
  const updatedStore = useTokensStore.getState();
  const { global } = updatedStore;
  const theme = 'light';
  const { shadeCount } = global[theme];
  
  // Пересоздаем палитры вручную
  const updatedPalettes = global[theme].palettes.map(palette => {
    const { baseColor, shades: existingShades } = palette;
    
    // Генерируем новые оттенки используя правильный алгоритм
    let newShades;
    if (newMode) {
      // Используем A11Y алгоритм
      const result = generateA11yColorShades(baseColor, shadeCount);
      newShades = result.colors.map((color, index) => ({
        name: index < existingShades.length 
              ? existingShades[index].name 
              : (index === 0 ? '50' : `${index * 100}`),
        value: color,
        isBase: index === result.baseColorIndex
      }));
    } else {
      // Используем стандартный алгоритм
      newShades = generateShades(baseColor, shadeCount, existingShades);
    }
    
    return {
      ...palette,
      shades: newShades
    };
  });
  
  // Обновляем хранилище
  useTokensStore.setState({
    global: {
      ...global,
      [theme]: {
        ...global[theme],
        palettes: updatedPalettes
      }
    }
  });
  
  // Пересоздаем темную тему
  generateDarkTheme();
};

interface FigmaVariable {
  id: string;
  name: string;
  type?: string;
  resolvedType?: string;
  description?: string;
  valuesByMode?: Record<string, any>;
  values?: Record<string, any>;
  resolvedValuesByMode?: Record<string, any>;
  scopes?: string[];
  hiddenFromPublishing?: boolean;
  codeSyntax?: Record<string, any>;
  metadata?: {
    isBase?: boolean;
    originalLightHex?: string | null;
    originalDarkHex?: string | null;
    lightIndex?: number;
    darkIndex?: number;
    paletteInfo?: {
      lightIndex?: number;
      darkIndex?: number;
    };
    a11yMode?: string;
  };
}

export interface FigmaVariablesExport {
  id: string;
  name: string;
  modes: Record<string, string>;
  variables?: FigmaVariable[];
  variableIds?: string[];
  exportDate?: string;
  metadata?: {
    version?: string;
    exportType?: string;
    originalStructure?: {
      lightShadeCount?: number;
      darkShadeCount?: number;
      lightPaletteCount?: number;
      darkPaletteCount?: number;
      lightPaletteOrder?: string[];
      darkPaletteOrder?: string[];
      lightShadeOrders?: Record<string, string[]>;
      darkShadeOrders?: Record<string, string[]>;
    };
    a11yMode?: boolean;
    paletteMode?: string;
  };
}

/**
 * Конвертирует RGB (0-1) в HEX
 */
const rgbToHex = (r: number, g: number, b: number): string => {
  const toHex = (value: number): string => {
    const hex = Math.round(value * 255).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };
  
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

/**
 * Импортирует переменные из формата Figma Variables обратно в плагин
 * @param data Данные в формате Figma Variables
 * @returns true если импорт успешен, иначе false
 */
export const importFromFigmaVariables = (data: FigmaVariablesExport): boolean => {
  try {
    console.log('Starting import from Figma Variables format', data);
    
    // FIRST: Find and check palette_mode variable to determine the correct mode (base/a11y)
    let paletteMode: string | undefined;
    let a11yMode: boolean = false;
    
    // Check for special palette_mode variable if we have variables array
    if (Array.isArray(data.variables)) {
      const paletteModeVar = data.variables.find(v => 
        v.name === 'palette_mode'
      );
      
      if (paletteModeVar) {
        console.log('Found palette_mode variable:', paletteModeVar);
        
        // Try to get value from multiple potential sources
        let valueFound = false;
        
        // 1. Try from valuesByMode
        if (paletteModeVar.valuesByMode && Object.keys(paletteModeVar.valuesByMode).length > 0) {
          const firstModeId = Object.keys(paletteModeVar.valuesByMode)[0];
          const modeValue = paletteModeVar.valuesByMode[firstModeId];
          
          if (typeof modeValue === 'string') {
            paletteMode = modeValue;
            valueFound = true;
            console.log(`Found palette_mode value in valuesByMode: ${paletteMode}`);
          } else if (modeValue && typeof modeValue === 'object' && modeValue.resolvedValue) {
            paletteMode = String(modeValue.resolvedValue);
            valueFound = true;
            console.log(`Found palette_mode value in valuesByMode.resolvedValue: ${paletteMode}`);
          }
        }
        
        // 2. Try from resolvedValuesByMode if not found yet
        if (!valueFound && paletteModeVar.resolvedValuesByMode) {
          const modeIds = Object.keys(paletteModeVar.resolvedValuesByMode || {});
          if (modeIds.length > 0) {
            const firstModeId = modeIds[0];
            const resolvedValue = paletteModeVar.resolvedValuesByMode[firstModeId];
            
            if (resolvedValue && resolvedValue.resolvedValue) {
              paletteMode = String(resolvedValue.resolvedValue);
              valueFound = true;
              console.log(`Found palette_mode value in resolvedValuesByMode: ${paletteMode}`);
            }
          }
        }
      }
    }
    
    // If palette_mode not found in variables, check metadata (backward compatibility)
    if (!paletteMode && data.metadata) {
      if (data.metadata.paletteMode) {
        paletteMode = data.metadata.paletteMode;
      } else if (data.metadata.a11yMode !== undefined) {
        // Legacy format
        a11yMode = Boolean(data.metadata.a11yMode);
      }
    }
    
    // Set a11yMode based on palette_mode if found
    if (paletteMode !== undefined) {
      console.log(`Setting a11y mode based on palette_mode: ${paletteMode}`);
      a11yMode = paletteMode.toLowerCase() === 'a11y';
    }
    
    console.log(`Detected palette mode: ${paletteMode || 'not found'}, a11yMode: ${a11yMode}`);
    
    // Get current a11y mode from store
    const currentStore = useTokensStore.getState();
    const currentA11yMode = currentStore.a11yMode;
    
    // If mode in import differs from current, activate it directly before import
    if (a11yMode !== currentA11yMode) {
      console.log(`Changing A11Y mode to: ${a11yMode}`);
      
      // Используем новую функцию вместо прямого setState + ручного обновления палитр
      changeA11yMode(a11yMode);
    }
    
    // REMOVE the palette_mode variable from variables array to avoid processing it
    if (Array.isArray(data.variables)) {
      const paletteModeIndex = data.variables.findIndex(v => 
        v.name === 'palette_mode'
      );
      
      if (paletteModeIndex !== -1) {
        data.variables.splice(paletteModeIndex, 1);
      }
    }
    
    // Continue with the rest of the import process
    // Проверяем, какой формат данных используется (новый с variableIds или старый с variables)
    const isNativeFormat = Array.isArray(data.variableIds) && data.variableIds.length > 0;
    
    // Обработка стандартного формата Figma (плоский объект без метаданных)
    if (!isNativeFormat) {
      const hasStandardFormat = !data.metadata && 
                                typeof data.modes === 'object' && 
                                Array.isArray(data.variables);
                                
      if (hasStandardFormat) {
        console.log('Detected standard Figma Variables format without metadata');
        
        // Добавляем дополнительные метаданные, если их нет
        if (!data.metadata) {
          data.metadata = {
            exportType: 'figma-variables',
            originalStructure: {
              lightShadeCount: 10,
              darkShadeCount: 10,
              lightPaletteOrder: [],
              darkPaletteOrder: [],
              lightShadeOrders: {},
              darkShadeOrders: {}
            }
          };
        }
      }
    } else {
      console.log('Detected native Figma Variables format with variableIds');
    }
    
    // Получаем хранилище
    const store = useTokensStore.getState();
    
    // Создаем новые структуры для светлой и темной темы
    const lightTheme = {
      name: data.name || 'Global Colors',
      themeName: 'Light',
      shadeCount: 10, // Будет обновлено позже, после анализа реальных шейдов
      palettes: [] as ColorPalette[]
    };
    
    const darkTheme = {
      name: data.name || 'Global Colors',
      themeName: 'Dark',
      shadeCount: 10, // Будет обновлено позже, после анализа реальных шейдов
      palettes: [] as ColorPalette[]
    };
    
    // Получаем метаданные порядка палитр и шейдов, если они есть
    const lightPaletteOrder = data.metadata?.originalStructure?.lightPaletteOrder || [];
    const darkPaletteOrder = data.metadata?.originalStructure?.darkPaletteOrder || [];
    const lightShadeOrders = data.metadata?.originalStructure?.lightShadeOrders || {};
    const darkShadeOrders = data.metadata?.originalStructure?.darkShadeOrders || {};
    
    // Мы не будем использовать значения из метаданных для количества шейдов
    // Вместо этого будем считать фактическое количество шейдов после обработки всех переменных
    
    // Определяем ID режимов (Light/Dark)
    const modeEntries = Object.entries(data.modes);
    console.log('Mode entries:', modeEntries);
    
    // Находим ID режимов по именам (регистронезависимо)
    const lightModeId = modeEntries.find(([_, name]) => 
      typeof name === 'string' && name.toLowerCase().includes('light'))?.[0] || modeEntries[0]?.[0];
    const darkModeId = modeEntries.find(([_, name]) => 
      typeof name === 'string' && name.toLowerCase().includes('dark'))?.[0] || modeEntries[1]?.[0];
    
    console.log('Found mode IDs:', { lightModeId, darkModeId });
    
    // Сохраняем пользовательские имена тем, если они есть
    if (lightModeId && data.modes[lightModeId]) {
      const lightModeName = data.modes[lightModeId];
      if (typeof lightModeName === 'string' && lightModeName !== 'Light') {
        console.log(`Using custom light theme name: ${lightModeName}`);
        lightTheme.themeName = lightModeName;
      }
    }
    
    if (darkModeId && data.modes[darkModeId]) {
      const darkModeName = data.modes[darkModeId];
      if (typeof darkModeName === 'string' && darkModeName !== 'Dark') {
        console.log(`Using custom dark theme name: ${darkModeName}`);
        darkTheme.themeName = darkModeName;
      }
    }
    
    // Организуем переменные по палитрам
    const palettesMap: Record<string, {
      light: Map<string, ColorShade & { index?: number }>,
      dark: Map<string, ColorShade & { index?: number }>,
      baseColor: { light?: string, dark?: string },
      name: string,
      lightIndex?: number,
      darkIndex?: number
    }> = {};
    
    // Проверяем наличие переменных или variableIds
    if ((!Array.isArray(data.variables) || data.variables.length === 0) && 
        (!Array.isArray(data.variableIds) || data.variableIds.length === 0)) {
      console.error('No valid variables or variableIds found in import data');
      return false;
    }
    
    // Для нового формата Figma с variableIds
    if (isNativeFormat) {
      console.log(`Processing ${data.variables?.length || 0} variables from native Figma format`);
      
      // Обрабатываем все переменные
      if (Array.isArray(data.variables)) {
        data.variables.forEach((variable, index) => {
          processVariable(variable);
        });
      }
    } 
    // Для стандартного формата с variables
    else if (Array.isArray(data.variables)) {
      console.log(`Processing ${data.variables.length} variables from standard format`);
      
      data.variables.forEach((variable, index) => {
        processVariable(variable);
      });
    }
    
    function processVariable(variable: FigmaVariable) {
      // Специальная обработка для palette_mode 
      if (variable.name === 'palette_mode') {
        console.log('Found palette_mode inside processVariable:', variable);
        return; // Пропускаем обработку, так как уже обработали эту переменную ранее
      }
      
      const variableType = variable.type || variable.resolvedType;
      
      // Если это не цветовая переменная, пропускаем
      if (variableType !== 'COLOR') {
        console.log(`Skipping non-color variable: ${variable.name}`);
        return;
      }
      
      // Разбиваем имя на палитру и оттенок
      const parts = variable.name.split('/');
      if (parts.length !== 2) {
        console.log(`Skipping variable with invalid name format: ${variable.name}`);
        return;
      }
      
      const [paletteName, shadeName] = parts;
      
      // Создаем запись для палитры, если она еще не существует
      if (!palettesMap[paletteName]) {
        palettesMap[paletteName] = {
          name: paletteName,
          light: new Map<string, ColorShade & { index?: number }>(),
          dark: new Map<string, ColorShade & { index?: number }>(),
          baseColor: {},
          // Сохраняем индексы палитры для сортировки
          lightIndex: variable.metadata?.paletteInfo?.lightIndex !== undefined 
            ? variable.metadata.paletteInfo.lightIndex 
            : lightPaletteOrder.indexOf(paletteName),
          darkIndex: variable.metadata?.paletteInfo?.darkIndex !== undefined 
            ? variable.metadata.paletteInfo.darkIndex 
            : darkPaletteOrder.indexOf(paletteName)
        };
      }
      
      // Определяем, является ли оттенок базовым
      const isBase = (variable.metadata && variable.metadata.isBase !== undefined) 
        ? Boolean(variable.metadata.isBase) 
        : Boolean(variable.description && (variable.description.startsWith('Base:') || variable.description.includes('Base:')));
      
      // Получаем значения цветов для светлой и темной темы
      let lightValue: string | undefined;
      let darkValue: string | undefined;
      
      // Проверяем оба возможных формата данных переменных
      const valuesByMode = variable.valuesByMode || variable.values;
      
      if (!valuesByMode) {
        console.log(`No values found for variable: ${variable.name}`);
        return;
      }
      
      // Пробуем получить значения из метаданных, если они есть
      if (variable.metadata) {
        if (variable.metadata.originalLightHex) {
          lightValue = variable.metadata.originalLightHex;
        }
        if (variable.metadata.originalDarkHex) {
          darkValue = variable.metadata.originalDarkHex;
        }
      }
      
      // Если значений в метаданных нет, получаем их из valuesByMode
      if (!lightValue && lightModeId && valuesByMode[lightModeId] !== undefined) {
        const rawValue = valuesByMode[lightModeId];
        // Проверяем, является ли значение уже строкой HEX или объектом RGB
        if (typeof rawValue === 'string') {
          lightValue = rawValue;
        } else if (rawValue && typeof rawValue === 'object') {
          // Проверяем, есть ли у объекта свойства r, g, b
          if ('r' in rawValue && 'g' in rawValue && 'b' in rawValue) {
            lightValue = rgbToHex(
              Number(rawValue.r), 
              Number(rawValue.g), 
              Number(rawValue.b)
            );
          }
        }
      }
      
      if (!darkValue && darkModeId && valuesByMode[darkModeId] !== undefined) {
        const rawValue = valuesByMode[darkModeId];
        // Проверяем, является ли значение уже строкой HEX или объектом RGB
        if (typeof rawValue === 'string') {
          darkValue = rawValue;
        } else if (rawValue && typeof rawValue === 'object') {
          // Проверяем, есть ли у объекта свойства r, g, b
          if ('r' in rawValue && 'g' in rawValue && 'b' in rawValue) {
            darkValue = rgbToHex(
              Number(rawValue.r), 
              Number(rawValue.g), 
              Number(rawValue.b)
            );
          }
        }
      }
      
      // Если не удалось получить значения, пропускаем
      if (!lightValue && !darkValue) {
        console.log(`No color values found for variable: ${variable.name}`);
        return;
      }
      
      // Определяем индексы для сортировки шейдов
      const lightIndex = (variable.metadata && variable.metadata.lightIndex !== undefined) 
        ? variable.metadata.lightIndex 
        : (lightShadeOrders[paletteName] && lightShadeOrders[paletteName].indexOf(shadeName) !== -1) 
          ? lightShadeOrders[paletteName].indexOf(shadeName) 
          : 0;
      
      const darkIndex = (variable.metadata && variable.metadata.darkIndex !== undefined) 
        ? variable.metadata.darkIndex 
        : (darkShadeOrders[paletteName] && darkShadeOrders[paletteName].indexOf(shadeName) !== -1) 
          ? darkShadeOrders[paletteName].indexOf(shadeName) 
          : 0;
      
      // Добавляем цвета в палитры
      if (lightValue) {
        palettesMap[paletteName].light.set(shadeName, {
          name: shadeName,
          value: lightValue,
          isBase: isBase, // Используем определение isBase для шейда в светлой теме
          index: lightIndex
        });
        
        // Если это базовый цвет, сохраняем его отдельно
        if (isBase) {
          palettesMap[paletteName].baseColor.light = lightValue;
        }
      }
      
      if (darkValue) {
        palettesMap[paletteName].dark.set(shadeName, {
          name: shadeName,
          value: darkValue,
          // Для тёмной темы мы сохраняем isBase только чтобы поддерживать 
          // параллельную структуру шейдов, но тёмная тема будет пересчитываться по светлой
          isBase: isBase,
          index: darkIndex
        });
        
        // Если это базовый цвет, сохраняем его отдельно
        if (isBase) {
          palettesMap[paletteName].baseColor.dark = darkValue;
        }
      }
    }
    
    // После обработки всех переменных и формирования palettesMap,
    // теперь мы можем определить реальное количество шейдов

    // Подсчитываем реальное количество шейдов в каждой палитре
    let maxLightShadeCount = 0;
    let maxDarkShadeCount = 0;

    Object.values(palettesMap).forEach(palette => {
      const lightShadesCount = palette.light.size;
      const darkShadesCount = palette.dark.size;
      
      if (lightShadesCount > maxLightShadeCount) {
        maxLightShadeCount = lightShadesCount;
      }
      
      if (darkShadesCount > maxDarkShadeCount) {
        maxDarkShadeCount = darkShadesCount;
      }
    });

    // Устанавливаем реальное количество шейдов, но не меньше 5 и не больше 15 (ограничения плагина)
    lightTheme.shadeCount = Math.max(5, Math.min(15, maxLightShadeCount || 10));
    darkTheme.shadeCount = Math.max(5, Math.min(15, maxDarkShadeCount || 10));
    
    console.log(`Определено реальное количество шейдов: светлые - ${lightTheme.shadeCount}, темные - ${darkTheme.shadeCount}`);

    // Преобразуем объект palettesMap в массивы палитр
    const paletteEntries = Object.entries(palettesMap);
    
    // Сортируем палитры на основе индексов (если доступны)
    const sortPalettesEntries = (entries: typeof paletteEntries, isLight: boolean) => {
      // Получаем порядок из метаданных
      const order = isLight 
        ? lightPaletteOrder 
        : darkPaletteOrder;
      
      // Если порядок определен и не пустой - используем его
      if (order && order.length > 0) {
        console.log(`Using original palette order from metadata: ${isLight ? 'light' : 'dark'}`);
        
        // Создаем новый массив, сохраняя порядок из метаданных
        return entries
          .sort((a, b) => {
            const aName = a[0];
            const bName = b[0];
            const aIndex = order.indexOf(aName);
            const bIndex = order.indexOf(bName);
            
            // Если оба элемента есть в порядке, сортируем по порядку
            if (aIndex !== -1 && bIndex !== -1) {
              return aIndex - bIndex;
            }
            // Если только первый элемент в порядке, он идет первым
            else if (aIndex !== -1) {
              return -1;
            }
            // Если только второй элемент в порядке, он идет первым
            else if (bIndex !== -1) {
              return 1;
            }
            // В остальных случаях используем индексы из метаданных переменных
            else {
              const aExplicitIndex = isLight ? a[1].lightIndex : a[1].darkIndex;
              const bExplicitIndex = isLight ? b[1].lightIndex : b[1].darkIndex;
              
              if (aExplicitIndex !== undefined && bExplicitIndex !== undefined && aExplicitIndex !== -1 && bExplicitIndex !== -1) {
                return aExplicitIndex - bExplicitIndex;
              } else if (aExplicitIndex !== undefined && aExplicitIndex !== -1) {
                return -1;
              } else if (bExplicitIndex !== undefined && bExplicitIndex !== -1) {
                return 1;
              } else {
                // В крайнем случае, сортируем по алфавиту
                return a[0].localeCompare(b[0]);
              }
            }
          });
      }
      
      // Если порядок не определен, используем предыдущую логику
      return entries.sort((a, b) => {
        const aIndex = isLight ? a[1].lightIndex : a[1].darkIndex;
        const bIndex = isLight ? b[1].lightIndex : b[1].darkIndex;
        
        // Если индексы есть - сортируем по ним, иначе по алфавиту
        if (aIndex !== undefined && bIndex !== undefined && aIndex !== -1 && bIndex !== -1) {
          return aIndex - bIndex;
        } else if (aIndex !== undefined && aIndex !== -1) {
          return -1;
        } else if (bIndex !== undefined && bIndex !== -1) {
          return 1;
        } else {
          return a[0].localeCompare(b[0]);
        }
      });
    };
    
    // Сортируем шейды на основе индексов (если доступны)
    const sortShades = (shades: (ColorShade & { index?: number })[], paletteName: string, isLight: boolean) => {
      // Получаем порядок шейдов
      const shadeOrder = isLight ? lightShadeOrders[paletteName] : darkShadeOrders[paletteName];
      
      return shades.sort((a, b) => {
        const aIndex = a.index;
        const bIndex = b.index;
        
        // Если индексы есть - сортируем по ним, иначе пытаемся определить порядок на основе имени
        if (aIndex !== undefined && bIndex !== undefined) {
          return aIndex - bIndex;
        } else if (aIndex !== undefined) {
          return -1;
        } else if (bIndex !== undefined) {
          return 1;
        } else if (shadeOrder) {
          // Если есть порядок шейдов, используем его
          const aOrderIndex = shadeOrder.indexOf(a.name);
          const bOrderIndex = shadeOrder.indexOf(b.name);
          
          if (aOrderIndex !== -1 && bOrderIndex !== -1) {
            return aOrderIndex - bOrderIndex;
          } else if (aOrderIndex !== -1) {
            return -1;
          } else if (bOrderIndex !== -1) {
            return 1;
          }
        }
        
        // Если это числа (например 100, 200, 300), сортируем по номеру
        const aNum = parseInt(a.name);
        const bNum = parseInt(b.name);
        
        if (!isNaN(aNum) && !isNaN(bNum)) {
          return aNum - bNum;
        }
        
        // В крайнем случае, сортируем по алфавиту
        return a.name.localeCompare(b.name);
      });
    };
    
    // Создаем палитры для светлой темы
    const lightPalettes = sortPalettesEntries(paletteEntries, true).map(([name, palette]) => {
      const shades = Array.from(palette.light.values());
      const sortedShades = sortShades(shades, name, true);
      
      // Находим базовый цвет в светлой теме
      const baseShade = sortedShades.find(shade => shade.isBase);
      // Приоритет отдаем базовому цвету из светлой темы
      const baseColor = baseShade 
        ? baseShade.value 
        : palette.baseColor.light 
          ? palette.baseColor.light 
          : sortedShades[0] 
            ? sortedShades[0].value 
            : '#000000';
      
      // Формируем итоговую палитру
      return {
        id: `palette-${name}-${Date.now()}`,
        name: palette.name,
        baseColor: baseColor,
        shades: sortedShades.map(shade => ({
          name: shade.name,
          value: shade.value,
          isBase: shade.isBase || false
        }))
      };
    });
    
    // Создаем палитры для темной темы
    const darkPalettes = sortPalettesEntries(paletteEntries, false).map(([name, palette]) => {
      const shades = Array.from(palette.dark.values());
      const sortedShades = sortShades(shades, name, false);
      
      // Находим базовый цвет в светлой теме
      const baseShade = sortedShades.find(shade => shade.isBase);
      // Приоритет отдаем базовому цвету из светлой темы
      const baseColor = baseShade 
        ? baseShade.value 
        : palette.baseColor.light 
          ? palette.baseColor.light 
          : sortedShades[0] 
            ? sortedShades[0].value 
            : '#000000';
      
      // Формируем итоговую палитру
      return {
        id: `palette-${name}-${Date.now()}`,
        name: palette.name,
        baseColor: baseColor,
        shades: sortedShades.map(shade => ({
          name: shade.name,
          value: shade.value,
          isBase: shade.isBase || false
        }))
      };
    });
    
    // Назначаем палитры темам
    lightTheme.palettes = lightPalettes.filter(palette => palette.shades.length > 0);
    darkTheme.palettes = darkPalettes.filter(palette => palette.shades.length > 0);
    
    // Обновляем хранилище
    useTokensStore.setState({
      global: {
        light: lightTheme,
        dark: darkTheme
      }
    });
    
    // Убеждаемся, что режим A11Y правильно применен после импорта
    if (a11yMode !== undefined) {
      console.log('Ensuring correct A11Y mode after import:', a11yMode);
      
      // Получаем текущее состояние
      const currentStore = useTokensStore.getState();
      
      // Если режим отличается, обновляем его
      if (currentStore.a11yMode !== a11yMode) {
        console.log(`Updating A11Y mode from ${currentStore.a11yMode} to ${a11yMode}`);
        useTokensStore.setState({ a11yMode });
      }
      
      // ВАЖНО: Если режим A11Y активен, принудительно пересчитываем все палитры
      // вне зависимости от того, был ли изменен режим
      if (a11yMode) {
        console.log('Forcing recalculation with A11Y algorithm after import');
        
        // Принудительно вызываем recalculateShades для полного перестроения палитр
        globalTokenActions.recalculateShades();
        
        // Делаем небольшую задержку перед отправкой сообщения об окончании импорта
        setTimeout(() => {
          // Отправляем сообщение для обновления UI с флагом forceA11yRecalculation
          parent.postMessage({
            pluginMessage: {
              type: 'IMPORT_COMPLETE_REFRESH_UI',
              timestamp: Date.now(),
              a11yMode: a11yMode,
              forceA11yRecalculation: true
            }
          }, '*');
        }, 500);
      } else {
        // Обычное сообщение для режима Base
        parent.postMessage({ 
          pluginMessage: { 
            type: 'PALETTE_MODE_UPDATED',
            a11yMode: a11yMode
          } 
        }, '*');
      }
    }
    
    console.log('Import from Figma Variables completed successfully');
    return true;
  } catch (error) {
    console.error('Error importing from Figma Variables:', error);
    return false;
  }
}; 