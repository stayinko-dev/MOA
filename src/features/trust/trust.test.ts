import { describe, expect, it } from 'vitest';
import {
  NO_SHOW_LIMIT, noShowLevel, parseTrustStats, visibleTrustItems,
  type TrustStats,
} from './trust';

const empty: TrustStats = {
  hostedCount: 0, attendedCount: 0, reviewAverage: null, reviewCount: 0,
  completedChallenges: 0, noShowCount: null,
};

describe('trust stats', () => {
  it('hides zero values instead of showing them', () => {
    expect(visibleTrustItems(empty)).toEqual([]);
    expect(visibleTrustItems({
      ...empty, hostedCount: 3, reviewAverage: 4.8, reviewCount: 5,
    })).toEqual(['hosted', 'reviews']);
  });

  it('parses the RPC payload and rounds the review average', () => {
    expect(parseTrustStats({
      hosted_count: 2, attended_count: 7, review_average: 4.8333,
      review_count: 6, completed_challenges: 1, no_show_count: null,
    })).toEqual({
      hostedCount: 2, attendedCount: 7, reviewAverage: 4.8,
      reviewCount: 6, completedChallenges: 1, noShowCount: null,
    });
    expect(parseTrustStats(null)).toEqual(empty);
    expect(parseTrustStats('nope')).toEqual(empty);
  });

  it('maps no-show counts to caution / limited at the limit', () => {
    expect(noShowLevel(null)).toBe('none');
    expect(noShowLevel(0)).toBe('none');
    expect(noShowLevel(1)).toBe('caution');
    expect(noShowLevel(NO_SHOW_LIMIT - 1)).toBe('caution');
    expect(noShowLevel(NO_SHOW_LIMIT)).toBe('limited');
  });
});
