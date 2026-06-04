import { colord, Colord, extend } from 'colord';
import mixPlugin from 'colord/plugins/mix';
import a11yPlugin from 'colord/plugins/a11y';
import { useTokensStore } from '../store';
import { GlobalTokens, ColorShade } from '../types';
import { MIN_DELTA_L, createCenteredOklabScale } from './colorShadeGenerator';
import { applyLockedShades } from './shadeLocks';
import { hexToOklch, oklchToHex, oklabLightness } from './oklab';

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

// Dark-theme target OKLab L endpoints: shade 50 (index 0) is the darkest,
// shade 900 (last index) the lightest — the inverse of the light ramp.
const DARK_MIN_L = 0.20;
const DARK_MAX_L = 0.92;

/**
 * Generates the dark theme from the light theme — a single OKLab engine for BOTH
 * modes. The `a11yMode` flag only chooses base placement (the same fork as the light
 * generator): 'perceptual' = base at the slot nearest its own lightness; 'center' =
 * base pinned at 500. The dark ramp inverts lightness (50 dark → 900 light); each
 * shade keeps its own hue/chroma (slightly boosted) at its dark target L. The base is
 * kept verbatim and a monotonic repair fixes ordering around it. Per-shade locks win.
 */
export function generateDarkTheme(
  _options: DarkThemeOptions = DEFAULT_OPTIONS
): void {
  const store = useTokensStore.getState();
  const lightTheme = store.global.light;
  const currentDarkTheme = store.global.dark;
  const darkThemeName = currentDarkTheme.themeName || 'Dark';

  const basePlacement: 'perceptual' | 'center' = store.a11yMode ? 'perceptual' : 'center';
  const shadeCount = lightTheme.palettes[0]?.shades.length || 10;
  const centerIndex = shadeCount === 10 ? 5 : Math.floor(shadeCount / 2);

  // Fixed inverted OKLab-L scale for perceptual mode (index 0 darkest → last lightest).
  const fixedDarkTargetL: number[] = [];
  for (let i = 0; i < shadeCount; i++) {
    const t = shadeCount > 1 ? i / (shadeCount - 1) : 0;
    fixedDarkTargetL.push(DARK_MIN_L + t * (DARK_MAX_L - DARK_MIN_L));
  }

  // Builds a dark shade from a source hex: keep its hue/chroma (boosted) at target L.
  const buildDarkShade = (sourceHex: string, targetL: number): string => {
    const { C, h } = hexToOklch(sourceHex);
    return oklchToHex({ L: targetL, C: C * 1.1, h });
  };

  const darkPalettes = lightTheme.palettes.map(palette => {
    const baseShadeIndex = palette.shades.findIndex(shade => shade.isBase);
    const baseShade = baseShadeIndex >= 0 ? palette.shades[baseShadeIndex] : null;

    // Per-palette dark target scale + base slot, by placement mode.
    let darkTargetL: number[];
    let baseIndexDark = -1;
    if (basePlacement === 'center') {
      // Base pinned at 500; scale centered on the base's own L → strictly monotonic
      // by construction (no enforce pass; index 0 darkest so startLighter = false).
      baseIndexDark = centerIndex;
      const pivotL = baseShade ? oklabLightness(baseShade.value) : 0.5;
      darkTargetL = createCenteredOklabScale(shadeCount, pivotL, DARK_MIN_L, DARK_MAX_L, false);
    } else {
      // Honest placement: base at the fixed-scale slot nearest its own lightness.
      darkTargetL = fixedDarkTargetL;
      if (baseShade) {
        const baseL = oklabLightness(baseShade.value);
        let minDiff = Number.MAX_VALUE;
        for (let i = 0; i < shadeCount; i++) {
          const diff = Math.abs(baseL - darkTargetL[i]);
          if (diff < minDiff) { minDiff = diff; baseIndexDark = i; }
        }
      }
    }

    const darkHexes = palette.shades.map((shade, i) => buildDarkShade(shade.value, darkTargetL[i]));

    if (baseShade) {
      darkHexes[baseIndexDark] = baseShade.value;
      // Perceptual inserts the base at a fixed slot → repair ordering (dark L increases
      // with index). Centered is monotonic by construction, so it needs no repair.
      if (basePlacement !== 'center') {
        enforceMonotonicOklabDark(darkHexes, baseIndexDark, palette.shades, buildDarkShade);
      }
    }

    const finalDarkShades: ColorShade[] = palette.shades.map((shade, index) => ({
      ...shade,
      value: darkHexes[index],
      isBase: index === baseIndexDark,
    }));

    return { ...palette, shades: finalDarkShades };
  });

  // Preserve per-shade dark locks across regeneration (no-op if none).
  const darkPalettesWithLocks = darkPalettes.map(palette => {
    const previous = currentDarkTheme.palettes.find(p => p.name === palette.name);
    return { ...palette, shades: applyLockedShades(palette.shades, previous?.shades) };
  });

  const darkTheme: GlobalTokens = {
    ...lightTheme,
    name: lightTheme.name,
    themeName: darkThemeName,
    palettes: darkPalettesWithLocks
  };

  useTokensStore.setState({
    global: {
      ...store.global,
      dark: darkTheme
    }
  });
}

/**
 * Enforces strictly increasing OKLab lightness with a minimum gap, walking outward
 * from the (pinned) base slot so the base is never moved. Dark theme inverts the
 * light direction: index 0 ("50") is darkest, the last index ("900") lightest.
 * Adjusted slots are rebuilt from their own source hue/chroma via `buildDarkShade`.
 */
function enforceMonotonicOklabDark(
  darkHexes: string[],
  baseIndex: number,
  sources: ColorShade[],
  buildDarkShade: (sourceHex: string, targetL: number) => string
): void {
  // Lighter side (above base): each must be lighter than its lower-index neighbor.
  for (let i = baseIndex + 1; i < darkHexes.length; i++) {
    const minL = oklabLightness(darkHexes[i - 1]) + MIN_DELTA_L;
    if (oklabLightness(darkHexes[i]) < minL) {
      darkHexes[i] = buildDarkShade(sources[i].value, Math.min(0.98, minL));
    }
  }
  // Darker side (below base): each must be darker than its higher-index neighbor.
  for (let i = baseIndex - 1; i >= 0; i--) {
    const maxL = oklabLightness(darkHexes[i + 1]) - MIN_DELTA_L;
    if (oklabLightness(darkHexes[i]) > maxL) {
      darkHexes[i] = buildDarkShade(sources[i].value, Math.max(0.02, maxL));
    }
  }
}

/**
 * Checks and corrects contrast between colors (kept utility; WCAG-based).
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
