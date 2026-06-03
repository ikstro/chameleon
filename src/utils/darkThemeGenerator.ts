import { colord, Colord, extend } from 'colord';
import mixPlugin from 'colord/plugins/mix';
import a11yPlugin from 'colord/plugins/a11y';
import { useTokensStore } from '../store';
import { GlobalTokens, ColorPalette, ColorShade } from '../types';
import { generateColorShades, ShadeGeneratorOptions } from './colorShadeGenerator';
import { applyLockedShades } from './shadeLocks';

// Extending colord with plugins
extend([mixPlugin, a11yPlugin]);

export interface DarkThemeOptions {
  contrastEnhancement: number; // 0-1, contrast enhancer
  saturationBoost: number; // 0-1, saturation enhancer
  preserveHue: boolean; // whether to preserve the original hue
  invertLightnessForDarkShades: boolean; // whether to invert lightness for dark shades
}

const DEFAULT_OPTIONS: DarkThemeOptions = {
  contrastEnhancement: 0.2,
  saturationBoost: 0.3,
  preserveHue: true,
  invertLightnessForDarkShades: true
};

// Constant parameters for dark theme
const MIN_LIGHTNESS = 10;  // Minimum lightness (shade 900)
const MAX_LIGHTNESS = 90;  // Maximum lightness (shade 50)
const MIN_SHADE_DIFF = 4;  // Minimum lightness difference between adjacent shades

/**
 * Constants for the light theme HSL values - base 500
 * These define the standard lightness range for the light theme
 */
const LIGHT_THEME_LIGHTNESS = {
  50: 95,   // Lightest
  100: 90,  // Very light
  200: 82,  // Light
  300: 74,  // Medium-light
  400: 64,  // Lighter than medium
  500: 55,  // Medium (base color)
  600: 45,  // Darker than medium
  700: 36,  // Medium-dark
  800: 28,  // Dark
  900: 20   // Darkest
};

/**
 * Constants for the dark theme HSL values - base 500
 * These define the inverted lightness range for the dark theme
 */
const DARK_THEME_LIGHTNESS = {
  50: 15,   // Darkest (inverted from lightest in light theme)
  100: 22,  // Very dark
  200: 29,  // Dark
  300: 36,  // Medium-dark
  400: 43,  // Darker than medium
  500: 50,  // Medium (base color)
  600: 57,  // Lighter than medium
  700: 64,  // Medium-light
  800: 72,  // Light
  900: 80   // Lightest (inverted from darkest in light theme)
};

/**
 * Calculates adaptive minimum lightness based on base color lightness
 * Reduces minimum lightness for very dark base colors
 */
function calculateMinLightness(baseLightness: number, isLightTheme: boolean): number {
  // For dark theme (shade 50)
  if (!isLightTheme) {
    return 15; // Standard value for dark theme
  } 
  // For light theme (shade 900)
  else {
    return 20; // Standard value for light theme
  }
}

/**
 * Creates adjusted lightness values based on base color lightness
 * If base color is dark, the palette will be darker; if light, the palette will be lighter
 */
function createAdjustedLightnessScale(
  baseLightness: number, 
  isLightTheme: boolean, 
  shadeCount: number = 10
): number[] {
  // Use appropriate base values depending on theme type
  const baseValues = isLightTheme ? LIGHT_THEME_LIGHTNESS : DARK_THEME_LIGHTNESS;
  
  // Get the standard base (500) value
  const standardBase = baseValues[500]; // 55 for light, 50 for dark
  
  // Calculate the adjustment factor based on how far the base color is from standard
  const adjustment = baseLightness - standardBase;
  
  // Adjust all lightness values by the same factor
  let adjustedValues: number[] = [];
  
  // Use adaptive minimum lightness
  const minL = calculateMinLightness(baseLightness, isLightTheme);
  
  if (shadeCount === 10) {
    // For standard 10 shades
    const shadeKeys = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
    
    adjustedValues = shadeKeys.map(key => {
      // Calculate adjusted lightness, with more impact for extreme shades
      let scaleFactor = 1.0;
      if (key <= 200 || key >= 800) {
        scaleFactor = 0.7; // Reduce adjustment impact for extreme shades
      } else if (key <= 300 || key >= 700) {
        scaleFactor = 0.85; // Moderate adjustment for near-extreme shades
      }
      
      let adjusted = baseValues[key as keyof typeof baseValues] + (adjustment * scaleFactor);
      
      // For darkest shade (50 for dark theme, 900 for light theme), use adaptive min lightness
      if ((!isLightTheme && key === 50) || (isLightTheme && key === 900)) {
        adjusted = Math.min(adjusted, minL);
      }
      
      // Ensure values stay within safe range
      return Math.max(isLightTheme ? minL : minL, Math.min(isLightTheme ? 98 : 85, adjusted));
    });
  } else {
    // For custom number of shades, do linear interpolation
    const maxL = isLightTheme ? 95 : 80; // Maximum lightness
    const midIndex = Math.floor(shadeCount / 2);
    
    for (let i = 0; i < shadeCount; i++) {
      let baseValue: number;
      
      if (i === midIndex) {
        // This is the middle shade (equivalent to 500)
        adjustedValues.push(baseLightness);
        continue;
      }
      
      if (i < midIndex) {
        // Lighter shades (50-400)
        const t = (midIndex - i) / midIndex;
        baseValue = maxL - t * (maxL - minL);
      } else {
        // Darker shades (600-900)
        const t = (i - midIndex) / (shadeCount - midIndex - 1);
        baseValue = minL + t * (maxL - minL);
      }
      
      // Apply adjustment with scaling
      const scaleFactor = 1 - (Math.abs(i - midIndex) / midIndex) * 0.3;
      let adjusted = baseValue + (adjustment * scaleFactor);
      
      // For extreme shade, use adaptive min lightness
      if ((!isLightTheme && i === 0) || (isLightTheme && i === shadeCount - 1)) {
        adjusted = Math.min(adjusted, minL);
      }
      
      // Ensure values stay within safe range
      adjusted = Math.max(minL, Math.min(isLightTheme ? 98 : 85, adjusted));
      
      adjustedValues.push(adjusted);
    }
  }
  
  return adjustedValues;
}

/**
 * Non-linear function for calculating shade brightness in dark theme
 * Creates a smoother transition between light shades (especially between 50 and 100)
 */
function calculateDarkThemeBrightness(position: number, min: number, max: number): number {
  // Non-linear function for smoother transitions in dark shades
  // Lower power value gives smoother transitions in the dark part
  const t = Math.pow(position, 1.5);
  return min + (t * (max - min));
}

/**
 * Generates a dark theme based on a light theme
 */
export function generateDarkTheme(
  options: DarkThemeOptions = DEFAULT_OPTIONS
): void {
  const store = useTokensStore.getState();
  const lightTheme = store.global.light;
  const currentDarkTheme = store.global.dark;
  const isA11yMode = store.a11yMode;
  
  // Save custom theme name if it exists
  const darkThemeName = currentDarkTheme.themeName || 'Dark';
  
  // For A11Y mode, use a special algorithm
  if (isA11yMode) {
    // 1. Get reference lightness values for each shade from the light A11Y theme
    const referenceShades = lightTheme.palettes[0].shades;
    const lightShadeValues: number[] = [];
    const lightShadePerceptualBrightness: number[] = [];
    
    // Save lightness and perceptual brightness of each shade
    for (let i = 0; i < referenceShades.length; i++) {
      const refColor = colord(referenceShades[i].value);
      const lightness = refColor.toHsl().l;
      const perceptualBrightness = refColor.brightness();
      lightShadeValues.push(lightness);
      lightShadePerceptualBrightness.push(perceptualBrightness);
    }
    
    // 2. Create an inverted perceptual brightness scale for the dark theme
    const darkShadePerceptualBrightness: number[] = [];
    
    // Inverted scale for dark theme
    // For dark theme, we need to invert the lightness scale
    const minBrightness = 0.15; // Minimum brightness for dark theme
    const maxBrightness = 0.85; // Maximum brightness for dark theme (increased from 0.75)
    const brightnessRange = maxBrightness - minBrightness;
    
    // Create an inverted scale for the dark theme
    for (let i = 0; i < referenceShades.length; i++) {
      // In the dark theme, we reverse the order: index 0 (shade 50) becomes dark,
      // and the last index (shade 900) becomes light
      const invertedPosition = (referenceShades.length - 1 - i) / (referenceShades.length - 1);
      
      // Используем нелинейную функцию вместо линейной
      const brightness = calculateDarkThemeBrightness(invertedPosition, minBrightness, maxBrightness);
      darkShadePerceptualBrightness.push(brightness);
    }
    
    // 3. Create a dark theme by applying the new brightness scale to ALL palettes
    const darkPalettes = lightTheme.palettes.map(palette => {
      // Find the base color and its index in the original palette
      const baseShadeIndex = palette.shades.findIndex(shade => shade.isBase);
      const baseShade = baseShadeIndex >= 0 ? palette.shades[baseShadeIndex] : null;
      
      // If we couldn't find a base shade, use default processing
      if (!baseShade) {
        // Create shades for dark theme without considering base color
        const darkShades = palette.shades.map((shade, index) => {
          const originalColor = colord(shade.value);
          const hsl = originalColor.toHsl();
          const newSaturation = Math.min(100, hsl.s * 1.1);
          
          const invertedIndex = darkShadePerceptualBrightness.length - 1 - index;
          let targetBrightness = darkShadePerceptualBrightness[invertedIndex];
          
          let minL = 0;
          let maxL = 100;
          let currentL = 50;
          let bestL = currentL;
          let bestDiff = Number.MAX_VALUE;
          
          for (let i = 0; i < 10; i++) {
            currentL = (minL + maxL) / 2;
            const testColor = colord({ h: hsl.h, s: newSaturation, l: currentL });
            const testBrightness = testColor.brightness();
            const diff = Math.abs(testBrightness - targetBrightness);
            
            if (diff < bestDiff) {
              bestDiff = diff;
              bestL = currentL;
            }
            
            if (Math.abs(testBrightness - targetBrightness) < 0.001) {
              break;
            } else if (testBrightness > targetBrightness) {
              maxL = currentL;
            } else {
              minL = currentL;
            }
          }
          
          const newColor = colord({
            h: hsl.h,
            s: newSaturation,
            l: bestL
          }).toHex();
          
          return {
            ...shade,
            value: newColor,
            isBase: false
          };
        });
        
        return {
          ...palette,
          shades: darkShades
        };
      }
      
      // NEW ALGORITHM 
      // 1. First create all shades for the palette in dark theme
      const baseColor = colord(baseShade.value);
      const tempDarkShades: { color: Colord, index: number }[] = [];
      
      // Create temporary shade colors for dark theme
      for (let i = 0; i < palette.shades.length; i++) {
        const originalColor = colord(palette.shades[i].value);
        const hsl = originalColor.toHsl();
        const newSaturation = Math.min(100, hsl.s * 1.1);
        
        const invertedIndex = darkShadePerceptualBrightness.length - 1 - i;
        let targetBrightness = darkShadePerceptualBrightness[invertedIndex];
        
        let minL = 0;
        let maxL = 100;
        let currentL = 50;
        let bestL = currentL;
        let bestDiff = Number.MAX_VALUE;
        
        for (let j = 0; j < 10; j++) {
          currentL = (minL + maxL) / 2;
          const testColor = colord({ h: hsl.h, s: newSaturation, l: currentL });
          const testBrightness = testColor.brightness();
          const diff = Math.abs(testBrightness - targetBrightness);
          
          if (diff < bestDiff) {
            bestDiff = diff;
            bestL = currentL;
          }
          
          if (Math.abs(testBrightness - targetBrightness) < 0.001) {
            break;
          } else if (testBrightness > targetBrightness) {
            maxL = currentL;
          } else {
            minL = currentL;
          }
        }
        
        const darkColor = colord({ h: hsl.h, s: newSaturation, l: bestL });
        tempDarkShades.push({ color: darkColor, index: i });
      }
      
      // 2. Find the shade closest to the base color
      // For this we calculate the "distance" between the base color and each shade
      let closestIndex = 0;
      let minColorDistance = Number.MAX_VALUE;
      
      // Function to calculate color distance (using a complex approach)
      function calculateColorDistance(c1: Colord, c2: Colord): number {
        // Account for brightness difference
        const b1 = c1.brightness();
        const b2 = c2.brightness();
        const brightnessDiff = Math.abs(b1 - b2);
        
        // Account for difference in RGB space
        const rgb1 = c1.toRgb();
        const rgb2 = c2.toRgb();
        const rgbDiff = Math.sqrt(
          Math.pow(rgb1.r - rgb2.r, 2) +
          Math.pow(rgb1.g - rgb2.g, 2) +
          Math.pow(rgb1.b - rgb2.b, 2)
        ) / 441.7; // Normalization to 0-1
        
        // Weighted sum of differences (brightness is more important)
        return brightnessDiff * 0.7 + rgbDiff * 0.3;
      }
      
      for (let i = 0; i < tempDarkShades.length; i++) {
        const distance = calculateColorDistance(baseColor, tempDarkShades[i].color);
        
        if (distance < minColorDistance) {
          minColorDistance = distance;
          closestIndex = tempDarkShades[i].index;
        }
      }
      
      // 3. Create final shades using the found index for the base color
      const finalDarkShades = palette.shades.map((shade, index) => {
        if (index === closestIndex) {
          // This is the place for the base color
          return {
            ...shade,
            value: baseShade.value, // Use the original base color
            isBase: true
          };
        } else {
          // Regular shade
          const tempShade = tempDarkShades.find(s => s.index === index);
          if (!tempShade) return shade; // Protection against errors
          
          return {
            ...shade,
            value: tempShade.color.toHex(),
            isBase: false
          };
        }
      });
      
      return {
        ...palette,
        shades: finalDarkShades
      };
    });
    
    // 4. Preserve any per-shade dark locks across regeneration (no-op if none).
    const darkPalettesWithLocks = darkPalettes.map(palette => {
      const previous = currentDarkTheme.palettes.find(p => p.name === palette.name);
      return { ...palette, shades: applyLockedShades(palette.shades, previous?.shades) };
    });

    // 5. Create a new dark theme
    const darkTheme: GlobalTokens = {
      ...lightTheme,
      name: lightTheme.name,
      themeName: darkThemeName,
      palettes: darkPalettesWithLocks
    };

    // 6. Update dark theme in store
    useTokensStore.setState({
      global: {
        ...store.global,
        dark: darkTheme
      }
    });
  } 
  else {
    // For regular mode, use the new base-500 algorithm
    const darkPalettes = lightTheme.palettes.map(palette => {
      const generated = transformPalette(palette, options);
      // Preserve per-shade dark locks across regeneration (no-op if none).
      const previous = currentDarkTheme.palettes.find(p => p.name === palette.name);
      return { ...generated, shades: applyLockedShades(generated.shades, previous?.shades) };
    });

    const darkTheme: GlobalTokens = {
      ...lightTheme,
      name: lightTheme.name,
      themeName: darkThemeName, // Use the saved name
      palettes: darkPalettes
    };

    // Update dark theme in store
    useTokensStore.setState({
      global: {
        ...store.global,
        dark: darkTheme
      }
    });
  }
}

/**
 * Transforms a palette for the dark theme with base color at 500
 * Used only for non-A11Y mode
 */
function transformPalette(
  lightPalette: ColorPalette, 
  options: DarkThemeOptions
): ColorPalette {
  const totalShades = lightPalette.shades.length;
  const baseColor = lightPalette.baseColor;
  
  // Find the base color index in the light theme
  const baseIndex = lightPalette.shades.findIndex(shade => shade.isBase);

  // Create a new base index - always at 500 position which is the middle of the scale
  const base500Index = totalShades === 10 ? 5 : Math.floor(totalShades / 2);
  
  // Handle the case when no base color is found
  if (baseIndex === -1 || !baseColor) {
    return createSimpleDarkPalette(lightPalette, totalShades);
  }
  
  // We have a base color - prepare to generate dark palette with base at 500
  const baseColorObj = colord(baseColor);
  const baseColorHsl = baseColorObj.toHsl();
  
  // Create the dark palette with the base color at position 500
  return createDarkPaletteWithBaseAt500(lightPalette, base500Index, baseColor);
}

/**
 * Creates a simple dark palette without a base color
 */
function createSimpleDarkPalette(
  lightPalette: ColorPalette, 
  totalShades: number
): ColorPalette {
  // Calculate average lightness of shades to determine palette "darkness"
  const avgLightness = lightPalette.shades.reduce((sum, shade) => {
    return sum + colord(shade.value).toHsl().l;
  }, 0) / lightPalette.shades.length;
  
  // Создаем улучшенную шкалу яркости и насыщенности
  // Creating improved lightness and saturation scale
  const lightnessAndSaturation = createDarkThemeLightnessScale(avgLightness, totalShades);
  
  // Извлекаем значения яркости и множители насыщенности
  // Extracting lightness values and saturation multipliers
  const lightnessValues = lightnessAndSaturation.lightness;
  const saturationMultipliers = lightnessAndSaturation.saturation;
  
  // Create dark shades with direct HSL lightness values
  const darkShades: ColorShade[] = [];
  
  for (let i = 0; i < totalShades; i++) {
    const originalShade = lightPalette.shades[i];
    const originalColor = colord(originalShade.value);
    const hsl = originalColor.toHsl();
    
    // Корректируем насыщенность с помощью множителя
    // Adjusting saturation using the multiplier
    const newSaturation = Math.min(100, Math.max(0, hsl.s * saturationMultipliers[i]));
    
    const newColor = colord({
      h: hsl.h,
      s: newSaturation,
      l: lightnessValues[i]
    }).toHex();
    
    darkShades.push({
      name: originalShade.name,
      value: newColor,
      isBase: false
    });
  }
  
  return {
    ...lightPalette,
    baseColor: lightPalette.baseColor,
    shades: darkShades
  };
}

/**
 * Создает корректную шкалу яркости и насыщенности для тёмной темы
 * Creates the correct lightness and saturation scale for dark theme
 * @param baseLightness Яркость базового цвета
 * @param shadeCount Количество шейдов
 * @returns Объект с массивами для яркости и коэффициентов насыщенности
 */
function createDarkThemeLightnessScale(
  baseLightness: number,
  shadeCount: number = 10
): {lightness: number[], saturation: number[]} {
  // Индекс базы в массиве
  const baseIndex = shadeCount === 10 ? 5 : Math.floor(shadeCount / 2);
  
  // Создаем пустые массивы для результатов
  const lightnessScale: number[] = new Array(shadeCount);
  const saturationScale: number[] = new Array(shadeCount);
  
  // Идеальные значения для стандартного случая (когда baseLightness ≈ 45-50%)
  const IDEAL_BASE = 45;        // Идеальная яркость базового цвета для темной темы
  const IDEAL_DARK_END = 15;    // Идеальная яркость для шейда 50 (темный край)
  const IDEAL_LIGHT_END = 85;   // Идеальная яркость для шейда 900 (светлый край)
  
  // Определяем границы шкалы с учетом яркости базового цвета
  let minDarkLightness; // Яркость для шейда 50 (темный край)
  let maxLightLightness; // Яркость для шейда 900 (светлый край)
  
  // Если базовый цвет темнее идеального
  if (baseLightness < IDEAL_BASE) {
    // Уменьшаем яркость темного края пропорционально
    // Чем темнее базовый цвет, тем темнее и темный край
    const darkFactor = Math.max(0.3, baseLightness / IDEAL_BASE);
    minDarkLightness = Math.max(5, IDEAL_DARK_END * darkFactor);
    
    // Уменьшаем яркость светлого края пропорционально
    const lightReduction = (IDEAL_BASE - baseLightness) * 1.2;
    maxLightLightness = Math.max(baseLightness + 15, IDEAL_LIGHT_END - lightReduction);
    
    // Для очень темных базовых цветов (менее 20%) дополнительно ограничиваем максимальную яркость
    if (baseLightness < 20) {
      maxLightLightness = Math.min(maxLightLightness, 70);
    }
  }
  // Если базовый цвет светлее идеального
  else if (baseLightness > IDEAL_BASE) {
    // ИСПРАВЛЕНИЕ: Увеличиваем яркость темного края вместо уменьшения
    // Чем светлее базовый цвет, тем светлее и темный край должен быть
    const brightnessFactor = baseLightness / IDEAL_BASE;
    minDarkLightness = Math.min(30, IDEAL_DARK_END + (baseLightness - IDEAL_BASE) * 0.5);
    
    // Увеличиваем яркость светлого края пропорционально
    const baseExcess = baseLightness - IDEAL_BASE;
    maxLightLightness = Math.min(95, IDEAL_LIGHT_END + baseExcess * 0.3);
  }
  // Если базовый цвет близок к идеальному
  else {
    // Используем стандартные значения
    minDarkLightness = IDEAL_DARK_END;
    maxLightLightness = IDEAL_LIGHT_END;
  }
  
  // Дополнительная проверка граничных значений
  minDarkLightness = Math.max(5, minDarkLightness);
  maxLightLightness = Math.min(95, maxLightLightness);
  
  // Проверка что минимальная яркость < базовой яркости
  // Критично для монотонности
  if (minDarkLightness >= baseLightness) {
    minDarkLightness = Math.max(5, baseLightness - 5);
  }
  
  // Проверка что базовая яркость < максимальной яркости
  // Критично для монотонности
  if (maxLightLightness <= baseLightness) {
    maxLightLightness = baseLightness + 5;
  }
  
  // Set the base color brightness at position 500
  lightnessScale[baseIndex] = baseLightness;
  saturationScale[baseIndex] = 1.0; // Base saturation
  
  // Fill the dark part (from 50 to 400) - STRICTLY MONOTONIC
  for (let i = 0; i < baseIndex; i++) {
    // Нелинейное распределение для более плавного перехода в темной части
    const t = i / baseIndex;
    
    // Особая нелинейная функция для очень темных базовых цветов (менее 20%)
    let easedT;
    if (baseLightness < 20) {
      // Для очень темных базовых цветов используем более плавную кривую
      // Это предотвратит скачки яркости между темными оттенками
      easedT = Math.pow(t, 1.8);
    } else if (baseLightness > 60) {
      // ДОБАВЛЕНИЕ: Для очень светлых базовых цветов используем более крутую кривую
      // Это обеспечит более плавный переход и лучшее распределение яркости
      easedT = Math.pow(t, 1.3);
    } else {
      // Стандартная нелинейная функция для других базовых цветов
      easedT = Math.pow(t, 1.5);
    }
    
    // Дополнительная защита от слишком малой разницы между шейдами
    lightnessScale[i] = minDarkLightness + easedT * (baseLightness - minDarkLightness);
    
    // Saturation for dark shades
    const satFactor = 1 - (i / baseIndex);
    saturationScale[i] = 1.0 + (satFactor * 0.15);
  }
  
  // Fill the light part (from 600 to 900) - STRICTLY MONOTONIC
  for (let i = baseIndex + 1; i < shadeCount; i++) {
    const t = (i - baseIndex) / (shadeCount - baseIndex - 1);
    
    // Нелинейная функция и для светлой части, особенно для темных базовых цветов
    let easedT = t;
    if (baseLightness < 30) {
      // Для темных базовых цветов замедляем рост яркости
      // Это создаст более постепенный переход к максимальной яркости
      easedT = Math.pow(t, 0.8);
    } else if (baseLightness > 60) {
      // ДОБАВЛЕНИЕ: Для светлых базовых цветов ускоряем рост яркости
      // Это создаст более заметную разницу между оттенками
      easedT = Math.pow(t, 1.1); 
    }
    
    lightnessScale[i] = baseLightness + easedT * (maxLightLightness - baseLightness);
    
    // Saturation for light shades
    saturationScale[i] = 1.0 - (t * 0.05);
  }
  
  // ENSURE STRICT MONOTONICITY
  // For dark theme: 50 (dark) -> 500 (base) -> 900 (light)
  
  // Check monotonicity for shades from 50 to 500
  for (let i = 1; i <= baseIndex; i++) {
    if (lightnessScale[i] <= lightnessScale[i-1]) {
      // Current shade must be strictly lighter than previous
      lightnessScale[i] = lightnessScale[i-1] + 2;
    }
  }
  
  // Check monotonicity for shades from 500 to 900
  for (let i = baseIndex + 1; i < shadeCount; i++) {
    if (lightnessScale[i] <= lightnessScale[i-1]) {
      // Current shade must be strictly lighter than previous
      lightnessScale[i] = lightnessScale[i-1] + 2;
    }
  }
  
  // Final check of extreme shades
  // Shade 50 guaranteed darker than base
  lightnessScale[0] = Math.min(lightnessScale[0], baseLightness - 2);
  
  // Shade 900 guaranteed lighter than base
  lightnessScale[shadeCount-1] = Math.max(lightnessScale[shadeCount-1], baseLightness + 2);
  
  // ДОБАВЛЕНИЕ: Проверка минимальной разницы между соседними шейдами для всей палитры
  // Это обеспечит хорошую видимость различий между соседними оттенками
  const MIN_DIFF = baseLightness > 60 ? 3 : 2.5; // Для светлых базовых цветов увеличиваем минимальную разницу
  
  // Проверка от шейда 50 до 900
  for (let i = 1; i < shadeCount; i++) {
    // Пропускаем проверку для базового цвета
    if (i === baseIndex || i - 1 === baseIndex) continue;
    
    const currentDiff = Math.abs(lightnessScale[i] - lightnessScale[i-1]);
    if (currentDiff < MIN_DIFF) {
      // Увеличиваем разницу до минимального значения
      if (i < baseIndex) {
        // Для темной части (50-400)
        lightnessScale[i] = lightnessScale[i-1] + MIN_DIFF;
      } else {
        // Для светлой части (600-900)
        lightnessScale[i] = lightnessScale[i-1] + MIN_DIFF;
      }
    }
  }
  
  // Дополнительная проверка монотонности для очень темных базовых цветов
  if (baseLightness < 20) {
    // Проверяем минимальную разницу между соседними темными шейдами
    const MIN_DIFF = 2.5; // Минимальная разница между соседними шейдами для темных базовых
    
    // Проверка от шейда 50 до 400
    for (let i = 1; i < baseIndex; i++) {
      if (lightnessScale[i] - lightnessScale[i-1] < MIN_DIFF) {
        // Увеличиваем разницу до минимального значения
        lightnessScale[i] = lightnessScale[i-1] + MIN_DIFF;
      }
    }
  }
  
  // Округляем значения яркости
  const roundedLightnessScale = lightnessScale.map(value => 
    Math.max(1, Math.min(99, Math.round(value)))
  );
  
  return {
    lightness: roundedLightnessScale,
    saturation: saturationScale
  };
}

/**
 * Creates a dark palette with a base color at position 500
 */
function createDarkPaletteWithBaseAt500(
  lightPalette: ColorPalette,
  base500Index: number,
  baseColor: string
): ColorPalette {
  const totalShades = lightPalette.shades.length;
  const baseColorObj = colord(baseColor);
  const baseHsl = baseColorObj.toHsl();
  
  // Создаем улучшенную шкалу яркости и насыщенности
  const lightnessAndSaturation = createDarkThemeLightnessScale(baseHsl.l, totalShades);
  
  // Извлекаем значения яркости и множители насыщенности
  const lightnessValues = lightnessAndSaturation.lightness;
  const saturationMultipliers = lightnessAndSaturation.saturation;
  
  // Создаем все шейды
  const darkShades: ColorShade[] = [];
  
  // Генерируем все шейды на основе оттенка базового цвета
  for (let i = 0; i < totalShades; i++) {
    const originalShade = lightPalette.shades[i];
    
    if (i === base500Index) {
      // Это позиция 500 - используем оригинальный базовый цвет
      darkShades.push({
        name: originalShade.name,
        value: baseColor,
        isBase: true
      });
    } else {
      // Создаем новый шейд на основе оттенка базового цвета
      const targetLightness = lightnessValues[i];
      
      // Корректируем насыщенность с помощью множителя
      const newSaturation = Math.min(100, Math.max(0, baseHsl.s * saturationMultipliers[i]));
      
      const newColor = colord({
        h: baseHsl.h,
        s: newSaturation,
        l: targetLightness
      }).toHex();
      
      darkShades.push({
        name: originalShade.name,
        value: newColor,
        isBase: false
      });
    }
  }
  
  return {
    ...lightPalette,
    baseColor: baseColor,
    shades: darkShades
  };
}

/**
 * Ensures contrast between adjacent shades
 */
function ensureContrastBetweenShades(
  shades: ColorShade[], 
  skipIndex: number = -1
): void {
  for (let i = 1; i < shades.length; i++) {
    // Skip if current or previous is base color
    if ((i === skipIndex) || (i - 1 === skipIndex)) {
      continue;
    }
    
    const prevColor = colord(shades[i-1].value);
    const currColor = colord(shades[i].value);
    const contrast = prevColor.contrast(currColor);
    
    // If contrast is insufficient
    if (contrast < 1.2) {
      const currHsl = currColor.toHsl();
      
      // Adjust current shade to increase contrast
      // Since we're in dark theme with inverted scale, higher index means lighter color
      let newL = currHsl.l + 5;
      
      // Ensure we don't exceed maximum lightness
      newL = Math.min(newL, 90);
      
      const adjustedColor = colord({
        h: currHsl.h,
        s: currHsl.s,
        l: newL
      }).toHex();
      
      shades[i].value = adjustedColor;
    }
  }
}

/**
 * Checks and corrects contrast between colors
 */
export function ensureContrast(
  foregroundColor: Colord,
  backgroundColor: Colord,
  minRatio: number = 4.5
): Colord {
  let contrast = foregroundColor.contrast(backgroundColor);
  
  // If contrast is insufficient
  if (contrast < minRatio) {
    const fgHsl = foregroundColor.toHsl();
    const bgHsl = backgroundColor.toHsl();
    
    // Determine if we need to lighten or darken the color
    const shouldLighten = fgHsl.l < bgHsl.l;
    
    // Gradually change lightness until we reach the desired contrast
    let step = 5;
    let adjustedColor = foregroundColor;
    
    while (contrast < minRatio) {
      const currentHsl = adjustedColor.toHsl();
      let newL;
      
      if (shouldLighten) {
        newL = Math.min(currentHsl.l + step, 95);
      } else {
        newL = Math.max(currentHsl.l - step, 5);
      }
      
      // If we reached the lightness limit and contrast is still insufficient
      if (newL === currentHsl.l) {
        // Try changing saturation
        const newS = Math.max(currentHsl.s - 10, 0);
        adjustedColor = colord({ ...currentHsl, s: newS });
      } else {
        adjustedColor = colord({ ...currentHsl, l: newL });
      }
      
      contrast = adjustedColor.contrast(backgroundColor);
      
      // Reduce step for more precise adjustment
      step = Math.max(step * 0.8, 1);
      
      // If we made 10 iterations and contrast is still insufficient, exit
      if (step < 1) break;
    }
    
    return adjustedColor;
  }
  
  return foregroundColor;
}

/**
 * Updates dark theme when light theme changes
 */
export function syncDarkTheme(): void {
  console.log('Syncing dark theme with light theme');
  
  // Start generating dark theme with a small delay
  // to ensure all state updates are completed
  setTimeout(() => {
    generateDarkTheme();
  }, 0);
} 