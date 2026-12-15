/**
 * Batch unit 27: dark-mode contrast audit/fixes, text-size setting,
 * and a reduce-motion setting.
 *
 * No migration: both choices are device state (localStorage), like
 * the theme choice from batch 26. Ivory luxury light stays default.
 */
import { contrastRatio } from '../ops/accessibility';

/* ---- Text size ---- */

export type TextSize = 'small' | 'default' | 'large' | 'xlarge';

export const TEXT_SIZE_STORAGE_KEY = 'moa:text-size';
export const TEXT_SIZES: TextSize[] = ['small', 'default', 'large', 'xlarge'];
export const DEFAULT_TEXT_SIZE: TextSize = 'default';

/** Whole-UI scale. The stylesheet is px-based, so the setting uses
 * CSS zoom (browser-zoom-like, layout scales with the text) plus a
 * root font-size for inherited/rem text. */
export const TEXT_SIZE_SCALES: Record<TextSize, number> = {
  small: 0.9375,
  default: 1,
  large: 1.125,
  xlarge: 1.25,
};

export function parseTextSize(value: unknown): TextSize {
  return value === 'small' || value === 'large' || value === 'xlarge'
    || value === 'default'
    ? value
    : DEFAULT_TEXT_SIZE;
}

/* ---- Reduce motion ---- */

export type MotionPreference = 'system' | 'reduce' | 'full';
export type ResolvedMotion = 'reduce' | 'full';

export const MOTION_STORAGE_KEY = 'moa:motion';
export const MOTION_PREFERENCES: MotionPreference[] = ['system', 'reduce', 'full'];
export const DEFAULT_MOTION_PREFERENCE: MotionPreference = 'system';

export function parseMotionPreference(value: unknown): MotionPreference {
  return value === 'reduce' || value === 'full' || value === 'system'
    ? value
    : DEFAULT_MOTION_PREFERENCE;
}

/** "system" follows the OS prefers-reduced-motion setting; an
 * explicit in-app choice wins either way. */
export function resolveMotion(
  preference: MotionPreference,
  systemPrefersReduced: boolean,
): ResolvedMotion {
  if (preference === 'system') return systemPrefersReduced ? 'reduce' : 'full';
  return preference;
}

/* ---- Contrast audit (dark + light) ---- */

/** Token values mirrored from src/styles/tokens.css. The audit test
 * fails if a pair drops below its WCAG floor, so a token tweak in
 * CSS must be mirrored here and re-checked. */
export const LIGHT_TOKENS = {
  bg: '#f7f3ec',
  surface: '#fffdf9',
  text: '#2b2118',
  textMuted: '#6f6152',
  accent: '#a67c37',
  accentDark: '#85622a',
  accentSoft: '#f3ead9',
  danger: '#9a3b2e',
  dangerBg: '#9a3b2c',
  onDanger: '#f7f3ec',
} as const;

export const DARK_TOKENS = {
  bg: '#171310',
  surface: '#221c16',
  text: '#f3ead9',
  textMuted: '#c9b797',
  accent: '#c99b4a',
  accentDark: '#dbb96e',
  accentSoft: '#33291b',
  danger: '#e79a85',
  dangerBg: '#8f4232',
  onDanger: '#f7f3ec',
} as const;

export type ContrastPair = {
  foreground: string;
  background: string;
  /** 4.5 = WCAG AA normal text; 3 = AA large text / icons / focus. */
  minimum: number;
  label: string;
};

function pairsFor(tokens: typeof LIGHT_TOKENS | typeof DARK_TOKENS): ContrastPair[] {
  const grounds = [tokens.bg, tokens.surface, tokens.accentSoft];
  const pairs: ContrastPair[] = [];
  for (const ground of grounds) {
    pairs.push(
      { foreground: tokens.text, background: ground, minimum: 4.5, label: 'text' },
      { foreground: tokens.textMuted, background: ground, minimum: 4.5, label: 'muted text' },
      { foreground: tokens.accentDark, background: ground, minimum: 4.5, label: 'accent text' },
      { foreground: tokens.danger, background: ground, minimum: 4.5, label: 'danger text' },
      { foreground: tokens.accent, background: ground, minimum: 3, label: 'accent icon/large' },
    );
  }
  pairs.push(
    { foreground: tokens.bg, background: tokens.text, minimum: 4.5, label: 'primary button' },
    { foreground: tokens.bg, background: tokens.accentDark, minimum: 4.5, label: 'primary hover' },
    { foreground: tokens.surface, background: tokens.accentDark, minimum: 4.5, label: 'accent button' },
    { foreground: tokens.onDanger, background: tokens.dangerBg, minimum: 4.5, label: 'danger button' },
  );
  return pairs;
}

export const CONTRAST_PAIRS: Record<'light' | 'dark', ContrastPair[]> = {
  light: pairsFor(LIGHT_TOKENS),
  dark: pairsFor(DARK_TOKENS),
};

export function auditContrast(theme: 'light' | 'dark'): ContrastPair[] {
  return CONTRAST_PAIRS[theme].filter(
    (pair) => contrastRatio(pair.foreground, pair.background) < pair.minimum,
  );
}
