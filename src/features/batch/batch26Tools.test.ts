import { describe, expect, it } from 'vitest';
import {
  OG_IMAGE_URL, SHARE_IMAGES, THEME_COLORS,
  parseThemePreference, resolveTheme,
} from './batch26Tools';

describe('batch26 theme preference', () => {
  it('defaults to ivory light for missing or garbage values', () => {
    expect(parseThemePreference(null)).toBe('light');
    expect(parseThemePreference('sepia')).toBe('light');
    expect(parseThemePreference(undefined)).toBe('light');
  });

  it('keeps stored choices', () => {
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference('system')).toBe('system');
    expect(parseThemePreference('light')).toBe('light');
  });

  it('resolves system from the OS and pins explicit choices', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('theme colors match the bg tokens', () => {
    expect(THEME_COLORS.light).toBe('#f7f3ec');
    expect(THEME_COLORS.dark).toBe('#171310');
  });
});

describe('batch26 share images', () => {
  it('covers the OG card and install icon sizes', () => {
    const byPath = new Map(SHARE_IMAGES.map((image) => [image.path, image]));
    expect(byPath.get('og-image.png')).toMatchObject({ width: 1200, height: 630 });
    expect(byPath.get('icons/icon-192.png')?.width).toBe(192);
    expect(byPath.get('icons/icon-512.png')?.width).toBe(512);
    expect(byPath.get('icons/icon-maskable-512.png')?.width).toBe(512);
    expect(byPath.get('icons/apple-touch-icon.png')?.width).toBe(180);
    expect(OG_IMAGE_URL.endsWith('/og-image.png')).toBe(true);
  });
});
