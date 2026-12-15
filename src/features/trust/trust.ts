/**
 * Trust & safety unit: pure rules shared by the profile trust panel,
 * meetup attendance marking, and admin stats.
 *
 * Positive history (hosted / attended / reviews / completed challenges)
 * is public trust signal. No-show history is not: it is only returned
 * for the member themselves (and admins), so the panel never shames
 * anyone publicly. Zero values are hidden rather than shown as 0,
 * same rule as the home dashboard.
 */

export type TrustStats = {
  hostedCount: number;
  attendedCount: number;
  reviewAverage: number | null;
  reviewCount: number;
  completedChallenges: number;
  /** Null when the viewer may not see it (anyone but self/admin). */
  noShowCount: number | null;
};

/** No-shows inside the window that pause new RSVPs (DB trigger mirrors). */
export const NO_SHOW_LIMIT = 3;
export const NO_SHOW_WINDOW_DAYS = 90;

export type NoShowLevel = 'none' | 'caution' | 'limited';

export function noShowLevel(count: number | null): NoShowLevel {
  if (count === null || count <= 0) return 'none';
  return count >= NO_SHOW_LIMIT ? 'limited' : 'caution';
}

export type TrustItemKey = 'hosted' | 'attended' | 'reviews' | 'challenges';

/** Which positive stats are worth showing (non-zero only). */
export function visibleTrustItems(stats: TrustStats): TrustItemKey[] {
  const items: TrustItemKey[] = [];
  if (stats.hostedCount > 0) items.push('hosted');
  if (stats.attendedCount > 0) items.push('attended');
  if (stats.reviewCount > 0 && stats.reviewAverage !== null) items.push('reviews');
  if (stats.completedChallenges > 0) items.push('challenges');
  return items;
}

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/** Parse the member_trust_stats RPC payload; unknown shapes read as empty. */
export function parseTrustStats(data: unknown): TrustStats {
  const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const reviewAverage = typeof d.review_average === 'number' ? d.review_average : null;
  return {
    hostedCount: num(d.hosted_count),
    attendedCount: num(d.attended_count),
    reviewAverage: reviewAverage === null
      ? null
      : Math.round(reviewAverage * 10) / 10,
    reviewCount: num(d.review_count),
    completedChallenges: num(d.completed_challenges),
    noShowCount: typeof d.no_show_count === 'number' ? d.no_show_count : null,
  };
}

export type AttendanceStatus = 'attended' | 'no_show';
