import { colord, extend } from 'colord';
import mixPlugin from 'colord/plugins/mix';
import a11yPlugin from 'colord/plugins/a11y';
import { generateColorShades, ShadeGeneratorOptions } from '../utils/colorShadeGenerator';

// Расширяем colord плагинами
extend([mixPlugin, a11yPlugin]);

// Дефолтные цвета из нашего плагина
const defaultColors = [
  { name: 'primary', color: '#0062ff' },
  { name: 'secondary', color: '#6316e9' },
  { name: 'tertiary', color: '#12abed' },
  { name: 'positive', color: '#71be41' },
  { name: 'negative', color: '#e91616' },
  { name: 'highlight', color: '#ff8400' },
  { name: 'attention', color: '#ffb300' },
  { name: 'info', color: '#0062ff' },
  { name: 'system', color: '#0062ff' },
  { name: 'neutral', color: '#808080' },
];

// Дефолтные имена шейдов
const shadeNames = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900'];

// Опции для генератора темной темы
const darkThemeOptions = {
  contrastEnhancement: 0.2,
  saturationBoost: 0.3,
  preserveHue: true,
  invertLightnessForDarkShades: true
};

// Опции для генератора шейдов
const darkShadeOptions: Partial<ShadeGeneratorOptions> = {
  clampBaseColor: true,
  preserveBaseHue: true,
  maintainContrast: true,
  saturationPattern: 'gradual'
};

// Генерирует ярмную темную тему и возвращает палитру
function generateDarkPalette(baseColor: string, name: string) {
  const totalShades = 10; // Дефолтное количество шейдов
  
  // Адаптируем базовый цвет для темной темы
  const baseColorHsl = colord(baseColor).toHsl();
  const darkBaseColor = colord({
    h: baseColorHsl.h,
    s: Math.min(baseColorHsl.s + darkThemeOptions.saturationBoost * 100, 100), // Увеличиваем насыщенность
    l: Math.min(baseColorHsl.l + 10, 80) // Делаем базовый цвет ярче
  }).toHex();
  
  // Генерируем новые шейды
  const { colors, baseColorIndex } = generateColorShades(
    darkBaseColor,
    totalShades,
    darkShadeOptions
  );
  
  // Инвертируем порядок цветов для тёмной темы (светлые становятся тёмными и наоборот)
  const reversedColors = [...colors].reverse();
  
  // Формируем объект с палитрой
  const palette = {
    name,
    baseColor: darkBaseColor,
    shades: reversedColors.map((color, index) => ({
      name: shadeNames[index],
      value: color,
      isBase: shadeNames[index] === '500'
    }))
  };
  
  return palette;
}

// Выводим все значения темной темы
function printDarkThemeValues() {
  console.log('# Значения палитр темной темы по умолчанию\n');
  
  defaultColors.forEach(({ name, color }) => {
    const darkPalette = generateDarkPalette(color, name);
    
    console.log(`## ${name}`);
    console.log(`База: ${darkPalette.baseColor}`);
    console.log('');
    console.log('| Оттенок | HEX | RGB |');
    console.log('|---------|-----|-----|');
    
    darkPalette.shades.forEach(shade => {
      const rgb = colord(shade.value).toRgb();
      const rgbString = `${rgb.r}, ${rgb.g}, ${rgb.b}`;
      console.log(`| ${shade.name} | ${shade.value} | ${rgbString} |${shade.isBase ? ' (base)' : ''}`);
    });
    
    console.log('\n');
  });
}

// Запускаем функцию вывода
printDarkThemeValues(); 