import { describe, expect, it } from 'vitest';
import {
  addCustomCollection, assignToCollection, buildSavedCollections,
  filterActivity, filterRecent, mergeActivity, parseRecent,
  parseSavedCollections, recordRecent, removeRecent,
  summarizeBatch2AdminMetrics,
  type ActivityItem, type RecentItem,
} from './batch2Tools';

const recent = (kind: RecentItem['kind'], id: string): RecentItem => ({
  kind, id, title: `Title ${id}`, detail: '', viewedAt: '2026-12-15T00:00:00Z',
});

describe('recently viewed', () => {
  it('puts the newest first, dedupes the same target, and caps', () => {
    let list: RecentItem[] = [];
    list = recordRecent(list, recent('post', 'p1'));
    list = recordRecent(list, recent('meetup', 'm1'));
    list = recordRecent(list, { ...recent('post', 'p1'), title: 'Again' });
    expect(list.map((item) => item.id)).toEqual(['p1', 'm1']);
    expect(list[0].title).toBe('Again');
    const capped = recordRecent(list, recent('group', 'g1'), 2);
    expect(capped.map((item) => item.id)).toEqual(['g1', 'p1']);
  });

  it('ignores blank items and filters/removes by kind', () => {
    const list = [recent('post', 'p1'), recent('group', 'g1')];
    expect(recordRecent(list, { ...recent('post', 'p2'), title: ' ' })).toBe(list);
    expect(filterRecent(list, 'group').map((i) => i.id)).toEqual(['g1']);
    expect(removeRecent(list, 'post', 'p1').map((i) => i.id)).toEqual(['g1']);
  });

  it('parses the device copy defensively', () => {
    expect(parseRecent(null)).toEqual([]);
    expect(parseRecent('not json')).toEqual([]);
    const parsed = parseRecent(JSON.stringify([
      recent('post', 'p1'),
      { kind: 'challenge', id: 'c1', title: 'Nope' },
      { kind: 'group', id: '', title: 'No id' },
      'junk',
    ]));
    expect(parsed.map((item) => item.id)).toEqual(['p1']);
  });
});

describe('saved collections', () => {
  const posts = [
    { id: 'p1', topics: ['Books'], imageUrls: ['a.jpg'] },
    { id: 'p2', topics: ['Books', 'Running'], imageUrls: [] },
    { id: 'p3', topics: [], imageUrls: [] },
  ];

  it('builds all/photo/topic/untopiced/custom collections', () => {
    const collections = buildSavedCollections(
      posts,
      [{ id: 'c1', name: 'Weekend' }],
      { p2: 'c1', gone: 'c1' },
    );
    const byId = Object.fromEntries(collections.map((c) => [c.id, c.postIds]));
    expect(byId.all).toEqual(['p1', 'p2', 'p3']);
    expect(byId.photo).toEqual(['p1']);
    expect(byId['topic:Books']).toEqual(['p1', 'p2']);
    expect(byId['topic:Running']).toEqual(['p2']);
    expect(byId.untopiced).toEqual(['p3']);
    // Assignments to unsaved posts never resurrect them.
    expect(byId['custom:c1']).toEqual(['p2']);
  });

  it('omits empty built-ins but keeps empty custom collections', () => {
    const collections = buildSavedCollections(
      [{ id: 'p1', topics: [], imageUrls: [] }],
      [{ id: 'c1', name: 'Later' }],
      {},
    );
    expect(collections.map((c) => c.id)).toEqual(['all', 'custom:c1']);
  });

  it('adds collections without duplicates and assigns posts', () => {
    const custom = addCustomCollection([], ' Weekend ', 'c1');
    expect(custom).toEqual([{ id: 'c1', name: 'Weekend' }]);
    expect(addCustomCollection(custom, 'weekend', 'c2')).toBe(custom);
    expect(addCustomCollection(custom, '  ', 'c2')).toBe(custom);
    const assigned = assignToCollection({}, 'p1', 'c1');
    expect(assigned).toEqual({ p1: 'c1' });
    expect(assignToCollection(assigned, 'p1', null)).toEqual({});
  });

  it('parses the device copy and drops unknown assignments', () => {
    const parsed = parseSavedCollections(JSON.stringify({
      custom: [{ id: 'c1', name: 'Weekend' }, { id: 3, name: 'Bad' }],
      assignments: { p1: 'c1', p2: 'nope' },
    }));
    expect(parsed.custom).toEqual([{ id: 'c1', name: 'Weekend' }]);
    expect(parsed.assignments).toEqual({ p1: 'c1' });
    expect(parseSavedCollections('{bad')).toEqual({ custom: [], assignments: {} });
  });
});

describe('following activity', () => {
  const item = (
    kind: ActivityItem['kind'], id: string, at: string, actorId = 'u1',
  ): ActivityItem => ({
    kind, id, actorId, actorName: 'Mina', actorUsername: 'mina',
    title: `Title ${id}`, at,
  });

  it('merges newest first, dedupes, and drops invalid rows', () => {
    const merged = mergeActivity([
      item('post', 'p1', '2026-12-14T00:00:00Z'),
      item('meetup', 'm1', '2026-12-15T00:00:00Z'),
      item('post', 'p1', '2026-12-14T00:00:00Z'),
      item('group', 'g1', 'not-a-date'),
      { ...item('challenge', 'c1', '2026-12-15T01:00:00Z'), title: ' ' },
    ]);
    expect(merged.map((entry) => entry.id)).toEqual(['m1', 'p1']);
    expect(filterActivity(merged, 'post').map((e) => e.id)).toEqual(['p1']);
  });
});

describe('batch2 admin metrics', () => {
  const now = new Date('2026-12-15T12:00:00Z');

  it('aggregates saved and followed activity counts only', () => {
    const metrics = summarizeBatch2AdminMetrics({
      saved: [
        { createdAt: '2026-12-15T00:00:00Z', userId: 'u1', hasPhoto: true },
        { createdAt: '2026-12-01T00:00:00Z', userId: 'u1', hasPhoto: false },
        { createdAt: '2026-12-14T00:00:00Z', userId: 'u2', hasPhoto: false },
      ],
      follows: [
        { followedId: 'a1', status: 'active' },
        { followedId: 'a2', status: 'pending' },
      ],
      posts: [
        { createdAt: '2026-12-15T00:00:00Z', authorId: 'a1' },
        { createdAt: '2026-12-15T00:00:00Z', authorId: 'a2' },
        { createdAt: '2026-12-01T00:00:00Z', authorId: 'a1' },
      ],
      now,
    });
    expect(metrics).toEqual({
      saved7d: 2,
      distinctSavers: 2,
      savedWithPhoto: 1,
      activeFollows: 1,
      followedPosts7d: 1,
      followedAuthors7d: 1,
    });
  });

  it('keeps unreadable inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch2AdminMetrics({
      saved: null, follows: null, posts: null, now,
    });
    expect(Object.values(metrics).every((value) => value === null)).toBe(true);
  });
});
