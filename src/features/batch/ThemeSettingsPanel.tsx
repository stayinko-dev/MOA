import { useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { loadThemePreference, saveThemePreference } from '../../lib/theme';
import {
  loadMotionPreference, loadTextSize, saveMotionPreference, saveTextSize,
} from '../../lib/display';
import { THEME_PREFERENCES, type ThemePreference } from './batch26Tools';
import {
  MOTION_PREFERENCES, TEXT_SIZES,
  type MotionPreference, type TextSize,
} from './batch27Tools';

/** MY settings: theme (batch 26) plus text size and reduce motion
 * (batch 27). All device-only choices; ivory light at default text
 * size following the OS motion setting stays the default. */
export function ThemeSettingsPanel() {
  const { copy } = useLocale();
  const [preference, setPreference] = useState<ThemePreference>(() => loadThemePreference());
  const [textSize, setTextSize] = useState<TextSize>(() => loadTextSize());
  const [motion, setMotion] = useState<MotionPreference>(() => loadMotionPreference());
  const themeLabels: Record<ThemePreference, string> = {
    light: copy.themeTools.light,
    dark: copy.themeTools.dark,
    system: copy.themeTools.system,
  };
  const textSizeLabels: Record<TextSize, string> = {
    small: copy.displayTools.small,
    default: copy.displayTools.defaultSize,
    large: copy.displayTools.large,
    xlarge: copy.displayTools.xlarge,
  };
  const motionLabels: Record<MotionPreference, string> = {
    system: copy.displayTools.motionSystem,
    reduce: copy.displayTools.motionReduce,
    full: copy.displayTools.motionFull,
  };
  return (
    <div className="display-settings">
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
              {themeLabels[value]}
            </button>
          ))}
        </div>
      </div>
      <div className="theme-settings">
        <strong>{copy.displayTools.textSizeTitle}</strong>
        <small>{copy.displayTools.textSizeHint}</small>
        <div className="feed-visibility" role="group" aria-label={copy.displayTools.textSizeTitle}>
          {TEXT_SIZES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={textSize === value}
              className={textSize === value ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => {
                setTextSize(value);
                saveTextSize(value);
              }}
            >
              {textSizeLabels[value]}
            </button>
          ))}
        </div>
        {/* Fixed 15px: the zoom scale itself shows the chosen size. */}
        <p className="text-size-preview">
          {copy.displayTools.preview}
        </p>
      </div>
      <div className="theme-settings">
        <strong>{copy.displayTools.motionTitle}</strong>
        <small>{copy.displayTools.motionHint}</small>
        <div className="feed-visibility" role="group" aria-label={copy.displayTools.motionTitle}>
          {MOTION_PREFERENCES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={motion === value}
              className={motion === value ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => {
                setMotion(value);
                saveMotionPreference(value);
              }}
            >
              {motionLabels[value]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
