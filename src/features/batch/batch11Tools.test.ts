import { describe, expect, it } from 'vitest';
import {
  BATCH11_ADMIN_UNAVAILABLE, buildSearchSuggestions, diffNewFeedPosts,
  profileActions, summarizeBatch11AdminMetrics,
} from './batch11Tools';

const ref = (id: string, extra: Partial<{ mine: boolean; sample: boolean }> = {}) => ({
  id, mine: false, sample: false, ...extra,
});

describe('diffNewFeedPosts', () => {
  it('counts only unseen posts from other members', () => {
    const current = [ref('a'), ref('b')];
    const fetched = [ref('c'), ref('a'), ref('d', { mine: true }),
      ref('e', { sample: true }), ref('c')];
    expect(diffNewFeedPosts(current, fetched)).toEqual({
      ids: ['c'], count: 1,
    });
  });

  it('is empty when nothing changed', () => {
    expect(diffNewFeedPosts([ref('a')], [ref('a')]).count).toBe(0);
    expect(diffNewFeedPosts([], []).count).toBe(0);
  });
});

describe('buildSearchSuggestions', () => {
  const pools = {
    recent: ['러닝 크루', '카페'],
    topics: [
      { value: 'Running', label: '러닝' },
      { value: 'Cafes', label: '카페·맛집' },
      { value: 'Books', label: '책' },
    ],
    categories: [
      { value: 'sports', label: '운동·건강' },
      { value: 'food', label: '음식·맛집' },
    ],
  };

  it('ranks prefix before substring, recent first', () => {
    const result = buildSearchSuggestions('러닝', pools);
    expect(result[0]).toEqual({ kind: 'recent', value: '러닝 크루', label: '러닝 크루' });
    // The topic whose label equals the query is dropped.
    expect(result.some((s) => s.value === 'Running')).toBe(false);
  });

  it('matches topics and categories by label', () => {
    const result = buildSearchSuggestions('맛집', pools);
    expect(result.map((s) => s.kind)).toEqual(['topic', 'category']);
  });

  it('matches English values case-insensitively and strips #', () => {
    expect(buildSearchSuggestions('#run', pools)).toEqual([
      { kind: 'topic', value: 'Running', label: '러닝' },
    ]);
  });

  it('returns nothing for an empty query', () => {
    expect(buildSearchSuggestions('  ', pools)).toEqual([]);
  });
});

describe('profileActions', () => {
  it('never offers report/block/message on my own profile', () => {
    expect(profileActions({
      isMe: true, shareableUsername: true, hasMessageHandler: true,
    })).toEqual({
      canShare: true, canReport: false, canBlock: false, canMessage: false,
    });
  });

  it('offers share only with a usable username', () => {
    expect(profileActions({
      isMe: false, shareableUsername: false, hasMessageHandler: false,
    })).toEqual({
      canShare: false, canReport: true, canBlock: true, canMessage: false,
    });
  });
});

describe('summarizeBatch11AdminMetrics', () => {
  const now = new Date('2026-12-15T12:00:00Z');

  it('derives feed, autocomplete, and profile-report counts', () => {
    const metrics = summarizeBatch11AdminMetrics({
      now,
      posts24h: [
        { userId: 'u1', createdAt: '2026-12-15T11:30:00Z' },
        { userId: 'u1', createdAt: '2026-12-15T09:00:00Z' },
        { userId: 'u2', createdAt: '2026-12-14T13:00:00Z' },
      ],
      topics7d: ['Running', 'Running', 'Cafes'],
      categories: [
        { id: 'sports', topics: ['Running', 'Hiking'] },
        { id: 'food', topics: ['Cafes', 'Cooking'] },
        { id: 'pets', topics: ['Pets'] },
      ],
      profileReports: [
        { status: 'open', createdAt: '2026-12-15T10:00:00Z' },
        { status: 'resolved', createdAt: '2026-11-20T10:00:00Z' },
        { status: 'reviewing', createdAt: '2026-10-01T10:00:00Z' },
      ],
    });
    expect(metrics).toEqual({
      feedPosts1h: 1,
      feedAuthors24h: 2,
      autocompleteTopics7d: 2,
      autocompleteCategories7d: 2,
      profileReportsOpen: 2,
      profileReports30d: 2,
    });
  });

  it('keeps unreadable inputs null instead of a fake 0', () => {
    expect(summarizeBatch11AdminMetrics({
      now, posts24h: null, topics7d: null, categories: [],
      profileReports: null,
    })).toEqual(BATCH11_ADMIN_UNAVAILABLE);
  });
});
