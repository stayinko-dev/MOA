import { describe, expect, it } from 'vitest';
import { ko } from './ko';

describe('Korean welcome copy', () => {
  it('describes shared interests without mentioning challenge features', () => {
    expect(ko.shell.habits).toBe('함께 즐기기');
    expect(ko.shell.habitsBody).toBe('좋아하는 활동을 함께 즐겨보세요.');
    expect(ko.shell.habitsBody).not.toContain('챌린지');
  });
});

