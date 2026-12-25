import { describe, expect, it } from 'vitest';
import { parseCountInput } from './numberInput';

describe('parseCountInput', () => {
  it('keeps the typed text untouched and only reads the value', () => {
    expect(parseCountInput('010')).toBe(10);
    expect(parseCountInput('10,000')).toBe(10000);
    expect(parseCountInput(' 20 ')).toBe(20);
    expect(parseCountInput('0')).toBe(0);
  });

  it('empty is null, non-numeric text is invalid instead of stripped', () => {
    expect(parseCountInput('')).toBeNull();
    expect(parseCountInput('   ')).toBeNull();
    expect(parseCountInput('010-1234-5678')).toBeUndefined();
    expect(parseCountInput('10원')).toBeUndefined();
    expect(parseCountInput('-5')).toBeUndefined();
    expect(parseCountInput('1.5')).toBeUndefined();
  });
});
