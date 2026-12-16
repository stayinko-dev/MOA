import { describe, expect, it } from 'vitest';
import {
  addRecentSearchEntry, clearUnpinnedSearches, isShortFinished,
  orderOverviewSections, overviewSectionOrder, parseOverviewSort,
  parseRecentSearchEntries, parseShortsHistory, recordShortWatch,
  removeRecentSearchEntry, serializeRecentSearchEntries,
  serializeShortsHistory, shortProgressPercent, shortsResumeTarget,
  summarizeBatch45AdminMetrics, togglePinnedSearch,
  visibleShortsHistory, BATCH45_ADMIN_UNAVAILABLE,
  MAX_PINNED_SEARCHES,
} from './batch45Tools';

describe('shorts watch history', () => {
  it('records newest first, dedupes, and never records samples', () => {
    let history = recordShortWatch([], { id: 'a', watchedAt: 100 });
    history = recordShortWatch(history, { id: 'b', watchedAt: 200 });
    history = recordShortWatch(history, {
      id: 'a', watchedAt: 300, positionSec: 12, durationSec: 40,
    });
    expect(history.map((entry) => entry.id)).toEqual(['a', 'b']);
    expect(history[0].positionSec).toBe(12);
    expect(recordShortWatch(history, { id: 'sample-short-1', watchedAt: 400 }))
      .toEqual(history);
  });

  it('keeps a known position when a later event carries none', () => {
    const first = recordShortWatch([], {
      id: 'a', watchedAt: 100, positionSec: 20, durationSec: 50,
    });
    const again = recordShortWatch(first, { id: 'a', watchedAt: 200 });
    expect(again[0].positionSec).toBe(20);
    expect(again[0].durationSec).toBe(50);
  });

  it('parses stored history, dropping junk, samples, and dupes', () => {
    const raw = JSON.stringify([
      { id: 'a', watchedAt: 5, positionSec: 3, durationSec: 10 },
      { id: 'a', watchedAt: 9 },
      { id: 'sample-x', watchedAt: 9 },
      { id: '', watchedAt: 9 },
      'junk',
      { id: 'b', watchedAt: 'no', positionSec: -1 },
    ]);
    const parsed = parseShortsHistory(raw);
    expect(parsed.map((entry) => entry.id)).toEqual(['a', 'b']);
    expect(parsed[1].watchedAt).toBe(0);
    expect(parseShortsHistory('not json')).toEqual([]);
    expect(parseShortsHistory(null)).toEqual([]);
    expect(parseShortsHistory(serializeShortsHistory(parsed)))
      .toEqual(parsed);
  });

  it('resumes the most recent unfinished short still in the feed', () => {
    const history = [
      { id: 'gone', watchedAt: 300, positionSec: 5, durationSec: 60 },
      { id: 'done', watchedAt: 200, positionSec: 59, durationSec: 60 },
      { id: 'mid', watchedAt: 100, positionSec: 30, durationSec: 60 },
    ];
    expect(shortsResumeTarget(history, ['done', 'mid'])?.id).toBe('mid');
    expect(shortsResumeTarget(history, [])).toBeNull();
    expect(isShortFinished(history[1])).toBe(true);
    expect(shortProgressPercent(history[2])).toBe(50);
    expect(shortProgressPercent(
      { id: 'x', watchedAt: 1, positionSec: 5, durationSec: 0 },
    )).toBeNull();
    expect(visibleShortsHistory(history, ['mid']).map((e) => e.id))
      .toEqual(['mid']);
  });
});

describe('recent search entries', () => {
  it('migrates the old string array keeping order', () => {
    const entries = parseRecentSearchEntries(
      JSON.stringify(['러닝', '사진', '러닝', '']),
    );
    expect(entries.map((entry) => entry.term)).toEqual(['러닝', '사진']);
    expect(entries.every((entry) => !entry.pinned)).toBe(true);
    expect(parseRecentSearchEntries('junk')).toEqual([]);
  });

  it('adds, dedupes case-insensitively, and keeps the pin', () => {
    let entries = parseRecentSearchEntries(JSON.stringify([
      { term: 'Run', at: 10, pinned: true },
      { term: '사진', at: 20, pinned: false },
    ]));
    entries = addRecentSearchEntry(entries, 'run', 30);
    expect(entries).toHaveLength(2);
    expect(entries[0].term).toBe('run');
    expect(entries[0].pinned).toBe(true);
    expect(addRecentSearchEntry(entries, '  ', 40)).toEqual(entries);
    expect(parseRecentSearchEntries(
      serializeRecentSearchEntries(entries),
    )).toEqual(entries);
  });

  it('pins first, refuses pins past the cap, clears only unpinned', () => {
    let entries = Array.from({ length: 7 }, (_, i) => ({
      term: `t${i}`, at: i + 1, pinned: false,
    }));
    for (let i = 0; i < MAX_PINNED_SEARCHES; i += 1) {
      const result = togglePinnedSearch(entries, `t${i}`);
      expect(result.changed).toBe(true);
      entries = result.entries;
    }
    const refused = togglePinnedSearch(entries, 't6');
    expect(refused.changed).toBe(false);
    expect(entries.slice(0, MAX_PINNED_SEARCHES)
      .every((entry) => entry.pinned)).toBe(true);
    expect(clearUnpinnedSearches(entries)).toHaveLength(MAX_PINNED_SEARCHES);
    expect(removeRecentSearchEntry(entries, 'T0')
      .some((entry) => entry.term === 't0')).toBe(false);
  });
});

describe('overview order', () => {
  it('orders every section exactly once per mode', () => {
    for (const mode of ['recommended', 'mine', 'popular', 'fresh'] as const) {
      const order = orderOverviewSections(mode);
      expect(new Set(order).size).toBe(5);
      const flex = overviewSectionOrder(mode);
      expect(Object.values(flex).sort()).toEqual([1, 2, 3, 4, 5]);
      expect(flex[order[0]]).toBe(1);
    }
    expect(orderOverviewSections('mine')[0]).toBe('myGroups');
    expect(orderOverviewSections('popular')[0]).toBe('popular');
    expect(orderOverviewSections('fresh')[0]).toBe('newGroups');
  });

  it('falls back to recommended for unknown stored values', () => {
    expect(parseOverviewSort('mine')).toBe('mine');
    expect(parseOverviewSort('bogus')).toBe('recommended');
    expect(parseOverviewSort(null)).toBe('recommended');
  });
});

describe('batch45 admin metrics', () => {
  const now = new Date('2026-12-16T12:00:00Z');
  const daysAgo = (days: number) => new Date(
    now.getTime() - days * 86_400_000,
  ).toISOString();

  it('counts supply only, deduping video posts and topics', () => {
    const metrics = summarizeBatch45AdminMetrics({
      videoPosts: [
        {
          id: 'v1', authorId: 'u1', createdAt: daysAgo(1),
          likeCount: 3, commentCount: 2,
        },
        {
          id: 'v1', authorId: 'u1', createdAt: daysAgo(1),
          likeCount: 3, commentCount: 2,
        },
        {
          id: 'v2', authorId: 'u2', createdAt: daysAgo(10),
          likeCount: 9, commentCount: 9,
        },
      ],
      topicRows: [
        {
          topic: 'Running', postId: 'p1', authorId: 'u1',
          createdAt: daysAgo(2),
        },
        {
          topic: 'running', postId: 'p2', authorId: 'u2',
          createdAt: daysAgo(3),
        },
        {
          topic: 'Cooking', postId: 'p2', authorId: 'u2',
          createdAt: daysAgo(40),
        },
      ],
      groups: [{ createdAt: daysAgo(5) }, { createdAt: daysAgo(60) }],
      meetups: [
        { startsAt: daysAgo(-2) }, { startsAt: daysAgo(2) },
      ],
      posts: [{ createdAt: daysAgo(1) }, { createdAt: daysAgo(9) }],
      now,
    });
    expect(metrics).toEqual({
      shortsNew7d: 1,
      shortsAuthors7d: 1,
      shortsEngagement7d: 5,
      searchTopics30d: 1,
      searchTopicPosts30d: 2,
      searchTopicAuthors30d: 2,
      overviewGroups30d: 1,
      overviewMeetupsUpcoming: 1,
      overviewPosts7d: 1,
    });
  });

  it('keeps unreadable inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch45AdminMetrics({
      videoPosts: null, topicRows: null, groups: null,
      meetups: null, posts: null, now,
    });
    expect(metrics).toEqual(BATCH45_ADMIN_UNAVAILABLE);
  });
});
