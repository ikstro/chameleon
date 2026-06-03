import { colord, extend } from 'colord';
import mixPlugin from 'colord/plugins/mix';
import a11yPlugin from 'colord/plugins/a11y';

// Extending colord with plugins
extend([mixPlugin, a11yPlugin]);

/**
 * Default brightness constants for each shade (L in HSL)
 * These values define the base brightness for each shade
 */
const DEFAULT_LIGHTNESS = {
  50: 95,   // Very light
  100: 90,  // Light
  200: 82,  // Light-medium
  300: 73,  // Medium-light
  400: 64,  // Lighter than medium
  500: 55,  // Medium
  600: 45,  // Darker than medium
  700: 36,  // Medium-dark
  800: 28,  // Dark-medium
  900: 20   // Very dark
};

/**
 * Saturation constants (S in HSL)
 * Used to adjust saturation based on brightness
 */
const SATURATION_CORRECTION = {
  light: 0.9,    // Reduce saturation for very light shades
  mid: 1.0,      // Maintain for medium ones
  dark: 1.1      // Slightly increase for dark ones
};

/**
 * Brightness limits for valid input colors
 */
const VALID_LIGHTNESS_RANGE = {
  min: 10,
  max: 95
};

/**
 * Interface for generator settings
 */
export interface ShadeGeneratorOptions {
  clampBaseColor: boolean;      // Whether to limit the base color to valid range
  preserveBaseHue: boolean;     // Whether to preserve the base color hue
  maintainContrast: boolean;    // Whether to maintain minimum contrast between adjacent shades
  saturationPattern: 'uniform' | 'gradual' | 'preserve';  // Pattern of saturation change
}

/**
 * Interface for the generation process result
 */
export interface GeneratorResult {
  colors: string[];             // Array of generated colors in HEX
  baseColorIndex: number;       // Index of base color in the array
  baseColorClamped: boolean;    // Whether the base color was adjusted
}

/**
 * Calculates the relative perceived brightness of a color using the WCAG formula
 * Returns a value from 0 to 1, where 0 is black, 1 is white
 */
function getPerceivedBrightness(color: any): number {
  // Using function from colord a11y plugin, which calculates the value using formula
  // Y = 0.2126 * R + 0.7152 * G + 0.0722 * B
  return color.brightness();
}

/**
 * Creates a map of target brightness values accounting for perception
 * for A11Y-compatible color scale placement
 */
function createA11yBrightnessScale(shadeCount: number): number[] {
  // Standard contrast values for shades from light to dark
  const minBrightness = 0.15; // Minimum brightness for the darkest shade (900)
  const maxBrightness = 0.95; // Maximum brightness for the lightest shade (50) - slightly increased from 0.92
  
  // Creating an array for brightness scale
  const scale: number[] = [];
  
  // New simplified algorithm with linear brightness distribution - 
  // this will make the scale more predictable and stable
  const step = (maxBrightness - minBrightness) / (shadeCount - 1);
  for (let i = 0; i < shadeCount; i++) {
    // From lightest (shade 50, index 0) to darkest (shade 900, last index)
    scale[i] = maxBrightness - i * step;
  }
  
  // Ensuring strict monotonicity (each next shade MUST be darker)
  for (let i = 1; i < scale.length; i++) {
    if (scale[i] >= scale[i-1]) {
      // Each next shade must be strictly darker than the previous one
      scale[i] = scale[i-1] - 0.05;
    }
  }
  
  return scale;
}

/**
 * Finds the most suitable index on the brightness scale for the base color
 * taking into account perceived brightness
 */
function findA11yBrightnessIndex(
  baseBrightness: number, 
  brightnessScale: number[]
): number {
  let closestIndex = 0;
  let minDifference = Math.abs(baseBrightness - brightnessScale[0]);
  
  for (let i = 1; i < brightnessScale.length; i++) {
    const difference = Math.abs(baseBrightness - brightnessScale[i]);
    if (difference < minDifference) {
      minDifference = difference;
      closestIndex = i;
    }
  }
  
  return closestIndex;
}

/**
 * Checks if a color is neutral (gray)
 * Colors with saturation close to zero are considered neutral
 */
function isNeutralColor(color: any, threshold: number = 5): boolean {
  const hsl = color.toHsl();
  return hsl.s <= threshold;
}

/**
 * Generates shades with accessibility (A11Y) in mind
 * Adjusts color positions based on their perceived brightness
 */
export function generateA11yColorShades(
  baseColor: string,
  shadeCount: number = 10,
  options: Partial<ShadeGeneratorOptions> = {}
): GeneratorResult {
  // Setting default values for options
  const mergedOptions: ShadeGeneratorOptions = {
    clampBaseColor: true,
    preserveBaseHue: true,
    maintainContrast: true,
    saturationPattern: 'gradual',
    ...options
  };

  // Converting base color to colord object and saving the original
  const originalBaseColor = colord(baseColor);
  let baseColorObj = colord(baseColor);
  let baseColorHsl = baseColorObj.toHsl();
  
  // Variables for tracking adjustments
  let baseColorClamped = false;
  
  // Checking if the base color needs to be limited (only for index determination)
  if (mergedOptions.clampBaseColor) {
    const { h, s, l } = baseColorHsl;
    
    if (l < VALID_LIGHTNESS_RANGE.min || l > VALID_LIGHTNESS_RANGE.max) {
      const newL = Math.max(
        VALID_LIGHTNESS_RANGE.min, 
        Math.min(l, VALID_LIGHTNESS_RANGE.max)
      );
      baseColorObj = colord({ h, s, l: newL });
      baseColorHsl = baseColorObj.toHsl();
      baseColorClamped = true;
    }
  }
  
  // Creating an array of target brightness values for A11Y-compatible distribution
  const brightnessScale = createA11yBrightnessScale(shadeCount);
  
  // Getting perceived brightness of the base color
  const baseBrightness = getPerceivedBrightness(baseColorObj);
  
  // Finding the index on the brightness scale most closely matching the base color
  const baseColorIndex = findA11yBrightnessIndex(baseBrightness, brightnessScale);
  
  // Creating a result array considering the base color in the center
  const result: any[] = new Array(shadeCount);
  
  // Checking if the base color is neutral
  const isNeutral = isNeutralColor(baseColorObj);
  
  // Setting original base color in its place
  // NEW APPROACH: Always keep the original base color, don't adjust it to the scale
  if (originalBaseColor !== null && mergedOptions.preserveBaseHue) {
    result[baseColorIndex] = originalBaseColor;
  } else {
    result[baseColorIndex] = baseColorObj;
  }
  
  // HSL of the base color
  const baseHsl = result[baseColorIndex].toHsl();
  
  // Minimum brightness difference between adjacent shades
  const MIN_BRIGHTNESS_DIFF = 0.05;
  
  // 1. Generating shades lighter than the base (indices from 0 to baseColorIndex-1)
  // Going from base to the lightest (50)
  for (let i = baseColorIndex - 1; i >= 0; i--) {
    // Target brightness for current position
    let targetBrightness = brightnessScale[i];
    
    // Ensuring minimum brightness difference with adjacent shade
    if (i === baseColorIndex - 1) {
      // For shade adjacent to the base
      const minBrightness = getPerceivedBrightness(result[baseColorIndex]) + MIN_BRIGHTNESS_DIFF;
      if (targetBrightness < minBrightness) {
        targetBrightness = minBrightness;
      }
    } else if (i < shadeCount - 1) {
      // For other shades relative to their neighbor
      const prevBrightness = getPerceivedBrightness(result[i + 1]);
      const minBrightness = prevBrightness + MIN_BRIGHTNESS_DIFF;
      if (targetBrightness < minBrightness) {
        targetBrightness = minBrightness;
      }
    }
    
    // Starting with base HSL
    let h = baseHsl.h;
    let s = baseHsl.s;
    
    // If color is neutral (gray)
    if (isNeutral) {
      s = 0;
    } else if (mergedOptions.saturationPattern === 'gradual') {
      // Light shades - less saturated
      if (i < shadeCount * 0.3) { // Light shades (first 30%)
        s = Math.max(5, baseHsl.s * SATURATION_CORRECTION.light);
      } else if (i > shadeCount * 0.7) { // Dark shades (last 30%)
        s = Math.min(100, baseHsl.s * SATURATION_CORRECTION.dark);
      }
    }
    
    // Gradually changing brightness (L in HSL) until reaching target perceived brightness
    // Using binary search for efficiency
    let minL = baseHsl.l;  // Starting from base color brightness
    let maxL = 100;
    let currentL = baseHsl.l;
    let bestL = currentL;
    let bestDiff = Number.MAX_VALUE;
    
    for (let attempt = 0; attempt < 10; attempt++) {  // Limiting iterations
      currentL = (minL + maxL) / 2;
      
      // Checking current perceived brightness
      const currentColor = colord({ h, s, l: currentL });
      const currentBrightness = getPerceivedBrightness(currentColor);
      
      const diff = Math.abs(currentBrightness - targetBrightness);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestL = currentL;
      }
      
      // Refining search range
      if (Math.abs(currentBrightness - targetBrightness) < 0.01) {
        break; // Enough close
      } else if (currentBrightness > targetBrightness) {
        maxL = currentL; // Too light
      } else {
        minL = currentL; // Too dark
      }
    }
    
    // Final saturation adjustment
    let finalS = s;
    if (mergedOptions.saturationPattern === 'gradual') {
      if (bestL > 80) {
        finalS = s * SATURATION_CORRECTION.light;
      }
    }
    
    // Creating shade with found brightness
    result[i] = colord({ h, s: finalS, l: bestL });
  }
  
  // 2. Generating shades darker than the base (indices from baseColorIndex+1 to shadeCount-1)
  // Going from base to the darkest (900)
  for (let i = baseColorIndex + 1; i < shadeCount; i++) {
    // Target brightness for current position
    let targetBrightness = brightnessScale[i];
    
    // Ensuring minimum brightness difference with adjacent shade
    if (i === baseColorIndex + 1) {
      // For shade adjacent to the base
      const maxBrightness = getPerceivedBrightness(result[baseColorIndex]) - MIN_BRIGHTNESS_DIFF;
      if (targetBrightness > maxBrightness) {
        targetBrightness = maxBrightness;
      }
    } else if (i > 0) {
      // For other shades relative to their neighbor
      const prevBrightness = getPerceivedBrightness(result[i - 1]);
      const maxBrightness = prevBrightness - MIN_BRIGHTNESS_DIFF;
      if (targetBrightness > maxBrightness) {
        targetBrightness = maxBrightness;
      }
    }
    
    // Starting with base HSL
    let h = baseHsl.h;
    let s = baseHsl.s;
    
    // If color is neutral (gray)
    if (isNeutral) {
      s = 0;
    } else if (mergedOptions.saturationPattern === 'gradual') {
      // Dark shades - more saturated
      if (i > shadeCount * 0.7) { // Dark shades (last 30%)
        s = Math.min(100, baseHsl.s * SATURATION_CORRECTION.dark);
      } else if (i > shadeCount * 0.5) { // Medium shades (50-70%)
        s = Math.min(100, baseHsl.s * 1.05);
      }
    }
    
    // Gradually changing brightness (L in HSL) until reaching target perceived brightness
    // Using binary search for efficiency
    let minL = 0;
    let maxL = baseHsl.l;  // Starting from base color brightness
    let currentL = baseHsl.l;
    let bestL = currentL;
    let bestDiff = Number.MAX_VALUE;
    
    for (let attempt = 0; attempt < 10; attempt++) {  // Limiting iterations
      currentL = (minL + maxL) / 2;
      
      // Checking current perceived brightness
      const currentColor = colord({ h, s, l: currentL });
      const currentBrightness = getPerceivedBrightness(currentColor);
      
      const diff = Math.abs(currentBrightness - targetBrightness);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestL = currentL;
      }
      
      // Refining search range
      if (Math.abs(currentBrightness - targetBrightness) < 0.01) {
        break; // Enough close
      } else if (currentBrightness > targetBrightness) {
        maxL = currentL; // Too light
      } else {
        minL = currentL; // Too dark
      }
    }
    
    // Final saturation adjustment
    let finalS = s;
    if (mergedOptions.saturationPattern === 'gradual') {
      if (bestL < 30) {
        finalS = Math.min(s * SATURATION_CORRECTION.dark, 100);
      }
    }
    
    // Creating shade with found brightness
    result[i] = colord({ h, s: finalS, l: bestL });
  }
  
  // Additional brightness check for shades (HSL) to ensure monotonicity
  for (let i = 1; i < result.length; i++) {
    // Skip base color
    if (i === baseColorIndex || i - 1 === baseColorIndex) continue;
    
    const prevHsl = result[i-1].toHsl();
    const currHsl = result[i].toHsl();
    
    // In light theme each next shade must be darker than the previous one
    if (currHsl.l >= prevHsl.l) {
      // Adjusting to ensure current is at least 3% darker than previous
      const newL = Math.max(2, prevHsl.l - 3);
      result[i] = colord({ ...currHsl, l: newL });
    }
  }
  
  // Checking and adjusting contrast between all adjacent shades,
  // but skip base color!
  if (mergedOptions.maintainContrast) {
    ensureContrastBetweenA11yShades(result, 1.3, baseColorIndex); // Skip base color in correction
  }
  
  // Final perceived brightness check and monotonicity
  const brightnessValues = result.map(color => getPerceivedBrightness(color));
  
  // Checking decreasing brightness from index 0 to baseColorIndex-1
  for (let i = 1; i < baseColorIndex; i++) {
    if (brightnessValues[i] >= brightnessValues[i-1]) {
      // Adjusting if not decreasing
      const prevColor = result[i-1];
      const currColor = result[i];
      const currHsl = currColor.toHsl();
      
      // Decreasing brightness by 5% from previous value
      const targetBrightness = brightnessValues[i-1] - 0.05;
      
      // Binary search for precise adjustment
      let minL = 2;
      let maxL = currHsl.l;
      let bestL = currHsl.l;
      
      for (let attempt = 0; attempt < 5; attempt++) {
        const midL = (minL + maxL) / 2;
        const testColor = colord({ ...currHsl, l: midL });
        const testBrightness = getPerceivedBrightness(testColor);
        
        if (Math.abs(testBrightness - targetBrightness) < 0.01) {
          bestL = midL;
          break;
        } else if (testBrightness > targetBrightness) {
          maxL = midL;
        } else {
          minL = midL;
        }
        
        bestL = midL;
      }
      
      // Applying adjustment
      result[i] = colord({ ...currHsl, l: bestL });
      brightnessValues[i] = getPerceivedBrightness(result[i]);
    }
  }
  
  // Checking decreasing brightness from baseColorIndex+1 to end
  for (let i = baseColorIndex + 2; i < result.length; i++) {
    if (brightnessValues[i] >= brightnessValues[i-1]) {
      // Adjusting if not decreasing
      const prevColor = result[i-1];
      const currColor = result[i];
      const currHsl = currColor.toHsl();
      
      // Decreasing brightness by 5% from previous value
      const targetBrightness = brightnessValues[i-1] - 0.05;
      
      // Binary search for precise adjustment
      let minL = 2;
      let maxL = currHsl.l;
      let bestL = currHsl.l;
      
      for (let attempt = 0; attempt < 5; attempt++) {
        const midL = (minL + maxL) / 2;
        const testColor = colord({ ...currHsl, l: midL });
        const testBrightness = getPerceivedBrightness(testColor);
        
        if (Math.abs(testBrightness - targetBrightness) < 0.01) {
          bestL = midL;
          break;
        } else if (testBrightness > targetBrightness) {
          maxL = midL;
        } else {
          minL = midL;
        }
        
        bestL = midL;
      }
      
      // Applying adjustment
      result[i] = colord({ ...currHsl, l: bestL });
      brightnessValues[i] = getPerceivedBrightness(result[i]);
    }
  }
  
  return {
    colors: result.map(color => color.toHex()),
    baseColorIndex,
    baseColorClamped
  };
}

/**
 * Ensures minimum contrast between adjacent shades for A11Y mode
 */
function ensureContrastBetweenA11yShades(shades: any[], minContrast: number = 1.3, skipIndex: number = -1): void {
  for (let i = 1; i < shades.length; i++) {
    // Skip if this is base color or previous color base
    if (i === skipIndex || i - 1 === skipIndex) {
      continue;
    }
    
    const currentShade = shades[i];
    const previousShade = shades[i - 1];
    
    // Checking current contrast
    let contrast = currentShade.contrast(previousShade);
    
    // If contrast less than required, adjust current shade
    if (contrast < minContrast) {
      const currentHsl = currentShade.toHsl();
      
      // Increasing or decreasing brightness of current shade
      // depending on its position relative to previous
      const prevBrightness = getPerceivedBrightness(previousShade);
      const currBrightness = getPerceivedBrightness(currentShade);
      
      if (currBrightness > prevBrightness) {
        // Current brighter than previous - increase brightness
        const newL = Math.min(currentHsl.l + 5, 98);
        shades[i] = colord({ ...currentHsl, l: newL });
      } else {
        // Current darker than previous - decrease brightness
        const newL = Math.max(currentHsl.l - 5, 2);
        shades[i] = colord({ ...currentHsl, l: newL });
      }
    }
  }
}

/**
 * Calculates adaptive minimum lightness for color shade 900 in light theme
 * Reduces minimum lightness for very dark base colors
 */
function calculateMinLightness(baseLightness: number): number {
  // For shade 900 in light theme
  if (baseLightness < 25) {
    return Math.max(0, 20 - (25 - baseLightness) * 1);
  }
  return 20; // Standard value
}

/**
 * Creates correct brightness scale for light theme
 * Works with any base colors, including very light and very dark
 */
function createLightnessScale(
  shadeCount: number,
  baseLightness: number = 55
): number[] {
  // Base index in array
  const baseIndex = shadeCount === 10 ? 5 : Math.floor(shadeCount / 2);
  
  // Fixed anchor values for ideal case (base color = 50%)
  const IDEAL_LIGHT_END = 95;  // Ideal brightness for shade 50
  const IDEAL_DARK_END = 20;   // Ideal brightness for shade 900
  const IDEAL_BASE = 50;       // Ideal brightness of base color
  
  // Defining stretch edges considering base color brightness
  let lightestShade: number; // Brightness for shade 50
  let darkestShade: number;  // Brightness for shade 900
  
  // If base color darker than ideal
  if (baseLightness < IDEAL_BASE) {
    // Reduce brightness of light edge proportionally
    const reductionFactor = baseLightness / IDEAL_BASE; // 0 to 1
    lightestShade = Math.max(baseLightness + 10, IDEAL_LIGHT_END * reductionFactor);
    // Dark edge remains fixed
    darkestShade = IDEAL_DARK_END;
  }
  // If base color lighter than ideal
  else if (baseLightness > IDEAL_BASE) {
    // Light edge remains fixed
    lightestShade = IDEAL_LIGHT_END;
    // Increase brightness of dark edge proportionally
    const baseExcess = baseLightness - IDEAL_BASE; // How much ideal base exceeded
    darkestShade = Math.min(baseLightness - 10, IDEAL_DARK_END + baseExcess);
  }
  // If base color close to ideal
  else {
    // Use fixed values
    lightestShade = IDEAL_LIGHT_END;
    darkestShade = IDEAL_DARK_END;
  }
  
  // Creating empty array for result
  const scale: number[] = [];
  
  // Filling array with brightness values
  for (let i = 0; i < shadeCount; i++) {
    // For base color position use its original brightness
    if (i === baseIndex) {
      scale.push(baseLightness);
      continue;
    }
    
    let lightness;
    
    // For shades before base (50-400): in light theme they LIGHTER than base
    if (i < baseIndex) {
      // Calculating relative position from base to 50 (0 - base, 1 - shade 50)
      const t = (baseIndex - i) / baseIndex;
      // Linear interpolation from base to lightest shade
      lightness = baseLightness + t * (lightestShade - baseLightness);
    }
    // For shades after base (600-900): in light theme they DARKER than base
    else {
      // Calculating relative position from base to 900 (0 - base, 1 - shade 900)
      const t = (i - baseIndex) / (shadeCount - 1 - baseIndex);
      // Linear interpolation from base to darkest shade
      lightness = baseLightness - t * (baseLightness - darkestShade);
    }
    
    scale.push(lightness);
  }
  
  // Ensuring minimum difference between adjacent shades (in both directions)
  const MIN_DIFF = 3; // Minimum brightness difference between adjacent shades
  
  // Light shades before base (from base to 50)
  for (let i = baseIndex - 1; i >= 0; i--) {
    const nextDarker = scale[i + 1];
    if (scale[i] - nextDarker < MIN_DIFF) {
      scale[i] = nextDarker + MIN_DIFF;
      // Not exceed 98% brightness
      scale[i] = Math.min(98, scale[i]);
    }
  }
  
  // Dark shades before base (from base to 900)
  for (let i = baseIndex + 1; i < shadeCount; i++) {
    const prevLighter = scale[i - 1];
    if (prevLighter - scale[i] < MIN_DIFF) {
      scale[i] = prevLighter - MIN_DIFF;
      // Not go below 2% brightness
      scale[i] = Math.max(2, scale[i]);
    }
  }
  
  // Additional check, that shade 50 (index 0) always lighter than base
  if (scale[0] <= baseLightness) {
    scale[0] = Math.min(98, baseLightness + MIN_DIFF * 2);
  }
  
  // Additional check, that shade 900 (last index) always darker than base
  const lastIndex = shadeCount - 1;
  if (scale[lastIndex] >= baseLightness) {
    scale[lastIndex] = Math.max(2, baseLightness - MIN_DIFF * 2);
  }
  
  // Rounding and limiting values
  return scale.map(value => Math.max(2, Math.min(98, Math.round(value))));
}

/**
 * Finds index of shade with closest brightness value to given
 */
function findClosestLightnessIndex(targetLightness: number, lightnessValues: number[]): number {
  // For standard scale of 10 shades, if we have base mode,
  // always return index for 500 (usually this is index 5)
  if (lightnessValues.length === 10) {
    return 5; // Index for 500
  }
  
  // For non-standard number of shades or other modes
  // use old algorithm for finding closest brightness
  let closestIndex = 0;
  let minDifference = Math.abs(targetLightness - lightnessValues[0]);
  
  for (let i = 1; i < lightnessValues.length; i++) {
    const difference = Math.abs(targetLightness - lightnessValues[i]);
    if (difference < minDifference) {
      minDifference = difference;
      closestIndex = i;
    }
  }
  
  // For non-standard number of shades return average value
  if (lightnessValues.length % 2 === 1) {
    return Math.floor(lightnessValues.length / 2);
  }
  
  return closestIndex;
}

/**
 * Main function for creating color stretch
 * @param baseColor Base color in any format supported by colord (HEX, RGB, HSL and etc.)
 * @param shadeCount Number of shades in stretch (for example, 10 for shades 50-900)
 * @param options Additional generator settings
 * @returns Object with array of colors, base color index and information about adjustment
 */
export function generateColorShades(
  baseColor: string,
  shadeCount: number = 10,
  options: Partial<ShadeGeneratorOptions> = {}
): GeneratorResult {
  // Setting default values for options
  const mergedOptions: ShadeGeneratorOptions = {
    clampBaseColor: true,
    preserveBaseHue: true,
    maintainContrast: true,
    saturationPattern: 'gradual',
    ...options
  };

  // Converting base color to colord object and saving the original
  const originalBaseColor = colord(baseColor);
  let baseColorObj = colord(baseColor);
  let baseColorHsl = baseColorObj.toHsl();
  
  // Variables for tracking adjustments
  let baseColorClamped = false;
  
  // Checking if the base color needs to be limited (only for index determination)
  if (mergedOptions.clampBaseColor) {
    const { h, s, l } = baseColorHsl;
    
    if (l < VALID_LIGHTNESS_RANGE.min || l > VALID_LIGHTNESS_RANGE.max) {
      const newL = Math.max(
        VALID_LIGHTNESS_RANGE.min, 
        Math.min(l, VALID_LIGHTNESS_RANGE.max)
      );
      baseColorObj = colord({ h, s, l: newL });
      baseColorHsl = baseColorObj.toHsl();
      baseColorClamped = true;
    }
  }
  
  // Creating an array of brightness values for all shades based on shade count
  // Passing base color brightness for adaptive calculation
  const lightnessValues = createLightnessScale(shadeCount, baseColorHsl.l);
  
  // Base color always on position 500, which corresponds to index 5 for 10 shades
  // or average index for any other number of shades
  let baseColorIndex = shadeCount === 10 ? 5 : Math.floor(shadeCount / 2);
  
  // Generating all shades of stretch with passing original color
  const colors = generateShades(
    baseColorObj, 
    lightnessValues, 
    baseColorIndex, 
    mergedOptions,
    originalBaseColor // Passing original color
  );
  
  return {
    colors: colors.map(color => color.toHex()),
    baseColorIndex,
    baseColorClamped
  };
}

/**
 * Generates shades for light theme with smart saturation correction
 */
function generateShades(
  baseColor: any, 
  lightnessValues: number[], 
  baseIndex: number,
  options: ShadeGeneratorOptions,
  originalBaseColor: any = null
): any[] {
  const baseHsl = baseColor.toHsl();
  const originalHexValue = originalBaseColor ? originalBaseColor.toHex() : baseColor.toHex();
  
  // Checking if the base color is neutral
  const isNeutral = isNeutralColor(baseColor);
  
  // Result array
  const result: any[] = new Array(lightnessValues.length);
  
  // Setting base color
  if (originalBaseColor !== null && options.preserveBaseHue) {
    result[baseIndex] = originalBaseColor;
  } else {
    result[baseIndex] = baseColor;
  }
  
  // HSL of the base color
  const finalBaseHsl = result[baseIndex].toHsl();
  
  // 1. Generating shades lighter than the base (to 50)
  for (let i = baseIndex - 1; i >= 0; i--) {
    let targetLightness = lightnessValues[i];
    
    // Adjusting saturation
    let saturation = finalBaseHsl.s;
    
    // If color is neutral (gray)
    if (isNeutral) {
      saturation = 0;
    } else if (options.saturationPattern === 'gradual') {
      // Light shades less saturated
      if (targetLightness > 85) {
        saturation = Math.max(5, finalBaseHsl.s * SATURATION_CORRECTION.light);
      } else if (targetLightness > 70) {
        saturation = Math.max(10, finalBaseHsl.s * 0.95);
      }
    }
    
    // Creating shade
    result[i] = colord({ 
      h: finalBaseHsl.h, 
      s: saturation, 
      l: Math.min(targetLightness, 98)
    });
  }
  
  // 2. Generating shades darker than the base (to 900)
  for (let i = baseIndex + 1; i < lightnessValues.length; i++) {
    let targetLightness = lightnessValues[i];
    
    // Adjusting saturation
    let saturation = finalBaseHsl.s;
    
    // If color is neutral (gray)
    if (isNeutral) {
      saturation = 0;
    } else if (options.saturationPattern === 'gradual') {
      // Dark shades more saturated
      if (targetLightness < 30) {
        saturation = Math.min(100, finalBaseHsl.s * SATURATION_CORRECTION.dark);
      } else if (targetLightness < 50) {
        saturation = Math.min(100, finalBaseHsl.s * 1.05);
      }
    }
    
    // Creating shade
    result[i] = colord({ 
      h: finalBaseHsl.h, 
      s: saturation, 
      l: Math.max(targetLightness, 2)
    });
  }
  
  // Improving contrast between shades if needed
  if (options.maintainContrast) {
    ensureContrastBetweenShades(result, 1.2, baseIndex);
  }
  
  // Restoring exact base color
  result[baseIndex] = colord(originalHexValue);
  
  return result;
}

/**
 * Creates adjusted brightness scale, considering base color brightness
 */
function createAdjustedLightnessScale(
  baseLightness: number, 
  originalValues: number[], 
  baseIndex: number
): number[] {
  const result = [...originalValues];
  const totalShades = originalValues.length;
  
  // For standard set of shades (10)
  if (totalShades === 10) {
    // Standard brightness for base color (500)
    const standardBaseLightness = 55; // Standard value for 500
    
    // Calculating difference between standard and actual base color brightness
    const lightnessDiff = baseLightness - standardBaseLightness;
    
    // Base color index (for 10 shades this is usually 5)
    const mid = baseIndex;
    
    // Applying correction to all colors considering distance from center
    for (let i = 0; i < totalShades; i++) {
      // The further from center, the less influence of base color
      const distanceFromMid = Math.abs(i - mid);
      const maxDistance = Math.max(mid, totalShades - mid - 1);
      const scaleFactor = 1 - 0.6 * (distanceFromMid / maxDistance);
      
      // Applying correction, considering distance from center
      const adjustment = lightnessDiff * scaleFactor;
      
      // Adding limits to not go out of reasonable range
      result[i] = Math.max(2, Math.min(98, originalValues[i] + adjustment));
    }
  }
  
  return result;
}

/**
 * Ensures minimum contrast between adjacent shades
 */
function ensureContrastBetweenShades(shades: any[], minContrast: number = 1.2, skipIndex: number = -1): void {
  for (let i = 1; i < shades.length; i++) {
    // Skip correction if this is base color or previous color base
    if (i === skipIndex || i - 1 === skipIndex) {
      continue;
    }
    
    const currentShade = shades[i];
    const previousShade = shades[i - 1];
    
    let contrast = currentShade.contrast(previousShade);
    
    // If contrast less than minimum, adjust current shade
    if (contrast < minContrast) {
      const currentHsl = currentShade.toHsl();
      
      // Since shades go from light to dark, 
      // decrease brightness of current shade
      const newLightness = Math.max(5, currentHsl.l - 5);
      
      // Updating shade with new brightness
      shades[i] = colord({ 
        h: currentHsl.h, 
        s: currentHsl.s, 
        l: newLightness 
      });
    }
  }
}

/**
 * Updates shade count, keeping base color
 */
export function updateShadesCount(
  baseColor: string,
  oldShades: string[],
  newCount: number,
  baseIndex: number,
  options: Partial<ShadeGeneratorOptions> = {}
): GeneratorResult {
  // Getting base color data
  const baseColorObj = colord(baseColor);
  const baseHsl = baseColorObj.toHsl();
  
  // New base color index according to new shade count
  const newBaseIndex = newCount === 10 ? 5 : Math.floor(newCount / 2);
  
  // Creating brightness scale with consideration of new shade count
  const lightnessValues = createLightnessScale(newCount, baseHsl.l);
  
  // Creating full options with priority for preserveBaseHue
  const fullOptions: ShadeGeneratorOptions = {
    clampBaseColor: options.clampBaseColor ?? true,
    preserveBaseHue: true, // Always keep base color hue
    maintainContrast: options.maintainContrast ?? true,
    saturationPattern: options.saturationPattern ?? 'gradual',
  };
  
  // Generating new shades
  const colors = generateShades(
    baseColorObj,
    lightnessValues,
    newBaseIndex,
    fullOptions,
    baseColorObj // Use base color as is
  );
  
  return {
    colors: colors.map(color => color.toHex()),
    baseColorIndex: newBaseIndex,
    baseColorClamped: false
  };
}

/**
 * Function for updating stretch when shade count changes in A11Y mode
 * Completely rewritten to ensure strict monotonicity
 */
export function updateA11yShadesCount(
  baseColor: string,
  oldShades: string[],
  newCount: number,
  baseIndex: number,
  options: Partial<ShadeGeneratorOptions> = {}
): GeneratorResult {
  // Converting base color to colord object
  const baseColorObj = colord(baseColor);
  const baseColorHsl = baseColorObj.toHsl();
  const baseBrightness = getPerceivedBrightness(baseColorObj);
  
  // Setting options for generation
  const mergedOptions: ShadeGeneratorOptions = {
    clampBaseColor: options.clampBaseColor ?? true,
    preserveBaseHue: options.preserveBaseHue ?? true,
    maintainContrast: options.maintainContrast ?? true,
    saturationPattern: options.saturationPattern ?? 'gradual',
    ...options
  };

  // 1. Creating monotonic brightness scale (from light to dark)
  const minBrightness = 0.15; // Minimum brightness for the darkest shade (900)
  const maxBrightness = 0.95; // Maximum brightness for the lightest shade (50)
  const brightnessRange = maxBrightness - minBrightness;
  
  // Creating strictly monotonic scale
  const brightnessScale: number[] = [];
  for (let i = 0; i < newCount; i++) {
    // Linear distribution from light to dark
    const position = i / (newCount - 1);
    const brightness = maxBrightness - position * brightnessRange;
    brightnessScale.push(brightness);
  }
  
  // 2. Generating shades STRICTLY in accordance with brightness scale
  const result: any[] = new Array(newCount);
  
  for (let i = 0; i < newCount; i++) {
    // Target brightness for this position
    const targetBrightness = brightnessScale[i];
    
    // Using HSL of base color as basis for all shades
    const h = baseColorHsl.h;
    let s = baseColorHsl.s;
    
    // Adjusting saturation depending on position on scale
    if (mergedOptions.saturationPattern === 'gradual') {
      if (i < newCount * 0.3) { // Light shades (first 30%)
        s = Math.max(5, baseColorHsl.s * SATURATION_CORRECTION.light);
      } else if (i > newCount * 0.7) { // Dark shades (last 30%)
        s = Math.min(100, baseColorHsl.s * SATURATION_CORRECTION.dark);
      }
    }
    
    // Using binary search for precise brightness L in HSL selection
    let minL = 0;
    let maxL = 100;
    let currentL = 50;
    let bestL = currentL;
    let bestDiff = Number.MAX_VALUE;
    
    for (let attempt = 0; attempt < 10; attempt++) {
      currentL = (minL + maxL) / 2;
      
      // Checking current perceived brightness
      const currentColor = colord({ h, s, l: currentL });
      const currentBrightness = getPerceivedBrightness(currentColor);
      
      const diff = Math.abs(currentBrightness - targetBrightness);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestL = currentL;
      }
      
      // Refining search range
      if (Math.abs(currentBrightness - targetBrightness) < 0.01) {
        break; // Enough close
      } else if (currentBrightness > targetBrightness) {
        maxL = currentL; // Too light
      } else {
        minL = currentL; // Too dark
      }
    }
    
    // Creating shade with found brightness
    result[i] = colord({ h, s, l: bestL });
  }
  
  // 3. Now we need to find index most suitable for base color
  let closestIndex = 0;
  let minDifference = Number.MAX_VALUE;
  
  for (let i = 0; i < newCount; i++) {
    const diff = Math.abs(baseBrightness - getPerceivedBrightness(result[i]));
    if (diff < minDifference) {
      minDifference = diff;
      closestIndex = i;
    }
  }
  
  // 4. Replace shade on this position with original base color
  result[closestIndex] = baseColorObj;
  
  // 5. Additional check for brightness monotonicity of all shades
  const brightnessValues = result.map(color => getPerceivedBrightness(color));
  let isMonotonic = true;
  
  for (let i = 1; i < brightnessValues.length; i++) {
    if (brightnessValues[i] >= brightnessValues[i-1]) {
      isMonotonic = false;
      break;
    }
  }
  
  // If monotonicity violated (usually due to base color insertion)
  if (!isMonotonic) {
    // Sort shades by brightness (from light to dark)
    const sortedIndices = Array.from(Array(result.length).keys())
      .sort((a, b) => brightnessValues[b] - brightnessValues[a]);
    
    const sortedResult = sortedIndices.map(i => result[i]);
    
    // Finding new base color index after sorting
    const baseHex = baseColorObj.toHex();
    const newBaseIndex = sortedResult.findIndex(color => color.toHex() === baseHex);
    
    return {
      colors: sortedResult.map(color => color.toHex()),
      baseColorIndex: newBaseIndex,
      baseColorClamped: false
    };
  }
  
  // 6. Checking and adjusting contrast between adjacent shades
  if (mergedOptions.maintainContrast) {
    ensureContrastBetweenA11yShades(result, 1.3, closestIndex);
  }
  
  return {
    colors: result.map(color => color.toHex()),
    baseColorIndex: closestIndex,
    baseColorClamped: false
  };
}

/**
 * Checks and adjusts color if it goes out of acceptable range
 * @returns Adjusted color and flag whether it was changed
 */
export function validateAndCorrectColor(color: string): { color: string; corrected: boolean } {
  const colorObj = colord(color);
  const hsl = colorObj.toHsl();
  
  let corrected = false;
  
  // Checking if brightness is within acceptable limits
  if (hsl.l < VALID_LIGHTNESS_RANGE.min || hsl.l > VALID_LIGHTNESS_RANGE.max) {
    const newL = Math.max(
      VALID_LIGHTNESS_RANGE.min, 
      Math.min(hsl.l, VALID_LIGHTNESS_RANGE.max)
    );
    
    const correctedColor = colord({ h: hsl.h, s: hsl.s, l: newL });
    return {
      color: correctedColor.toHex(),
      corrected: true
    };
  }
  
  return { color, corrected: false };
} 