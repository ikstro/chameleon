import { colord, extend } from 'colord';
import mixPlugin from 'colord/plugins/mix';
import a11yPlugin from 'colord/plugins/a11y';
import { hexToOklch, oklchToHex, oklabLightness } from './oklab';

// Extending colord with plugins
extend([mixPlugin, a11yPlugin]);

/**
 * Chroma-correction multipliers used by the OKLab chroma envelope.
 * `dark` gives the deepest shades a slight richness boost (the gamut clamp caps it).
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
  // Base-color placement: 'perceptual' = slot nearest the base's own lightness
  // (A11Y toggle ON); 'center' = base pinned at 500 (toggle OFF).
  basePlacement: 'perceptual' | 'center';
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
 * Creates a linear target-lightness scale in OKLab L space (0 = black, 1 = white)
 * for A11Y-compatible placement. OKLab L is perceptually ~uniform, so an evenly
 * spaced scale already reads as evenly spaced to the eye — no per-step correction.
 */
function createA11yBrightnessScale(shadeCount: number): number[] {
  // OKLab L endpoints: lightest shade (50) near white, darkest (900) deep but not black.
  const minBrightness = 0.27; // OKLab L for the darkest shade (900)
  const maxBrightness = 0.96; // OKLab L for the lightest shade (50)

  // Creating an array for brightness scale
  const scale: number[] = [];

  // Linear distribution from light to dark — predictable and perceptually even in OKLab.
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

// Minimal per-step OKLab-L room when a centered ramp is squeezed (perceptually
// extreme base, e.g. yellow ≈0.90 or near-white). Smaller than MIN_DELTA_L so the
// ramp stays STRICTLY monotonic by construction even with no room — no ties, no
// post-pass needed (that pass is what created duplicates at the 0.99 ceiling).
const CENTERED_MIN_STEP = 0.012;

/**
 * Builds a CENTERED OKLab-L scale: the base's own lightness (`pivotL`) anchors the
 * center index, and shades interpolate linearly to a light and a dark edge — strictly
 * monotonic BY CONSTRUCTION. Used for both light (index 0 = lightest) and dark
 * (index 0 = darkest) themes via `startLighter`. The edges are nudged outward so each
 * side always has at least `CENTERED_MIN_STEP` of room per shade; a perceptually
 * extreme base just compresses one side (subtle but distinct steps), never inverts or
 * ties. No separate monotonic pass — the caller must NOT run `enforceMonotonicOklab`
 * for centered ramps (its fixed MIN_DELTA_L would re-introduce ties).
 */
export function createCenteredOklabScale(
  shadeCount: number,
  pivotL: number,
  startEdge: number,
  endEdge: number,
  startLighter: boolean
): number[] {
  const baseIndex = shadeCount === 10 ? 5 : Math.floor(shadeCount / 2);
  const startCount = baseIndex;                 // indices 0 .. baseIndex-1
  const endCount = shadeCount - 1 - baseIndex;  // indices baseIndex+1 .. last

  // Push an edge to the correct side of the pivot with guaranteed room.
  const fixEdge = (edge: number, count: number, lighter: boolean): number => {
    if (count <= 0) return pivotL;
    return lighter
      ? Math.min(0.995, Math.max(edge, pivotL + count * CENTERED_MIN_STEP))
      : Math.max(0.005, Math.min(edge, pivotL - count * CENTERED_MIN_STEP));
  };
  const eStart = fixEdge(startEdge, startCount, startLighter);
  const eEnd = fixEdge(endEdge, endCount, !startLighter);

  const scale = new Array<number>(shadeCount);
  scale[baseIndex] = pivotL;
  for (let i = 0; i < baseIndex; i++) {
    scale[i] = pivotL + ((baseIndex - i) / startCount) * (eStart - pivotL); // i=0 -> eStart
  }
  for (let i = baseIndex + 1; i < shadeCount; i++) {
    scale[i] = pivotL + ((i - baseIndex) / endCount) * (eEnd - pivotL);     // last -> eEnd
  }
  return scale;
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
 * The single OKLab shade engine behind BOTH modes. OKLab L is perceptually ~uniform,
 * so the ramp is built by assigning each slot its target L directly — no binary search
 * and no post-correction passes. The base color is always kept verbatim at its slot
 * (byte-exact hex, `isBase` highlighting preserved).
 *
 * `basePlacement` is the ONLY difference between the two modes:
 *  - 'perceptual': base sits at the slot nearest its own OKLab lightness (honest
 *    placement — a light yellow lands near shade 100, a deep blue near 700).
 *  - 'center': base pinned at the center index (500), with the scale built adaptively
 *    around the base's actual lightness — the classic "brand color is always 500".
 */
export function generateOklabColorShades(
  baseColor: string,
  shadeCount: number = 10,
  options: Partial<ShadeGeneratorOptions> = {}
): GeneratorResult {
  const mergedOptions: ShadeGeneratorOptions = {
    clampBaseColor: true,
    preserveBaseHue: true,
    maintainContrast: true,
    saturationPattern: 'gradual',
    basePlacement: 'perceptual',
    ...options
  };

  // Verbatim base color plus an HSL-clamped copy used only to pick the base slot.
  // `baseColorClamped` stays HSL-derived so isBase behaves exactly as before for
  // out-of-range inputs (orthogonal to the OKLab math).
  const originalBaseColor = colord(baseColor);
  let baseColorObj = colord(baseColor);
  let baseColorHsl = baseColorObj.toHsl();
  let baseColorClamped = false;

  if (mergedOptions.clampBaseColor) {
    const { h, s, l } = baseColorHsl;
    if (l < VALID_LIGHTNESS_RANGE.min || l > VALID_LIGHTNESS_RANGE.max) {
      const newL = Math.max(VALID_LIGHTNESS_RANGE.min, Math.min(l, VALID_LIGHTNESS_RANGE.max));
      baseColorObj = colord({ h, s, l: newL });
      baseColorHsl = baseColorObj.toHsl();
      baseColorClamped = true;
    }
  }

  // Hue + chroma + pivot source: the verbatim base (preserveBaseHue) or clamped copy.
  const baseHex = (mergedOptions.preserveBaseHue ? originalBaseColor : baseColorObj).toHex();
  const baseOklch = hexToOklch(baseHex);
  const pivotL = baseOklch.L; // the placed base's own OKLab lightness
  const isNeutral = isNeutralColor(baseColorObj);

  // The only per-mode difference: target L scale + base slot.
  const isCenter = mergedOptions.basePlacement === 'center';
  let brightnessScale: number[];
  let baseColorIndex: number;
  if (isCenter) {
    // Base pinned at 500; scale built around the base's own L (strictly monotonic
    // by construction, so no enforce pass — see createCenteredOklabScale).
    baseColorIndex = shadeCount === 10 ? 5 : Math.floor(shadeCount / 2);
    brightnessScale = createCenteredOklabScale(shadeCount, pivotL, 0.96, 0.27, true);
  } else {
    // Honest placement: base at the fixed-scale slot nearest its own lightness.
    brightnessScale = createA11yBrightnessScale(shadeCount);
    baseColorIndex = findA11yBrightnessIndex(pivotL, brightnessScale);
  }

  // Builds a shade hex for a given target OKLab L, keeping the base hue and shaping
  // chroma along the OKLab base->white / base->black geometry (the genome approach).
  // Lighter than the base, chroma fades toward white so light tints become pale
  // regardless of hue — this is what stops saturated hues (green/yellow/cyan) from
  // "popping" at shade 50. Darker than the base, chroma is kept rich (gamut clamp caps).
  const shadeAt = (targetL: number): string => {
    let chroma: number;
    if (isNeutral) {
      chroma = 0;
    } else if (targetL >= pivotL) {
      // Toward white: chroma = C * (1 - L) / (1 - baseL) — the OKLab base->white line.
      const factor = Math.max(0, Math.min(1, (1 - targetL) / Math.max(0.001, 1 - pivotL)));
      chroma = baseOklch.C * factor;
    } else {
      // Toward black: keep chroma (mild boost on the deepest shades), gamut clamp caps it.
      chroma = baseOklch.C * (targetL < 0.35 ? SATURATION_CORRECTION.dark : 1);
    }
    return oklchToHex({ L: targetL, C: chroma, h: baseOklch.h });
  };

  // Direct assignment per slot; the base slot keeps the untouched original color.
  const colors: string[] = new Array(shadeCount);
  for (let i = 0; i < shadeCount; i++) {
    colors[i] = i === baseColorIndex ? baseHex : shadeAt(brightnessScale[i]);
  }

  // Monotonicity: the centered scale is already strictly monotonic (base L == its
  // scale slot), so it needs no repair — running the fixed-delta pass there would
  // re-introduce ties on squeezed ramps. The perceptual scale inserts the base at a
  // fixed slot whose target rarely matches, so it does need one repair pass.
  if (mergedOptions.maintainContrast && !isCenter) {
    enforceMonotonicOklab(colors, baseColorIndex, shadeAt);
  }

  return { colors, baseColorIndex, baseColorClamped };
}

/**
 * Perceptual placement (the "A11Y" toggle ON): base sits at the slot matching its
 * own lightness. Thin wrapper over the shared OKLab engine.
 */
export function generateA11yColorShades(
  baseColor: string,
  shadeCount: number = 10,
  options: Partial<ShadeGeneratorOptions> = {}
): GeneratorResult {
  return generateOklabColorShades(baseColor, shadeCount, { ...options, basePlacement: 'perceptual' });
}

/**
 * Center placement (the "A11Y" toggle OFF): base pinned at 500 — the classic
 * "brand color is always 500" behavior, now on the same OKLab engine.
 */
export function generateColorShades(
  baseColor: string,
  shadeCount: number = 10,
  options: Partial<ShadeGeneratorOptions> = {}
): GeneratorResult {
  return generateOklabColorShades(baseColor, shadeCount, { ...options, basePlacement: 'center' });
}

// Minimum OKLab-L separation between adjacent shades — replaces the old WCAG
// contrast(1.3) + multi-pass corrections. ~0.05 reads as a clear, even step.
export const MIN_DELTA_L = 0.05;

/**
 * Enforces strictly decreasing OKLab lightness with a minimum gap between
 * neighbors, walking outward from the base slot so the base color stays fixed.
 * Adjusted slots are rebuilt via `shadeAt` to keep hue/chroma consistent.
 */
function enforceMonotonicOklab(
  colors: string[],
  baseIndex: number,
  shadeAt: (targetL: number) => string
): void {
  // Lighter side: base -> shade 50, each must be lighter than its darker neighbor.
  for (let i = baseIndex - 1; i >= 0; i--) {
    const minL = oklabLightness(colors[i + 1]) + MIN_DELTA_L;
    if (oklabLightness(colors[i]) < minL) {
      colors[i] = shadeAt(Math.min(0.99, minL));
    }
  }
  // Darker side: base -> shade 900, each must be darker than its lighter neighbor.
  for (let i = baseIndex + 1; i < colors.length; i++) {
    const maxL = oklabLightness(colors[i - 1]) - MIN_DELTA_L;
    if (oklabLightness(colors[i]) > maxL) {
      colors[i] = shadeAt(Math.max(0.02, maxL));
    }
  }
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