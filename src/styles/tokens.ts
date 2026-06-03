/**
 * Design tokens — the single source of truth for the plugin UI.
 *
 * The plugin themes via an `isDarkTheme` prop threaded down from the store
 * (the `body[data-theme]` attribute is not reliably wired), so colors are
 * resolved through getColors(isDark) / getTokens(isDark) rather than CSS
 * variables. Theme-independent scales (radius, spacing, sizes, type) are plain
 * constants. Pseudo-states (:hover/:focus/:disabled) live in styles/controls.css.
 */

export interface ColorTokens {
  /** Brand blue — same in both themes. Used for primary actions, toggles, focus. */
  primary: string;
  primaryText: string;
  /** App background. */
  bg: string;
  /** Surface for rows, inputs, cards, modals. */
  surface: string;
  /** Hover background for surfaces / list items. */
  surfaceHover: string;
  /** Default hairline border. */
  border: string;
  /** Stronger border (focused/secondary controls). */
  borderStrong: string;
  /** Primary text. */
  text: string;
  /** Muted/secondary text. */
  textMuted: string;
  /** Destructive action color. */
  danger: string;
  dangerText: string;
  /** Inline error message block. */
  errorBg: string;
  errorText: string;
  /** Inline success message block. */
  successBg: string;
  successText: string;
  /** Modal overlay scrim. */
  overlay: string;
}

const light: ColorTokens = {
  primary: '#0C8CE9',
  primaryText: '#FFFFFF',
  bg: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceHover: '#F3F4F6',
  border: '#E5E7EB',
  borderStrong: '#D1D5DB',
  text: '#111827',
  textMuted: '#6B7280',
  danger: '#E5484D',
  dangerText: '#FFFFFF',
  errorBg: '#FDECEC',
  errorText: '#B42318',
  successBg: '#ECFDF3',
  successText: '#027A48',
  overlay: 'rgba(0, 0, 0, 0.35)',
};

const dark: ColorTokens = {
  primary: '#0C8CE9',
  primaryText: '#FFFFFF',
  bg: '#1E1E1E',
  surface: '#2C2C2C',
  surfaceHover: '#383838',
  border: '#3C3C3C',
  borderStrong: '#4B5563',
  text: '#FFFFFF',
  textMuted: '#B3B3B3',
  danger: '#E5484D',
  dangerText: '#FFFFFF',
  errorBg: '#3A1B1B',
  errorText: '#FDA29B',
  successBg: '#16301F',
  successText: '#6CE9A6',
  overlay: 'rgba(0, 0, 0, 0.5)',
};

/** Corner radii (px). Color swatches stay 0px intentionally — not from here. */
export const radius = { sm: 4, md: 6, pill: 999 } as const;

/** Spacing scale (px). */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

/** Control heights (px) — compact, Figma-native. */
export const controlHeight = { sm: 28, md: 32, lg: 36 } as const;

export const font = {
  family: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  size: { sm: 12, md: 13, lg: 14 },
  weight: { regular: 400, medium: 500, semibold: 600 },
} as const;

export function getColors(isDark: boolean): ColorTokens {
  return isDark ? dark : light;
}

export interface Tokens {
  color: ColorTokens;
  radius: typeof radius;
  space: typeof space;
  controlHeight: typeof controlHeight;
  font: typeof font;
}

export function getTokens(isDark: boolean): Tokens {
  return { color: getColors(isDark), radius, space, controlHeight, font };
}
