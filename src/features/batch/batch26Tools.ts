/**
 * Batch unit 26: OG share image PNG, app icon/splash check, and
 * token-based dark mode.
 *
 * No migration: the theme choice is device state (localStorage),
 * and the PNG assets are generated into dist at build time by
 * scripts/generate-share-images.mjs (binary files cannot ride the
 * text snapshot push, so the images travel as base64 in that script
 * and are written out during `npm run build`).
 */

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'moa:theme';
export const THEME_PREFERENCES: ThemePreference[] = ['light', 'dark', 'system'];

/** Ivory luxury stays the default: no stored choice means light,
 * never a surprise dark first screen. */
export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'light';

export function parseThemePreference(value: unknown): ThemePreference {
  return value === 'dark' || value === 'system' || value === 'light'
    ? value
    : DEFAULT_THEME_PREFERENCE;
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === 'system') return systemPrefersDark ? 'dark' : 'light';
  return preference;
}

/** Browser chrome color per resolved theme (matches --bg tokens). */
export const THEME_COLORS: Record<ResolvedTheme, string> = {
  light: '#f7f3ec',
  dark: '#171310',
};

/** Share/icon PNGs written into dist by the build script. Sizes are
 * the contract: messengers want a 1200x630 OG card, install prompts
 * want 192/512 (plus maskable), iOS wants a 180 apple-touch icon. */
export const SHARE_IMAGES = [
  { path: 'og-image.png', width: 1200, height: 630 },
  { path: 'icons/icon-192.png', width: 192, height: 192 },
  { path: 'icons/icon-512.png', width: 512, height: 512 },
  { path: 'icons/icon-maskable-512.png', width: 512, height: 512 },
  { path: 'icons/apple-touch-icon.png', width: 180, height: 180 },
] as const;

export const OG_IMAGE_URL = 'https://stayinko-dev.github.io/MOA/og-image.png';
