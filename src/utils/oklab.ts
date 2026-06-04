import { colord } from 'colord';

/**
 * Self-contained OKLab / OKLCh conversions (Björn Ottosson, 2020).
 *
 * Why hand-rolled instead of a library (culori/chroma): the whole UI bundle is
 * inlined into a single HTML for Figma and the plugin is fully offline. The A11Y
 * shade path needs exactly two round-trips (sRGB↔OKLCh) — pulling a general color
 * library for that is a poor size trade. The matrices below are the published
 * spec constants; this file is auditable in one place.
 *
 * OKLab L is perceptually ~uniform, so an A11Y ramp can be built by assigning L
 * directly (no binary search on HSL lightness like the legacy WCAG-Y approach).
 *
 * HEX parsing/formatting goes through colord at the boundary so rounding matches
 * the rest of the codebase.
 */

export interface Oklch {
  L: number; // perceptual lightness, ~0..1
  C: number; // chroma, ~0..0.4
  h: number; // hue, degrees 0..360
}

interface LinearRgb {
  r: number;
  g: number;
  b: number;
}

// --- sRGB gamma <-> linear -------------------------------------------------

function srgbToLinear(c: number): number {
  // c in 0..1
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(c: number): number {
  // c in 0..1 (after gamut handling)
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

// --- linear sRGB <-> OKLab -------------------------------------------------

function linearRgbToOklab({ r, g, b }: LinearRgb): { L: number; a: number; bb: number } {
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  return {
    L: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    bb: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

function oklabToLinearRgb(L: number, a: number, b: number): LinearRgb {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  return {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  };
}

function inGamut({ r, g, b }: LinearRgb): boolean {
  const eps = 1e-4;
  return (
    r >= -eps && r <= 1 + eps &&
    g >= -eps && g <= 1 + eps &&
    b >= -eps && b <= 1 + eps
  );
}

// --- public API ------------------------------------------------------------

/** Convert a HEX color to OKLCh (L,C,h). Hue is undefined (0) for neutrals. */
export function hexToOklch(hex: string): Oklch {
  const { r, g, b } = colord(hex).toRgb(); // 0..255
  const lin: LinearRgb = {
    r: srgbToLinear(r / 255),
    g: srgbToLinear(g / 255),
    b: srgbToLinear(b / 255),
  };
  const { L, a, bb } = linearRgbToOklab(lin);
  const C = Math.sqrt(a * a + bb * bb);
  let h = (Math.atan2(bb, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { L, C, h };
}

/**
 * Convert OKLCh back to a HEX string, reducing chroma until the color fits the
 * sRGB gamut. Naive per-channel clipping shifts hue for saturated blue/cyan/
 * magenta at extreme lightness; lowering C while holding L and h keeps the hue
 * stable. This is the main correctness-sensitive step of the OKLab migration.
 */
export function oklchToHex({ L, C, h }: Oklch): string {
  const hr = (h * Math.PI) / 180;

  const toLinear = (chroma: number): LinearRgb => {
    const a = Math.cos(hr) * chroma;
    const b = Math.sin(hr) * chroma;
    return oklabToLinearRgb(L, a, b);
  };

  // Binary-search the largest chroma <= C that still fits the gamut.
  let lo = 0;
  let hi = C;
  if (!inGamut(toLinear(C))) {
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(toLinear(mid))) lo = mid;
      else hi = mid;
    }
  } else {
    lo = C;
  }

  const lin = toLinear(lo);
  const clamp01 = (c: number) => Math.max(0, Math.min(1, c));
  const r = Math.round(clamp01(linearToSrgb(clamp01(lin.r))) * 255);
  const g = Math.round(clamp01(linearToSrgb(clamp01(lin.g))) * 255);
  const b = Math.round(clamp01(linearToSrgb(clamp01(lin.b))) * 255);

  return colord({ r, g, b }).toHex();
}

/** Perceptual lightness (OKLab L) of a HEX color, ~0 (black) .. 1 (white). */
export function oklabLightness(hex: string): number {
  return hexToOklch(hex).L;
}
