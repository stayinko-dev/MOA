import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const globalCss = readFileSync(
  join(process.cwd(), 'src/styles/global.css'), 'utf8');
const feedScreen = readFileSync(
  join(process.cwd(), 'src/features/feed/FeedScreen.tsx'), 'utf8');
import {
  LABELLED_ICON_CONTROLS, MIN_TOUCH_TARGET_PX, SHORTCUTS,
  TOUCH_TARGET_SELECTORS, isEditableTarget, matchShortcut, shortcutFor,
} from './batch28Tools';

describe('batch 28 keyboard shortcuts', () => {
  it('maps each documented key to its action', () => {
    expect(matchShortcut({ key: 'h' })).toBe('home');
    expect(matchShortcut({ key: 'E' })).toBe('explore');
    expect(matchShortcut({ key: 'c' })).toBe('create');
    expect(matchShortcut({ key: 'g' })).toBe('community');
    expect(matchShortcut({ key: 'm' })).toBe('profile');
    expect(matchShortcut({ key: 'n' })).toBe('notifications');
    expect(matchShortcut({ key: 'd' })).toBe('messages');
    expect(matchShortcut({ key: '/' })).toBe('search');
    expect(matchShortcut({ key: '?' })).toBe('help');
    expect(matchShortcut({ key: 'x' })).toBeNull();
  });

  it('never fires while typing, in a dialog, or with modifiers', () => {
    expect(matchShortcut({ key: 'h' }, { editable: true })).toBeNull();
    expect(matchShortcut({ key: 'h' }, { dialogOpen: true })).toBeNull();
    expect(matchShortcut({ key: 'h', ctrlKey: true })).toBeNull();
    expect(matchShortcut({ key: 'h', metaKey: true })).toBeNull();
    expect(matchShortcut({ key: 'h', altKey: true })).toBeNull();
    expect(matchShortcut({ key: 'h', repeat: true })).toBeNull();
  });

  it('detects editable targets only', () => {
    expect(isEditableTarget(document.createElement('input'))).toBe(true);
    expect(isEditableTarget(document.createElement('textarea'))).toBe(true);
    expect(isEditableTarget(document.createElement('select'))).toBe(true);
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    expect(isEditableTarget(editable)).toBe(true);
    expect(isEditableTarget(document.createElement('button'))).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });

  it('has unique keys and aria values for every action', () => {
    const keys = SHORTCUTS.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const shortcut of SHORTCUTS) {
      expect(shortcutFor(shortcut.action)).toBe(shortcut);
      expect(shortcut.ariaKeys).toBe(shortcut.key);
    }
  });
});

describe('batch 28 touch-target audit', () => {
  it('stylesheet raises every audited selector to the 44px floor', () => {
    const block = globalCss.slice(globalCss.indexOf('/* Batch 28'));
    expect(block.length).toBeGreaterThan(0);
    for (const selector of TOUCH_TARGET_SELECTORS) {
      expect(block, selector).toContain(selector);
    }
    expect(block).toContain(`min-height: ${MIN_TOUCH_TARGET_PX}px`);
    expect(block).toContain(`min-width: ${MIN_TOUCH_TARGET_PX}px`);
  });
});

describe('batch 28 screen-reader label audit', () => {
  it('icon-only controls keep a labelled class in the stylesheet', () => {
    for (const className of LABELLED_ICON_CONTROLS) {
      expect(globalCss, className).toContain(`.${className}`);
    }
  });

  it('nav and header buttons advertise their shortcuts', () => {
    for (const action of ['create', 'messages', 'notifications']) {
      expect(feedScreen).toContain(`shortcutFor('${action}')`);
    }
    expect(feedScreen).toContain('aria-keyshortcuts={shortcutFor(t.id).ariaKeys}');
  });

  it('back glyphs are decorative, not part of the accessible name', () => {
    expect(feedScreen).not.toContain('‹ {');
    expect(feedScreen).toContain('<span aria-hidden="true">‹</span>');
  });
});
