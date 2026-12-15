import { describe, expect, it } from 'vitest';
import { BATCH23_RECHECKS, CSS_SPLITS, summarizeBatch23 } from './batch23Tools';

describe('batch23 CSS split registry', () => {
  it('keeps admin and demo styles out of the first screen', () => {
    const byId = Object.fromEntries(CSS_SPLITS.map((split) => [split.id, split]));
    expect(byId.admin.loadedWith).toBe('admin-chunk');
    expect(byId.demo.loadedWith).toBe('demo-only');
    expect(byId.shorts.loadedWith).toBe('shorts-chunk');
    for (const split of CSS_SPLITS) {
      expect(split.file.endsWith('.css')).toBe(true);
      expect(split.file).not.toContain('global.css');
    }
  });

  it('has unique split ids and files', () => {
    expect(new Set(CSS_SPLITS.map((s) => s.id)).size).toBe(CSS_SPLITS.length);
    expect(new Set(CSS_SPLITS.map((s) => s.file)).size).toBe(CSS_SPLITS.length);
  });
});

describe('summarizeBatch23', () => {
  it('counts code-done checks and keeps device checks manual', () => {
    const summary = summarizeBatch23();
    expect(summary.done + summary.manual).toBe(BATCH23_RECHECKS.length);
    expect(summary.manual).toBe(3);
    expect(summary.remaining.every((item) => item.state === 'manual')).toBe(true);
    expect(summary.donePercent).toBe(
      Math.round((summary.done / BATCH23_RECHECKS.length) * 100),
    );
  });

  it('covers css, accessibility and error-empty areas', () => {
    const areas = new Set(BATCH23_RECHECKS.map((item) => item.area));
    expect(areas).toEqual(new Set(['css', 'accessibility', 'error-empty']));
    expect(new Set(BATCH23_RECHECKS.map((item) => item.id)).size)
      .toBe(BATCH23_RECHECKS.length);
  });

  it('handles an empty recheck list without dividing by zero', () => {
    expect(summarizeBatch23([]).donePercent).toBe(0);
  });
});
