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
    // tokens.css: --text #3d2f23, --text-muted #6f5f4c,
    // --accent-dark #6f4f16 on --bg / --surface / --accent-soft.
    for (const ground of ['#fffdf8', '#f6efe3']) {
      expect(contrastRatio('#3d2f23', ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio('#6f5f4c', ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio('#6f4f16', ground)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
