import { describe, expect, it } from 'vitest';
import {
  CONTRAST_PAIRS, TEXT_SIZE_SCALES, auditContrast, parseMotionPreference,
  parseTextSize, resolveMotion,
} from './batch27Tools';
import { contrastRatio } from '../ops/accessibility';

describe('batch 27 text size', () => {
  it('defaults to default and rejects unknown values', () => {
    expect(parseTextSize(null)).toBe('default');
    expect(parseTextSize('huge')).toBe('default');
    expect(parseTextSize('xlarge')).toBe('xlarge');
    expect(parseTextSize('small')).toBe('small');
  });

  it('scales monotonically around 1', () => {
    expect(TEXT_SIZE_SCALES.small).toBeLessThan(1);
    expect(TEXT_SIZE_SCALES.default).toBe(1);
    expect(TEXT_SIZE_SCALES.large).toBeGreaterThan(1);
    expect(TEXT_SIZE_SCALES.xlarge).toBeGreaterThan(TEXT_SIZE_SCALES.large);
  });
});

describe('batch 27 reduce motion', () => {
  it('defaults to system and rejects unknown values', () => {
    expect(parseMotionPreference(null)).toBe('system');
    expect(parseMotionPreference('off')).toBe('system');
    expect(parseMotionPreference('reduce')).toBe('reduce');
  });

  it('system follows the OS, explicit choice wins', () => {
    expect(resolveMotion('system', true)).toBe('reduce');
    expect(resolveMotion('system', false)).toBe('full');
    expect(resolveMotion('reduce', false)).toBe('reduce');
    expect(resolveMotion('full', true)).toBe('full');
  });
});

describe('batch 27 contrast audit', () => {
  it('light and dark token pairs all meet their WCAG floor', () => {
    expect(auditContrast('light')).toEqual([]);
    expect(auditContrast('dark')).toEqual([]);
    expect(CONTRAST_PAIRS.dark.length).toBeGreaterThan(15);
  });

  it('danger text passes AA in dark (was ~2.4:1 hardcoded)', () => {
    expect(contrastRatio('#9a3b2e', '#221c16')).toBeLessThan(4.5);
    expect(contrastRatio('#e79a85', '#221c16')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#e79a85', '#171310')).toBeGreaterThanOrEqual(4.5);
  });
});
