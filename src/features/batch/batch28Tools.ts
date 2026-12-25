/**
 * Batch unit 28: keyboard shortcuts, screen-reader label audit,
 * and touch-target audit.
 *
 * No migration: shortcuts are client behaviour only, labels are
 * markup, and target sizes are CSS. Nothing is stored or sent.
 *
 * Shortcuts follow the Instagram/Facebook web pattern of single
 * keys that only fire outside text entry: typing in a composer,
 * search box, or form never triggers navigation, and browser /
 * OS modifier combinations are left alone.
 */

export type ShortcutAction =
  | 'home' | 'explore' | 'create' | 'community' | 'profile'
  | 'notifications' | 'messages' | 'search' | 'help';

export interface ShortcutDef {
  action: ShortcutAction;
  /** Key as reported by KeyboardEvent.key, lower-cased. */
  key: string;
  /** Value for aria-keyshortcuts. */
  ariaKeys: string;
}

export const SHORTCUTS: ShortcutDef[] = [
  { action: 'home', key: 'h', ariaKeys: 'h' },
  { action: 'explore', key: 'e', ariaKeys: 'e' },
  { action: 'create', key: 'c', ariaKeys: 'c' },
  { action: 'community', key: 'g', ariaKeys: 'g' },
  { action: 'profile', key: 'm', ariaKeys: 'm' },
  { action: 'notifications', key: 'n', ariaKeys: 'n' },
  { action: 'messages', key: 'd', ariaKeys: 'd' },
  { action: 'search', key: '/', ariaKeys: '/' },
  { action: 'help', key: '?', ariaKeys: '?' },
];

export interface ShortcutEventLike {
  key: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  repeat?: boolean;
}

/** True when the event target accepts text, so single-key
 * shortcuts must not fire (composer, search, forms). */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as {
    tagName?: string; isContentEditable?: boolean;
    getAttribute?: (name: string) => string | null;
  };
  if (el.isContentEditable) return true;
  const editableAttr = el.getAttribute?.('contenteditable');
  if (editableAttr !== null && editableAttr !== undefined
    && editableAttr !== 'false') return true;
  const tag = (el.tagName ?? '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

/**
 * Resolve a keydown to a shortcut action, or null. Guards:
 * - modifier combos (Ctrl/Cmd/Alt) belong to browser/OS; Shift is
 *   allowed only because '?' needs it on most layouts.
 * - key repeat is ignored so holding a key cannot spam navigation.
 * - editable targets and an open modal dialog suppress shortcuts
 *   (the dialog owns the keyboard; Esc handling stays with it).
 */
export function matchShortcut(
  event: ShortcutEventLike,
  options: { editable?: boolean; dialogOpen?: boolean } = {},
): ShortcutAction | null {
  if (event.altKey || event.ctrlKey || event.metaKey) return null;
  if (event.repeat) return null;
  if (options.editable || options.dialogOpen) return null;
  const key = event.key.toLowerCase();
  return SHORTCUTS.find((s) => s.key === key)?.action ?? null;
}

export function shortcutFor(action: ShortcutAction): ShortcutDef {
  return SHORTCUTS.find((s) => s.action === action) as ShortcutDef;
}

/* ---- Touch-target audit ---- */

/** WCAG 2.5.8 / platform guidance floor for MOAFANS tap targets. */
export const MIN_TOUCH_TARGET_PX = 44;

/**
 * Interactive selectors raised to the 44px floor in batch 28
 * (see the batch-28 block at the end of global.css). Kept as data
 * so the audit test can assert the stylesheet still covers them.
 */
export const TOUCH_TARGET_SELECTORS = [
  '.feed-chip',
  '.feed-bell-button',
  '.feed-post-button',
  '.feed-logout',
  '.button--text',
  '.notifications-mark-all',
  '.profile-edit-button',
  '.follow-button',
  '.auth-language',
  '.explore-clear',
  '.feed-photo-remove',
  '.feed-photo-tools button',
  '.feed-photo-crop',
  '.meetup-stars button',
  '.explore-region input',
  '.home-inline-link',
  '.feed-back',
  '.explore-favorite-remove',
] as const;

/* ---- Screen-reader label audit ---- */

/**
 * Decorative glyphs that must be aria-hidden so screen readers do
 * not announce "single left-pointing angle quotation mark" etc.
 * Back buttons render "‹ {label}"; the glyph is wrapped, the
 * visible text stays the accessible name.
 */
export const DECORATIVE_GLYPHS = ['‹', '›', '×', '✓', '○'] as const;

/** Icon-only controls verified to carry an aria-label in batch 28. */
export const LABELLED_ICON_CONTROLS = [
  'feed-bell-button',
  'feed-create-tab',
  'explore-clear',
  'feed-photo-remove',
  'media-viewer-close',
  'media-viewer-nav',
  'batch-remove',
] as const;
