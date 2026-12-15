import {
  THEME_COLORS, THEME_STORAGE_KEY, parseThemePreference, resolveTheme,
  type ResolvedTheme, type ThemePreference,
} from '../features/batch/batch26Tools';

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function loadThemePreference(): ThemePreference {
  try {
    return parseThemePreference(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return parseThemePreference(null);
  }
}

export function applyTheme(preference: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(preference, systemPrefersDark());
  document.documentElement.dataset.theme = resolved;
  document.documentElement.dataset.themePreference = preference;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_COLORS[resolved]);
  return resolved;
}

export function saveThemePreference(preference: ThemePreference): ResolvedTheme {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    /* Private mode: the choice still applies for this session. */
  }
  return applyTheme(preference);
}

/** Apply the stored choice and follow OS changes while on "system". */
export function initTheme(): void {
  applyTheme(loadThemePreference());
  if (typeof window.matchMedia !== 'function') return;
  const query = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = () => {
    if (loadThemePreference() === 'system') applyTheme('system');
  };
  if (typeof query.addEventListener === 'function') {
    query.addEventListener('change', onChange);
  }
}
