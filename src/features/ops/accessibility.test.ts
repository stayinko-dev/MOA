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
  it('keeps ivory-luxury text tokens at WCAG AA on every ground', () => {
    // tokens.css: --text #2b2118, --text-muted #6f604c,
    // --accent-dark #85622a on --bg / --surface / --accent-soft.
    for (const ground of ['#f7f3ec', '#fffdf9', '#f3ead9']) {
      expect(contrastRatio('#2b2118', ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio('#6f604c', ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio('#85622a', ground)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
