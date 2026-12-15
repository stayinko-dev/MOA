/**
 * Feed unit: sort orders, hide / not-interested feedback, pinning
 * rules, and media-viewer navigation as pure logic so the screen,
 * the API layer, and the tests all share one definition.
 *
 * Feedback is stored on the device first (localStorage) so hiding a
 * post always works; once 20261215_feed_unit.sql is applied the same
 * signal is also recorded server-side for admin volume counts. The
 * signal only down-weights topics/authors in the interest sort — it
 * never hides other members' posts from anyone else.
 */
import type { FeedPost } from './feedApi';

export type FeedSort = 'latest' | 'popular' | 'interests';

export const FEED_SORTS: FeedSort[] = ['latest', 'popular', 'interests'];
export const FEED_SORT_KEY = 'moa-feed-sort';
export const FEED_FEEDBACK_KEY = 'moa-feed-feedback-v1';
/** Instagram-style cap on pinned posts per profile. */
export const MAX_PINNED_POSTS = 3;

export function parseFeedSort(value: string | null | undefined): FeedSort {
  return value === 'popular' || value === 'interests' ? value : 'latest';
}

export type FeedFeedback = {
  /** Posts hidden from my feed (hide and not-interested both land here). */
  hiddenPostIds: string[];
  /** Not-interested count per canonical topic. */
  mutedTopics: Record<string, number>;
  /** Not-interested count per author id. */
  mutedAuthors: Record<string, number>;
};

export const EMPTY_FEEDBACK: FeedFeedback = {
  hiddenPostIds: [], mutedTopics: {}, mutedAuthors: {},
};

const MAX_HIDDEN = 200;

function countRecord(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, number> = {};
  for (const [key, count] of Object.entries(value as Record<string, unknown>)) {
    if (typeof count === 'number' && Number.isFinite(count) && count > 0) {
      out[key] = Math.min(10, Math.floor(count));
    }
  }
  return out;
}

/** Parse stored feedback; anything malformed reads as no feedback. */
export function parseFeedFeedback(raw: string | null | undefined): FeedFeedback {
  if (!raw) return { ...EMPTY_FEEDBACK };
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const hidden = Array.isArray(parsed.hiddenPostIds)
      ? parsed.hiddenPostIds.filter((id): id is string => typeof id === 'string')
      : [];
    return {
      hiddenPostIds: [...new Set(hidden)].slice(-MAX_HIDDEN),
      mutedTopics: countRecord(parsed.mutedTopics),
      mutedAuthors: countRecord(parsed.mutedAuthors),
    };
  } catch {
    return { ...EMPTY_FEEDBACK };
  }
}

export function hidePost(feedback: FeedFeedback, postId: string): FeedFeedback {
  if (feedback.hiddenPostIds.includes(postId)) return feedback;
  return {
    ...feedback,
    hiddenPostIds: [...feedback.hiddenPostIds, postId].slice(-MAX_HIDDEN),
  };
}

export function unhidePost(feedback: FeedFeedback, postId: string): FeedFeedback {
  return {
    ...feedback,
    hiddenPostIds: feedback.hiddenPostIds.filter((id) => id !== postId),
  };
}

/**
 * "Not interested" hides this post and down-weights its topics and
 * author in the interest sort. Counts cap at 10 so one bad afternoon
 * cannot mute a topic forever.
 */
export function applyNotInterested(
  feedback: FeedFeedback,
  post: Pick<FeedPost, 'id' | 'authorId' | 'topics'>,
): FeedFeedback {
  const mutedTopics = { ...feedback.mutedTopics };
  for (const topic of post.topics) {
    mutedTopics[topic] = Math.min(10, (mutedTopics[topic] ?? 0) + 1);
  }
  const mutedAuthors = { ...feedback.mutedAuthors };
  if (post.authorId) {
    mutedAuthors[post.authorId] = Math.min(10, (mutedAuthors[post.authorId] ?? 0) + 1);
  }
  return { ...hidePost(feedback, post.id), mutedTopics, mutedAuthors };
}

/**
 * Merge device feedback with the server copy (same signal recorded in
 * both places). Counts take the max so one tap never counts twice.
 */
export function mergeFeedFeedback(a: FeedFeedback, b: FeedFeedback): FeedFeedback {
  const mergeCounts = (x: Record<string, number>, y: Record<string, number>) => {
    const out = { ...x };
    for (const [key, count] of Object.entries(y)) {
      out[key] = Math.max(out[key] ?? 0, count);
    }
    return out;
  };
  return {
    hiddenPostIds: [...new Set([...a.hiddenPostIds, ...b.hiddenPostIds])].slice(-MAX_HIDDEN),
    mutedTopics: mergeCounts(a.mutedTopics, b.mutedTopics),
    mutedAuthors: mergeCounts(a.mutedAuthors, b.mutedAuthors),
  };
}

export function isHidden(feedback: FeedFeedback, postId: string): boolean {
  return feedback.hiddenPostIds.includes(postId);
}

/**
 * Popularity with recency decay: likes + double-weighted comments,
 * halving roughly every three days so a fresh post can still win.
 */
export function popularityScore(
  post: Pick<FeedPost, 'likeCount' | 'commentCount' | 'createdAt'>,
  now: number = Date.now(),
): number {
  const ageHours = Math.max(0, (now - new Date(post.createdAt).getTime()) / 3600_000);
  const engagement = post.likeCount + post.commentCount * 2;
  return engagement * Math.exp(-ageHours / 72);
}

export type FeedSortContext = {
  interests: string[];
  /** Own-activity topic weights (searchQuality.activityTopicWeights). */
  activityWeights?: Map<string, number>;
  feedback?: FeedFeedback;
  now?: number;
};

/**
 * Interest-sort score: declared interests first, then own activity,
 * then a capped popularity nudge. Not-interested feedback subtracts
 * per topic/author so similar posts sink instead of disappearing.
 */
export function interestScore(post: FeedPost, context: FeedSortContext): number {
  const interests = new Set(context.interests);
  let score = 0;
  for (const topic of post.topics) {
    if (interests.has(topic)) score += 10;
    score += Math.min(6, context.activityWeights?.get(topic) ?? 0);
    score -= (context.feedback?.mutedTopics[topic] ?? 0) * 8;
  }
  if (post.authorId) {
    score -= (context.feedback?.mutedAuthors[post.authorId] ?? 0) * 8;
  }
  score += Math.min(5, popularityScore(post, context.now));
  return score;
}

function byNewest(a: FeedPost, b: FeedPost): number {
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}

/**
 * Order a feed list. My own pinned posts lead every sort (that is
 * what pinning is for); other members' pins only carry the badge.
 * Ties always fall back to newest so the order is stable.
 */
export function sortFeedPosts(
  posts: FeedPost[], sort: FeedSort, context: FeedSortContext,
): FeedPost[] {
  const pinnedFirst = (a: FeedPost, b: FeedPost) =>
    Number(b.mine && b.pinned) - Number(a.mine && a.pinned);
  return [...posts].sort((a, b) => {
    const pin = pinnedFirst(a, b);
    if (pin !== 0) return pin;
    if (sort === 'popular') {
      const diff = popularityScore(b, context.now) - popularityScore(a, context.now);
      if (diff !== 0) return diff;
    } else if (sort === 'interests') {
      const diff = interestScore(b, context) - interestScore(a, context);
      if (diff !== 0) return diff;
    }
    return byNewest(a, b);
  });
}

/** Pinned first (newest pin first), then newest — profile order. */
export function sortProfilePosts<T extends { createdAt: string; pinnedAt?: string | null }>(
  posts: T[],
): T[] {
  return [...posts].sort((a, b) => {
    const pinA = a.pinnedAt ? new Date(a.pinnedAt).getTime() : 0;
    const pinB = b.pinnedAt ? new Date(b.pinnedAt).getTime() : 0;
    if (pinA !== pinB) return pinB - pinA;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function canPinMore(pinnedCount: number): boolean {
  return pinnedCount < MAX_PINNED_POSTS;
}

/** Media viewer: step with wrap-around; empty galleries stay at 0. */
export function viewerStep(current: number, total: number, delta: number): number {
  if (total <= 0) return 0;
  return ((current + delta) % total + total) % total;
}

/** Horizontal swipe past the threshold steps; small drags do nothing. */
export function swipeDelta(startX: number, endX: number, threshold = 48): number {
  const dx = endX - startX;
  if (Math.abs(dx) < threshold) return 0;
  return dx < 0 ? 1 : -1;
}
