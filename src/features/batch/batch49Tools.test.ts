import { describe, expect, it } from 'vitest';
import {
  applyTopicGrouping, buildCollectionCleanup, buildFollowingSummary,
  buildRegionWeek, pruneAssignments, removeEmptyCollections,
  summarizeBatch49AdminMetrics,
  type RegionWeekMeetup,
} from './batch49Tools';

// 2026-12-16 is a Wednesday (local).
const NOW = new Date(2026, 11, 16, 10, 0, 0);
const at = (days: number, hour = 18) => {
  const date = new Date(2026, 11, 16 + days, hour, 0, 0);
  return date.toISOString();
};

function meetup(partial: Partial<RegionWeekMeetup>): RegionWeekMeetup {
  return {
    id: 'm1', title: 'Meetup', startsAt: at(1), region: '서울',
    topic: 'Books', priceKrw: 0, goingCount: 3, capacity: 10,
    ...partial,
  };
}

describe('buildRegionWeek', () => {
  it('counts today, weekend, free, full, and seats per region', () => {
    const week = buildRegionWeek({
      meetups: [
        meetup({ id: 'a', startsAt: at(0), goingCount: 10 }),
        meetup({ id: 'b', startsAt: at(3), priceKrw: 5000, goingCount: 4 }),
        meetup({
          id: 'c', startsAt: at(2), region: '부산', capacity: null,
          rsvpedByMe: true,
        }),
        meetup({ id: 'd', startsAt: at(9) }),
        meetup({ id: 'e', startsAt: at(1), sample: true }),
        meetup({ id: 'f', startsAt: at(1), seed: true }),
        meetup({ id: 'g', startsAt: at(1), region: null }),
        meetup({ id: 'h', startsAt: at(-1), past: true }),
      ],
      favoriteRegions: ['부산'],
      myRegion: null,
      now: NOW,
    });
    expect(week.total).toBe(3);
    expect(week.regions).toBe(2);
    expect(week.todayTotal).toBe(1);
    // at(3) is Saturday, at(2) is Friday.
    expect(week.weekendTotal).toBe(1);
    expect(week.busiestRegion).toBe('서울');
    // Favorite region pinned first despite fewer meetups.
    expect(week.rows[0].region).toBe('부산');
    expect(week.rows[0].myGoingCount).toBe(1);
    expect(week.rows[0].seatsLeft).toBeNull();
    const seoul = week.rows[1];
    expect(seoul.count).toBe(2);
    expect(seoul.freeCount).toBe(1);
    expect(seoul.fullCount).toBe(1);
    expect(seoul.seatsLeft).toBe(6);
    expect(seoul.goingTotal).toBe(14);
    expect(seoul.topTopic).toEqual({ topic: 'Books', count: 2 });
    expect(seoul.nextMeetup?.id).toBe('a');
  });

  it('pins my region first and handles an empty week', () => {
    const week = buildRegionWeek({
      meetups: [
        meetup({ id: 'a', region: '서울' }),
        meetup({ id: 'b', region: '서울', startsAt: at(2) }),
        meetup({ id: 'c', region: '대전' }),
      ],
      favoriteRegions: [],
      myRegion: '대전',
      now: NOW,
    });
    expect(week.rows[0].region).toBe('대전');
    expect(week.rows[0].mine).toBe(true);
    const empty = buildRegionWeek({
      meetups: [], favoriteRegions: [], myRegion: null, now: NOW,
    });
    expect(empty.total).toBe(0);
    expect(empty.busiestRegion).toBeNull();
  });
});

describe('buildFollowingSummary', () => {
  const post = (partial: Record<string, unknown>) => ({
    id: 'p1', authorId: 'u1', displayName: '하나',
    createdAt: at(-1), likeCount: 2, commentCount: 1,
    topics: ['Books'], imageUrls: [], ...partial,
  });

  it('sums the week against the week before', () => {
    const summary = buildFollowingSummary({
      posts: [
        post({ id: 'a' }),
        post({
          id: 'b', createdAt: at(-2), imageUrls: ['x'],
          topics: ['Books', 'Running'],
        }),
        post({
          id: 'c', authorId: 'u2', displayName: '둘',
          createdAt: at(-2), likeCount: 5, commentCount: 0,
          topics: ['Running'],
        }),
        post({ id: 'd', createdAt: at(-10) }),
        post({ id: 'e', createdAt: at(-1), sample: true }),
        post({ id: 'f', createdAt: at(-1), mine: true }),
        post({ id: 'g', createdAt: at(1) }),
        post({ id: 'h', createdAt: at(-1), scheduledAt: at(1) }),
      ] as never,
      now: NOW,
    });
    expect(summary.postCount).toBe(3);
    expect(summary.authorCount).toBe(2);
    expect(summary.reactions).toBe(11);
    expect(summary.photoPosts).toBe(1);
    expect(summary.activeDays).toBe(2);
    expect(summary.previousPostCount).toBe(1);
    expect(summary.trend).toBe(2);
    expect(summary.topAuthors[0]).toMatchObject({
      authorId: 'u1', postCount: 2,
    });
    expect(summary.topTopics).toEqual([
      { topic: 'Books', count: 2 },
      { topic: 'Running', count: 2 },
    ]);
    expect(summary.quiet).toBe(false);
  });

  it('reports a quiet week honestly', () => {
    const summary = buildFollowingSummary({ posts: null, now: NOW });
    expect(summary.quiet).toBe(true);
    expect(summary.postCount).toBe(0);
    expect(summary.topAuthors).toEqual([]);
  });
});

describe('collection cleanup', () => {
  const posts = [
    { id: 'p1', topics: ['Books'], imageUrls: [], createdAt: at(-100) },
    { id: 'p2', topics: ['Books'], imageUrls: ['x'], createdAt: at(-5) },
    { id: 'p3', topics: [], imageUrls: [], createdAt: at(-5) },
    { id: 'p4', topics: ['Running'], imageUrls: [], createdAt: at(-5) },
  ];
  const custom = [
    { id: 'c1', name: '읽을거리' },
    { id: 'c2', name: '빈 컬렉션' },
  ];
  const assignments = { p4: 'c1', gone: 'c1', p3: 'missing' };

  it('finds unassigned, empty, stale, and topic groups', () => {
    const cleanup = buildCollectionCleanup({
      posts, custom, assignments, now: NOW,
    });
    expect(cleanup.savedCount).toBe(4);
    expect(cleanup.unassignedCount).toBe(3);
    expect(cleanup.emptyCollections.map((entry) => entry.id)).toEqual(['c2']);
    expect(cleanup.staleAssignmentCount).toBe(2);
    expect(cleanup.oldCount).toBe(1);
    expect(cleanup.untopicedCount).toBe(1);
    expect(cleanup.photoCount).toBe(1);
    expect(cleanup.topicGroups).toEqual([
      { topic: 'Books', postIds: ['p1', 'p2'] },
    ]);
    expect(cleanup.tidy).toBe(false);
  });

  it('files topic groups, reusing a same-name collection', () => {
    const created = applyTopicGrouping({
      custom,
      assignments,
      groups: [{ topic: 'Books', postIds: ['p1', 'p2', 'p4'] }],
      nameFor: () => '책',
      makeId: () => 'c9',
    });
    expect(created.createdCount).toBe(1);
    expect(created.filedCount).toBe(2);
    expect(created.assignments.p1).toBe('c9');
    expect(created.assignments.p4).toBe('c1');

    const reused = applyTopicGrouping({
      custom,
      assignments: {},
      groups: [{ topic: 'Books', postIds: ['p1'] }],
      nameFor: () => '읽을거리',
      makeId: () => 'c9',
    });
    expect(reused.createdCount).toBe(0);
    expect(reused.assignments.p1).toBe('c1');
  });

  it('removes empty collections and prunes stale assignments', () => {
    const removed = removeEmptyCollections({ posts, custom, assignments });
    expect(removed.custom.map((entry) => entry.id)).toEqual(['c1']);
    expect(pruneAssignments({ posts, custom, assignments }))
      .toEqual({ p4: 'c1' });
    const tidy = buildCollectionCleanup({
      posts, custom: [{ id: 'c1', name: '전부' }],
      assignments: { p1: 'c1', p2: 'c1', p3: 'c1', p4: 'c1' },
      now: NOW,
    });
    expect(tidy.tidy).toBe(true);
  });
});

describe('summarizeBatch49AdminMetrics', () => {
  it('aggregates counts only and keeps nulls null', () => {
    const metrics = summarizeBatch49AdminMetrics({
      events: [
        { startsAt: at(0), region: '서울' },
        { startsAt: at(2), region: '서울' },
        { startsAt: at(2), region: '부산' },
        { startsAt: at(20), region: '서울' },
        { startsAt: at(1), region: '서울', seed: true },
        { startsAt: at(1), region: null },
      ],
      posts: [
        { authorId: 'u1', createdAt: at(-1), hasPhoto: true },
        { authorId: 'u1', createdAt: at(-2), hasPhoto: false },
        { authorId: 'u2', createdAt: at(-1), hasPhoto: false },
        { authorId: 'u3', createdAt: at(-1), hasPhoto: false },
        { authorId: 'u1', createdAt: at(-20), hasPhoto: false },
      ],
      follows: [
        { followedId: 'u1', status: 'active' },
        { followedId: 'u2', status: 'pending' },
      ],
      saved: [
        { userId: 'a', createdAt: at(-1), hasPhoto: true },
        { userId: 'a', createdAt: at(-2), hasPhoto: false },
        { userId: 'b', createdAt: at(-40), hasPhoto: false },
      ],
      now: NOW,
    });
    expect(metrics.regionWeekMeetups7d).toBe(3);
    expect(metrics.regionWeekRegions7d).toBe(2);
    expect(metrics.regionWeekTodayMeetups).toBe(1);
    expect(metrics.followingPosts7d).toBe(2);
    expect(metrics.followingAuthors7d).toBe(1);
    expect(metrics.followingPhotoPosts7d).toBe(1);
    expect(metrics.collectionSaved30d).toBe(2);
    expect(metrics.collectionSavedMembers30d).toBe(1);
    expect(metrics.collectionSavedPhoto30d).toBe(1);

    const unavailable = summarizeBatch49AdminMetrics({
      events: null, posts: null, follows: null, saved: null, now: NOW,
    });
    expect(Object.values(unavailable).every((value) => value === null))
      .toBe(true);
    // Posts without follows cannot name followed authors.
    const noFollows = summarizeBatch49AdminMetrics({
      events: [], posts: [], follows: null, saved: [], now: NOW,
    });
    expect(noFollows.followingPosts7d).toBeNull();
    expect(noFollows.regionWeekMeetups7d).toBe(0);
  });
});
