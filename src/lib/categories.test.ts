import { describe, expect, it } from 'vitest';
import { CATEGORIES, INTEREST_CATEGORIES, KNOWHOW_CATEGORIES, LIFE_HELP_CATEGORIES } from './categories';

describe('category registry', () => {
  it('one list covers life help, know-how and interests without overlap', () => {
    expect(CATEGORIES).toContain('Hospital help');
    expect(CATEGORIES).toContain('Ballet');
    const total = LIFE_HELP_CATEGORIES.length + KNOWHOW_CATEGORIES.length + INTEREST_CATEGORIES.length;
    expect(total).toBe(CATEGORIES.length);
  });
});
