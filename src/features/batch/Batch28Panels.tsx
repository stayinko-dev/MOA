import { useLocale } from '../../i18n/locale';
import { SHORTCUTS, type ShortcutAction } from './batch28Tools';

/** Shortcut list shared by the MY settings panel and the "?"
 * help dialog in the feed, so both always agree. */
export function ShortcutList() {
  const { copy } = useLocale();
  const labels: Record<ShortcutAction, string> = {
    home: copy.keyboardTools.home,
    explore: copy.keyboardTools.explore,
    create: copy.keyboardTools.create,
    community: copy.keyboardTools.community,
    profile: copy.keyboardTools.profile,
    notifications: copy.keyboardTools.notifications,
    messages: copy.keyboardTools.messages,
    search: copy.keyboardTools.search,
    help: copy.keyboardTools.help,
  };
  return (
    <ul className="shortcut-list">
      {SHORTCUTS.map((shortcut) => (
        <li key={shortcut.action} className="shortcut-row">
          <span>{labels[shortcut.action]}</span>
          <kbd className="shortcut-key">{shortcut.key}</kbd>
        </li>
      ))}
    </ul>
  );
}

/** MY settings (batch 28): keyboard shortcut reference. The
 * shortcuts themselves live in FeedScreen; this panel only
 * documents them, including that typing never triggers them. */
export function KeyboardSettingsPanel() {
  const { copy } = useLocale();
  return (
    <div className="theme-settings">
      <strong>{copy.keyboardTools.title}</strong>
      <small>{copy.keyboardTools.hint}</small>
      <ShortcutList />
    </div>
  );
}
