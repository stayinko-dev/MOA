import { describe, expect, it } from 'vitest';
import {
  BATCH75_ADMIN_UNAVAILABLE, summarizeBatch75AdminMetrics,
  summarizeCheckinTextTrend, summarizeMeetupCategoryTrend,
  summarizeMemberFollowSummary, summarizeMyPostMonth,
  summarizeReviewAuthorRank, summarizeTopicAuthorRank,
} from './batch75Tools';

const NOW = new Date('2026-12-16T12:00:00Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86400000).toISOString();
const isoFuture = (daysAhead: number) =>
  new Date(NOW.getTime() + daysAhead * 86400000).toISOString();

describe('summarizeTopicAuthorRank', () => {
  it('ranks topic authors and excludes sample, scheduled and old', () => {
    const summary = summarizeTopicAuthorRank({
      now: NOW,
      posts: [
        { id: 'p1', authorId: 'u1', displayName: 'Ana',
          createdAt: iso(1), likeCount: 3, commentCount: 1,
          topics: ['food'], imageCount: 1 },
        { id: 'p2', authorId: 'u1', displayName: 'Ana',
          createdAt: iso(10), topics: ['food', 'travel'] },
        { id: 'p3', authorId: 'u2', displayName: 'Ben',
          createdAt: iso(2), likeCount: 9, topics: ['food'] },
        { id: 'p4', authorId: 'u3', displayName: 'Sample',
          createdAt: iso(1), topics: ['food'], sample: true },
        { id: 'p5', authorId: 'u4', displayName: 'Later',
          createdAt: iso(1), topics: ['food'],
          scheduledAt: isoFuture(1) },
        { id: 'p6', authorId: 'u5', displayName: 'Old',
          createdAt: iso(40), topics: ['food'] },
        { id: 'p1', authorId: 'u1', displayName: 'Ana',
          createdAt: iso(1), topics: ['food'] },
      ],
    });
    expect(summary.posts30d).toBe(3);
    expect(summary.taggedPosts30d).toBe(3);
    expect(summary.authors30d).toBe(2);
    expect(summary.topics30d).toBe(2);
    expect(summary.rows[0]).toMatchObject({
      topic: 'food', authorId: 'u1', posts: 2, sharePercent: 67,
      recent7d: 1, photoPosts: 1, latestPostId: 'p1',
    });
    expect(summary.quiet).toBe(false);
  });

  it('is quiet without tagged posts', () => {
    const summary = summarizeTopicAuthorRank({
      now: NOW,
      posts: [{ id: 'p1', authorId: 'u1', displayName: 'Ana',
        createdAt: iso(1), topics: [] }],
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('summarizeMeetupCategoryTrend', () => {
  it('compares next and following 28 days, excluding seed', () => {
    const summary = summarizeMeetupCategoryTrend({
      now: NOW,
      meetups: [
        { id: 'm1', communityId: 'g1', topic: 'food',
          title: 'Brunch', startsAt: isoFuture(3), priceKrw: 0,
          goingCount: 4 },
        { id: 'm2', communityId: 'g2', topic: 'food',
          title: 'Dinner', startsAt: isoFuture(10), priceKrw: 5000,
          goingCount: 2 },
        { id: 'm3', communityId: 'g1', topic: 'food',
          title: 'Later brunch', startsAt: isoFuture(40) },
        { id: 'm4', communityId: 'g3', topic: 'hiking',
          title: 'Trail', startsAt: isoFuture(50) },
        { id: 'm5', communityId: 'g4', topic: 'food',
          title: 'Seed', startsAt: isoFuture(2), seed: true },
        { id: 'm6', communityId: 'g5', topic: 'food',
          title: 'Past', startsAt: iso(2) },
        { id: 'm7', communityId: 'g6', topic: 'food',
          title: 'Too far', startsAt: isoFuture(70) },
      ],
    });
    expect(summary.next28d).toBe(2);
    expect(summary.following28d).toBe(2);
    expect(summary.topics).toBe(2);
    expect(summary.rows[0]).toMatchObject({
      topic: 'food', next28d: 2, following28d: 1, direction: 'down',
      going: 6, free: 1, groups: 2, nextMeetupId: 'm1',
    });
    expect(summary.rows[1]).toMatchObject({
      topic: 'hiking', direction: 'new',
    });
  });
});

describe('summarizeReviewAuthorRank', () => {
  it('ranks review authors with positive and text counts', () => {
    const summary = summarizeReviewAuthorRank({
      now: NOW,
      reviews: [
        { id: 'r1', userId: 'u1', displayName: 'Ana', rating: 5,
          body: 'Great', createdAt: iso(3) },
        { id: 'r2', userId: 'u1', displayName: 'Ana', rating: 4,
          body: '', createdAt: iso(40) },
        { id: 'r3', userId: 'u2', displayName: 'Ben', rating: 3,
          body: 'Okay', createdAt: iso(1) },
        { id: 'r3', userId: 'u2', displayName: 'Ben', rating: 3,
          body: 'Okay', createdAt: iso(1) },
      ],
    });
    expect(summary.reviews).toBe(3);
    expect(summary.authors).toBe(2);
    expect(summary.positive).toBe(2);
    expect(summary.withText).toBe(2);
    expect(summary.rows[0]).toMatchObject({
      userId: 'u1', reviews: 2, average: 4.5, positive: 2,
      withText: 1, recent30d: 1, sharePercent: 67,
    });
  });
});

describe('summarizeMemberFollowSummary', () => {
  it('classifies only my links to active members', () => {
    const summary = summarizeMemberFollowSummary({
      myUserId: 'me',
      myInterests: ['food', 'travel'],
      followingIds: ['u1', 'u2', 'outside'],
      followerIds: ['u1', 'u3'],
      members: [
        { userId: 'me', displayName: 'Me', status: 'active',
          mine: true, interests: ['food'] },
        { userId: 'u1', displayName: 'Ana', status: 'active',
          interests: ['food'], visibility: 'public' },
        { userId: 'u2', displayName: 'Ben', status: 'active',
          interests: ['travel'], visibility: 'private' },
        { userId: 'u3', displayName: 'Cho', status: 'active' },
        { userId: 'u4', displayName: 'Dan', status: 'active' },
        { userId: 'u5', displayName: 'Eve', status: 'pending' },
      ],
    });
    expect(summary.members).toBe(4);
    expect(summary.following).toBe(2);
    expect(summary.followers).toBe(2);
    expect(summary.mutual).toBe(1);
    expect(summary.notYet).toBe(1);
    expect(summary.connectedSharePercent).toBe(75);
    expect(summary.rows[0]).toMatchObject({
      userId: 'u1', relation: 'mutual', sharedInterests: ['food'],
    });
    // Private member interests are never compared.
    expect(summary.rows.find((row) => row.userId === 'u2'))
      .toMatchObject({ relation: 'following', sharedInterests: [] });
  });

  it('is quiet without other active members', () => {
    const summary = summarizeMemberFollowSummary({
      myUserId: 'me', myInterests: [], followingIds: [],
      followerIds: [],
      members: [{ userId: 'me', displayName: 'Me',
        status: 'active', mine: true }],
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('summarizeCheckinTextTrend', () => {
  it('buckets four weeks and excludes rejected check-ins', () => {
    const summary = summarizeCheckinTextTrend({
      now: NOW,
      checkins: [
        { id: 'c1', userId: 'u1', body: 'Ran five km today',
          createdAt: iso(1) },
        { id: 'c2', userId: 'u2', body: '',
          createdAt: iso(2), reviewStatus: 'approved' },
        { id: 'c3', userId: 'u1', body: 'Short',
          createdAt: iso(9) },
        { id: 'c4', userId: 'u3', body: 'Rejected text',
          createdAt: iso(1), reviewStatus: 'rejected' },
        { id: 'c5', userId: 'u1', body: 'Prior month note',
          createdAt: iso(40) },
        { id: 'c6', userId: 'u4', body: 'Too old',
          createdAt: iso(70) },
      ],
    });
    expect(summary.checkins28d).toBe(3);
    expect(summary.withText28d).toBe(2);
    expect(summary.withTextSharePercent).toBe(67);
    expect(summary.priorWithText28d).toBe(1);
    expect(summary.direction).toBe('up');
    expect(summary.authors28d).toBe(1);
    expect(summary.weeks).toHaveLength(4);
    expect(summary.weeks[3]).toMatchObject({
      label: 'thisWeek', checkins: 2, withText: 1,
    });
    expect(summary.weeks[2]).toMatchObject({
      label: 'weeksAgo1', checkins: 1, withText: 1,
    });
  });
});

describe('summarizeMyPostMonth', () => {
  it('compares this calendar month with the prior one', () => {
    const summary = summarizeMyPostMonth({
      now: NOW,
      posts: [
        { id: 'p1', createdAt: '2026-12-02T09:00:00Z',
          likeCount: 5, commentCount: 2, topics: ['food'],
          imageCount: 1 },
        { id: 'p2', createdAt: '2026-12-02T18:00:00Z',
          likeCount: 1, topics: ['food', 'travel'] },
        { id: 'p3', createdAt: '2026-11-20T09:00:00Z',
          likeCount: 10, commentCount: 1, topics: ['travel'] },
        { id: 'p4', createdAt: '2026-10-20T09:00:00Z' },
        { id: 'p5', createdAt: isoFuture(2) },
      ],
    });
    expect(summary.posts).toBe(2);
    expect(summary.priorPosts).toBe(1);
    expect(summary.direction).toBe('up');
    expect(summary.reactions).toBe(8);
    expect(summary.priorReactions).toBe(11);
    expect(summary.activeDays).toBe(1);
    expect(summary.photoPosts).toBe(1);
    expect(summary.topTopic).toBe('food');
    expect(summary.topPostId).toBe('p1');
    expect(summary.topPostReactions).toBe(7);
  });
});

describe('summarizeBatch75AdminMetrics', () => {
  it('keeps every metric null when inputs are unreadable', () => {
    const metrics = summarizeBatch75AdminMetrics({
      now: NOW,
      posts: null, topics: null, events: null, eventTopicKnown: false,
      reviews: null, members: null, follows: null,
      checkins: null, checkinTextKnown: false,
      likes: null, comments: null,
    });
    expect(metrics).toEqual(BATCH75_ADMIN_UNAVAILABLE);
  });

  it('counts only, and keeps topic metrics null when unknown', () => {
    const metrics = summarizeBatch75AdminMetrics({
      now: NOW,
      posts: [
        { id: 'p1', userId: 'u1', createdAt: iso(2) },
        { id: 'p2', userId: 'u2', createdAt: iso(5) },
        { id: 'p3', userId: 'u1', createdAt: '2026-11-10T09:00:00Z' },
      ],
      topics: [
        { postId: 'p1', topic: 'food' },
        { postId: 'p2', topic: 'travel' },
        { postId: 'p2', topic: 'food' },
      ],
      events: [
        { id: 'e1', topic: 'food', startsAt: isoFuture(3) },
        { id: 'e2', topic: 'food', startsAt: isoFuture(40) },
        { id: 'e3', topic: 'hiking', startsAt: isoFuture(10),
          seed: true },
      ],
      eventTopicKnown: false,
      reviews: [
        { id: 'r1', eventId: 'e1', userId: 'u1', createdAt: iso(4) },
        { id: 'r2', eventId: 'e1', userId: 'u2', createdAt: iso(100) },
      ],
      members: [
        { communityId: 'g1', userId: 'u1', status: 'active' },
        { communityId: 'g1', userId: 'u2', status: 'active' },
        { communityId: 'g2', userId: 'u1', status: 'active' },
        { communityId: 'g2', userId: 'u3', status: 'pending' },
      ],
      follows: [
        { followerId: 'u1', followedId: 'u2', status: 'active' },
        { followerId: 'u1', followedId: 'u3', status: 'active' },
        { followerId: 'u2', followedId: 'u1', status: 'blocked' },
      ],
      checkins: [
        { id: 'c1', userId: 'u1', hasText: true, createdAt: iso(2) },
        { id: 'c2', userId: 'u2', hasText: true, createdAt: iso(40) },
        { id: 'c3', userId: 'u3', hasText: true, createdAt: iso(1),
          reviewStatus: 'rejected' },
      ],
      checkinTextKnown: true,
      likes: [{ postId: 'p1' }, { postId: 'p1' }, { postId: 'p3' }],
      comments: [{ postId: 'p2' }],
    });
    expect(metrics.topicAuthorPosts30d).toBe(2);
    expect(metrics.topicAuthorAuthors30d).toBe(2);
    expect(metrics.topicAuthorKinds30d).toBe(2);
    expect(metrics.meetupCategoryTrendNext28d).toBeNull();
    expect(metrics.meetupCategoryTrendKinds56d).toBeNull();
    expect(metrics.reviewAuthorRankReviews90d).toBe(1);
    expect(metrics.reviewAuthorRankAuthors90d).toBe(1);
    expect(metrics.reviewAuthorRankEvents90d).toBe(1);
    expect(metrics.memberFollowSummaryMembers).toBe(2);
    expect(metrics.memberFollowSummaryPairs).toBe(1);
    expect(metrics.memberFollowSummaryGroups).toBe(1);
    expect(metrics.checkinTextTrend28d).toBe(1);
    expect(metrics.checkinTextTrendPrior28d).toBe(1);
    expect(metrics.checkinTextTrendAuthors28d).toBe(1);
    expect(metrics.myPostMonthPosts).toBe(2);
    expect(metrics.myPostMonthAuthors).toBe(2);
    expect(metrics.myPostMonthReactions).toBe(3);
  });
});
