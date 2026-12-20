import { describe, expect, it } from 'vitest';
import {
  ACCESSIBILITY_CHECKS, contrastRatio, parseLastAccessibilityCheck,
} from './accessibility';

describe('accessibility audit record', () => {
  it('parses a stored record and drops unknown checks', () => {
    const raw = JSON.stringify({
      at: '2026-12-15T00:00:00.000Z',
      checks: ['keyboard', 'bogus', 'contrast'],
    });
    expect(parseLastAccessibilityCheck(raw)).toEqual({
      at: '2026-12-15T00:00:00.000Z',
      checks: ['keyboard', 'contrast'],
    });
  });

  it('rejects missing or broken records', () => {
    expect(parseLastAccessibilityCheck(null)).toBeNull();
    expect(parseLastAccessibilityCheck('not json')).toBeNull();
    expect(parseLastAccessibilityCheck('{"at":"nope"}')).toBeNull();
  });

  it('covers the eight audit areas', () => {
    expect(ACCESSIBILITY_CHECKS).toHaveLength(8);
  });
});

describe('contrastRatio', () => {
  it('keeps white-pattern text tokens at WCAG AA on every ground', () => {
    // tokens.css: --text #191919, --text-muted #6b6b6b,
    // --accent-dark #c62f24 on --bg / --surface / --accent-soft.
    for (const ground of ['#ffffff', '#f5f5f5']) {
      expect(contrastRatio('#191919', ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio('#6b6b6b', ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio('#c62f24', ground)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
