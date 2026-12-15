import { useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { loadThemePreference, saveThemePreference } from '../../lib/theme';
import { THEME_PREFERENCES, type ThemePreference } from './batch26Tools';

/** MY settings: light / dark / system. Device-only choice; the
 * ivory luxury light theme stays the default. */
export function ThemeSettingsPanel() {
  const { copy } = useLocale();
  const [preference, setPreference] = useState<ThemePreference>(() => loadThemePreference());
  const labels: Record<ThemePreference, string> = {
    light: copy.themeTools.light,
    dark: copy.themeTools.dark,
    system: copy.themeTools.system,
  };
  return (
    <div className="theme-settings">
      <strong>{copy.themeTools.title}</strong>
      <small>{copy.themeTools.hint}</small>
      <div className="feed-visibility" role="group" aria-label={copy.themeTools.title}>
        {THEME_PREFERENCES.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={preference === value}
            className={preference === value ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => {
              setPreference(value);
              saveThemePreference(value);
            }}
          >
            {labels[value]}
          </button>
        ))}
      </div>
    </div>
  );
}
