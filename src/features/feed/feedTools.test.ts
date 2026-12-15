import { describe, expect, it } from 'vitest';
import type { FeedPost } from './feedApi';
import {
  EMPTY_FEEDBACK, applyNotInterested, canPinMore, hidePost,
  mergeFeedFeedback, parseFeedFeedback, parseFeedSort, popularityScore,
  sortFeedPosts, sortProfilePosts, swipeDelta, unhidePost, viewerStep,
} from './feedTools';

const NOW = new Date('2026-12-15T12:00:00Z').getTime();

function post(partial: Partial<FeedPost>): FeedPost {
  return {
    id: 'p1', authorId: 'a1', mine: false, displayName: 'Mina',
    username: 'mina', body: 'hello', createdAt: new Date(NOW).toISOString(),
    likeCount: 0, likedByMe: false, commentCount: 0, topics: [],
    imageUrls: [], sample: false, visibility: 'public',
    savedByMe: false, edited: false, pinned: false, locationTag: null, scheduledAt: null,
    ...partial,
  };
}

describe('parseFeedSort', () => {
  it('keeps known sorts and falls back to latest', () => {
    expect(parseFeedSort('popular')).toBe('popular');
    expect(parseFeedSort('interests')).toBe('interests');
    expect(parseFeedSort('bogus')).toBe('latest');
    expect(parseFeedSort(null)).toBe('latest');
  });
});

describe('feed feedback', () => {
  it('parses stored feedback and rejects malformed shapes', () => {
    const parsed = parseFeedFeedback(JSON.stringify({
      hiddenPostIds: ['a', 'a', 3], mutedTopics: { Books: 2, Bad: 'x' },
      mutedAuthors: { u1: 99 },
    }));
    expect(parsed.hiddenPostIds).toEqual(['a']);
    expect(parsed.mutedTopics).toEqual({ Books: 2 });
    expect(parsed.mutedAuthors).toEqual({ u1: 10 });
    expect(parseFeedFeedback('not json')).toEqual(EMPTY_FEEDBACK);
    expect(parseFeedFeedback(null)).toEqual(EMPTY_FEEDBACK);
  });

  it('hide and undo round-trip without duplicates', () => {
    const hidden = hidePost(hidePost(EMPTY_FEEDBACK, 'p1'), 'p1');
    expect(hidden.hiddenPostIds).toEqual(['p1']);
    expect(unhidePost(hidden, 'p1').hiddenPostIds).toEqual([]);
  });

  it('not-interested hides the post and down-weights topic and author', () => {
    const next = applyNotInterested(EMPTY_FEEDBACK,
      post({ id: 'p9', authorId: 'a9', topics: ['Books', 'Cafes'] }));
    expect(next.hiddenPostIds).toEqual(['p9']);
    expect(next.mutedTopics).toEqual({ Books: 1, Cafes: 1 });
    expect(next.mutedAuthors).toEqual({ a9: 1 });
  });

  it('merging device and server copies never double-counts', () => {
    const device = applyNotInterested(EMPTY_FEEDBACK,
      post({ id: 'p9', authorId: 'a9', topics: ['Books'] }));
    const merged = mergeFeedFeedback(device, device);
    expect(merged.hiddenPostIds).toEqual(['p9']);
    expect(merged.mutedTopics).toEqual({ Books: 1 });
    expect(merged.mutedAuthors).toEqual({ a9: 1 });
  });
});

describe('sortFeedPosts', () => {
  const old = post({
    id: 'old', likeCount: 50, commentCount: 10,
    createdAt: new Date(NOW - 10 * 24 * 3600_000).toISOString(),
  });
  const fresh = post({
    id: 'fresh', likeCount: 5, commentCount: 1,
    createdAt: new Date(NOW - 3600_000).toISOString(),
  });
  const bookPost = post({ id: 'books', topics: ['Books'] });
  const runPost = post({ id: 'run', topics: ['Running'], likeCount: 3 });

  it('latest is newest first', () => {
    const sorted = sortFeedPosts([old, fresh], 'latest',
      { interests: [], now: NOW });
    expect(sorted.map((p) => p.id)).toEqual(['fresh', 'old']);
  });

  it('popular weighs engagement with recency decay', () => {
    expect(popularityScore(fresh, NOW)).toBeGreaterThan(0);
    const sorted = sortFeedPosts([fresh, old], 'popular',
      { interests: [], now: NOW });
    // 10-day-old 70-engagement decays below the fresh post's score.
    expect(sorted[0].id).toBe('fresh');
    const hot = post({ id: 'hot', likeCount: 100, commentCount: 20 });
    expect(sortFeedPosts([fresh, hot], 'popular',
      { interests: [], now: NOW })[0].id).toBe('hot');
  });

  it('interests puts declared interests first, feedback sinks similar', () => {
    const sorted = sortFeedPosts([runPost, bookPost], 'interests',
      { interests: ['Books'], now: NOW });
    expect(sorted.map((p) => p.id)).toEqual(['books', 'run']);

    const feedback = applyNotInterested(EMPTY_FEEDBACK,
      post({ id: 'other', authorId: 'a2', topics: ['Books'] }));
    const sunk = sortFeedPosts([bookPost, runPost], 'interests',
      { interests: ['Books'], feedback, now: NOW });
    expect(sunk[0].id).toBe('run');
  });

  it('my pinned post leads every sort, others pins do not', () => {
    const minePinned = post({
      id: 'mine', mine: true, pinned: true,
      createdAt: new Date(NOW - 30 * 24 * 3600_000).toISOString(),
    });
    const theirsPinned = post({ id: 'theirs', pinned: true, likeCount: 99 });
    for (const sort of ['latest', 'popular', 'interests'] as const) {
      const sorted = sortFeedPosts([theirsPinned, fresh, minePinned], sort,
        { interests: [], now: NOW });
      expect(sorted[0].id).toBe('mine');
    }
  });
});

describe('pinning and profile order', () => {
  it('caps pins at three', () => {
    expect(canPinMore(2)).toBe(true);
    expect(canPinMore(3)).toBe(false);
  });

  it('profile posts show pinned first, newest pin first', () => {
    const rows = [
      { id: 'a', createdAt: '2026-12-10T00:00:00Z', pinnedAt: null },
      { id: 'b', createdAt: '2026-12-01T00:00:00Z', pinnedAt: '2026-12-14T00:00:00Z' },
      { id: 'c', createdAt: '2026-12-12T00:00:00Z', pinnedAt: '2026-12-15T00:00:00Z' },
    ];
    expect(sortProfilePosts(rows).map((r) => r.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('media viewer navigation', () => {
  it('steps with wrap-around', () => {
    expect(viewerStep(0, 3, 1)).toBe(1);
    expect(viewerStep(2, 3, 1)).toBe(0);
    expect(viewerStep(0, 3, -1)).toBe(2);
    expect(viewerStep(0, 0, 1)).toBe(0);
  });

  it('swipe needs a real drag', () => {
    expect(swipeDelta(200, 100)).toBe(1);
    expect(swipeDelta(100, 200)).toBe(-1);
    expect(swipeDelta(100, 120)).toBe(0);
  });
});
