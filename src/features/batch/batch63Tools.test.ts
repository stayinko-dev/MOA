import { describe, expect, it } from 'vitest';
import {
  summarizeBatch63AdminMetrics, summarizeCheckinTimePattern,
  summarizeMemberJoinTrend, summarizeMyFollowingActivity,
  summarizeMyRegionMeetups, summarizeReviewAuthors,
  summarizeTopicNewPosts,
} from './batch63Tools';

// Wednesday 2026-12-16 local noon.
const NOW = new Date(2026, 11, 16, 12, 0, 0);
const iso = (daysAgo: number, hour = 10) => {
  const date = new Date(2026, 11, 16 - daysAgo, hour, 0, 0);
  return date.toISOString();
};
const future = (daysAhead: number, hour = 18) => {
  const date = new Date(2026, 11, 16 + daysAhead, hour, 0, 0);
  return date.toISOString();
};

describe('topic new posts', () => {
  const post = (over: Record<string, unknown> = {}) => ({
    id: 'p1', authorId: 'u1', displayName: 'A', topics: ['running'],
    createdAt: iso(0), likeCount: 3, commentCount: 1, sample: false,
    scheduledAt: null, ...over,
  });

  it('groups by topic, interests first, previous week compared', () => {
    const summary = summarizeTopicNewPosts({
      posts: [
        post(),
        post({ id: 'p2', authorId: 'u2', topics: ['books'],
          createdAt: iso(1) }),
        post({ id: 'p3', topics: ['books'], createdAt: iso(2) }),
        post({ id: 'p4', topics: ['Running'], createdAt: iso(9) }),
        post({ id: 'p5', sample: true }),
        post({ id: 'p6', scheduledAt: future(2) }),
        post({ id: 'p7', topics: [], createdAt: iso(0) }),
        post({ id: 'p8', createdAt: iso(20) }),
      ],
      interests: ['running'],
      now: NOW,
    });
    expect(summary.total7d).toBe(3);
    expect(summary.topics).toBe(2);
    expect(summary.today).toBe(1);
    expect(summary.authors7d).toBe(2);
    expect(summary.rows[0].topic).toBe('running');
    expect(summary.rows[0].mine).toBe(true);
    expect(summary.rows[0].previous7d).toBe(1);
    expect(summary.rows[0].reactions7d).toBe(4);
    expect(summary.rows[1].posts7d).toBe(2);
    expect(summary.quiet).toBe(false);
  });

  it('is quiet with only samples or old posts', () => {
    const summary = summarizeTopicNewPosts({
      posts: [post({ sample: true }), post({ id: 'p9', createdAt: iso(30) })],
      interests: [],
      now: NOW,
    });
    expect(summary.quiet).toBe(true);
    expect(summary.rows).toEqual([]);
  });
});

describe('my region meetups', () => {
  const meetup = (over: Record<string, unknown> = {}) => ({
    id: 'm1', title: 'Run', topic: 'running', startsAt: future(2),
    location: '서울 연남', goingCount: 5, capacity: 10, priceKrw: 0,
    rsvpedByMe: false, sample: false, seed: false, ...over,
  });

  it('matches my city and favorites, excludes elsewhere and samples', () => {
    const summary = summarizeMyRegionMeetups({
      meetups: [
        meetup(),
        meetup({ id: 'm2', location: '부산 해운대', startsAt: future(1) }),
        meetup({ id: 'm3', location: '대전 둔산', startsAt: future(1) }),
        meetup({ id: 'm4', sample: true }),
        meetup({ id: 'm5', startsAt: iso(1) }),
        meetup({ id: 'm6', location: null }),
      ],
      myCity: '서울',
      favoriteRegions: ['부산'],
      now: NOW,
    });
    expect(summary.total).toBe(2);
    expect(summary.rows[0].id).toBe('m2');
    expect(summary.rows[0].source).toBe('favorite');
    expect(summary.rows[1].source).toBe('mine');
    expect(summary.rows[1].seatsLeft).toBe(5);
    expect(summary.free).toBe(2);
    expect(summary.within7d).toBe(2);
    expect(summary.regions).toBe(2);
  });

  it('guesses nothing without a city or favorites', () => {
    const summary = summarizeMyRegionMeetups({
      meetups: [meetup()],
      myCity: '',
      favoriteRegions: [],
      now: NOW,
    });
    expect(summary.quiet).toBe(true);
    expect(summary.myCityKnown).toBe(false);
  });
});

describe('review authors', () => {
  const review = (over: Record<string, unknown> = {}) => ({
    userId: 'u1', displayName: 'A', rating: 5, body: 'great',
    createdAt: iso(2), mine: false, ...over,
  });

  it('summarizes authors, averages and text without bodies', () => {
    const summary = summarizeReviewAuthors({
      reviews: [
        review(),
        review({ rating: 3, body: '', createdAt: iso(40) }),
        review({ userId: 'u2', displayName: 'B', rating: 4,
          createdAt: iso(1), mine: true }),
        review({ userId: '', rating: 1 }),
        review({ userId: 'u3', createdAt: future(1) }),
      ],
      now: NOW,
    });
    expect(summary.reviews).toBe(3);
    expect(summary.authors).toBe(2);
    expect(summary.average).toBe(4);
    expect(summary.withText).toBe(2);
    expect(summary.positive).toBe(2);
    expect(summary.recent30d).toBe(2);
    expect(summary.repeatAuthors).toBe(1);
    expect(summary.rows[0].userId).toBe('u1');
    expect(summary.rows[0].average).toBe(4);
    expect(summary.rows[1].mine).toBe(true);
  });

  it('is quiet with no reviews', () => {
    const summary = summarizeReviewAuthors({ reviews: [], now: NOW });
    expect(summary.quiet).toBe(true);
    expect(summary.average).toBeNull();
  });
});

describe('member join trend', () => {
  const member = (over: Record<string, unknown> = {}) => ({
    userId: 'u1', displayName: 'A', status: 'active',
    joinedAt: iso(1), ...over,
  });

  it('buckets join weeks and compares with the previous 30 days', () => {
    const summary = summarizeMemberJoinTrend({
      members: [
        member(),
        member({ userId: 'u2', joinedAt: iso(3) }),
        member({ userId: 'u3', joinedAt: iso(10) }),
        member({ userId: 'u4', joinedAt: iso(25) }),
        member({ userId: 'u5', joinedAt: iso(45) }),
        member({ userId: 'u6', joinedAt: null }),
        member({ userId: 'u7', status: 'pending', joinedAt: iso(0) }),
        member({ userId: 'u1', joinedAt: iso(0) }),
      ],
      now: NOW,
    });
    expect(summary.activeMembers).toBe(6);
    expect(summary.knownDates).toBe(5);
    expect(summary.unknownDates).toBe(1);
    expect(summary.joined7d).toBe(2);
    expect(summary.joined30d).toBe(4);
    expect(summary.previous30d).toBe(1);
    expect(summary.weeks.map((week) => week.count)).toEqual([1, 0, 1, 2]);
    expect(summary.newest[0].userId).toBe('u1');
  });

  it('is quiet when no join date can be read', () => {
    const summary = summarizeMemberJoinTrend({
      members: [member({ joinedAt: null })],
      now: NOW,
    });
    expect(summary.quiet).toBe(true);
    expect(summary.unknownDates).toBe(1);
  });
});

describe('check-in time pattern', () => {
  const checkin = (over: Record<string, unknown> = {}) => ({
    userId: 'u1', createdAt: iso(0, 7), reviewStatus: 'approved',
    mine: false, ...over,
  });

  it('buckets by local hour and excludes rejected', () => {
    const summary = summarizeCheckinTimePattern({
      checkins: [
        checkin(),
        checkin({ userId: 'u2', createdAt: iso(1, 8) }),
        checkin({ userId: 'u3', createdAt: iso(1, 19), mine: true }),
        checkin({ userId: 'u4', createdAt: iso(1, 23) }),
        checkin({ userId: 'u5', createdAt: iso(0, 13),
          reviewStatus: 'rejected' }),
        checkin({ userId: 'u6', createdAt: future(1, 7) }),
      ],
      now: NOW,
    });
    expect(summary.total).toBe(4);
    expect(summary.members).toBe(4);
    expect(summary.peak).toBe('morning');
    expect(summary.peakSharePercent).toBe(50);
    expect(summary.today).toBe(1);
    expect(summary.myTotal).toBe(1);
    expect(summary.myPeak).toBe('evening');
    expect(summary.buckets.map((row) => row.count)).toEqual([2, 0, 1, 1]);
  });

  it('is quiet with only rejected check-ins', () => {
    const summary = summarizeCheckinTimePattern({
      checkins: [checkin({ reviewStatus: 'rejected' })],
      now: NOW,
    });
    expect(summary.quiet).toBe(true);
    expect(summary.peak).toBeNull();
  });
});

describe('my following activity', () => {
  it('counts only followed members in the last 30 days', () => {
    const summary = summarizeMyFollowingActivity({
      followingIds: ['u1', 'u2', 'u3'],
      names: { u1: 'A', u2: 'B' },
      posts: [
        { userId: 'u1', createdAt: iso(1) },
        { userId: 'u1', createdAt: iso(20) },
        { userId: 'u9', createdAt: iso(0) },
        { userId: 'u2', createdAt: iso(40) },
      ],
      comments: [
        { userId: 'u2', createdAt: iso(2) },
        { userId: 'u1', createdAt: iso(3) },
      ],
      now: NOW,
    });
    expect(summary.following).toBe(3);
    expect(summary.active30d).toBe(2);
    expect(summary.active7d).toBe(2);
    expect(summary.posts7d).toBe(1);
    expect(summary.comments7d).toBe(2);
    expect(summary.quietFollowing).toBe(1);
    expect(summary.rows[0].userId).toBe('u1');
    expect(summary.rows[0].total30d).toBe(3);
  });

  it('is quiet when following nobody active', () => {
    const summary = summarizeMyFollowingActivity({
      followingIds: ['u1'], names: {}, posts: [], comments: [], now: NOW,
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('batch63 admin metrics', () => {
  const base = {
    posts: [
      { id: 'p1', userId: 'u1', createdAt: iso(1) },
      { id: 'p2', userId: 'u2', createdAt: iso(2) },
      { id: 'p3', userId: 'u1', createdAt: iso(20) },
    ],
    postTopics: [
      { postId: 'p1', topic: 'running' },
      { postId: 'p2', topic: 'books' },
      { postId: 'p3', topic: 'running' },
    ],
    events: [
      { id: 'e1', startsAt: future(2), location: '서울 연남', seed: false },
      { id: 'e2', startsAt: future(3), location: '부산 해운대', seed: false },
      { id: 'e3', startsAt: future(3), location: null, seed: false },
      { id: 'e4', startsAt: future(3), location: '서울 강남', seed: true },
    ],
    eventLocationKnown: true,
    rsvps: [
      { eventId: 'e1', userId: 'u1', status: 'going' },
      { eventId: 'e2', userId: 'u2', status: 'going' },
      { eventId: 'e1', userId: 'u3', status: 'waitlisted' },
    ],
    reviews: [
      { eventId: 'e9', userId: 'u1', createdAt: iso(5) },
      { eventId: 'e9', userId: 'u2', createdAt: iso(6) },
      { eventId: 'e8', userId: 'u1', createdAt: iso(100) },
    ],
    members: [
      { communityId: 'g1', userId: 'u1', status: 'active', createdAt: iso(2) },
      { communityId: 'g1', userId: 'u2', status: 'active', createdAt: iso(40) },
      { communityId: 'g2', userId: 'u3', status: 'pending', createdAt: iso(1) },
    ],
    memberDateKnown: true,
    checkins: [
      { userId: 'u1', createdAt: iso(1, 7), reviewStatus: 'approved' },
      { userId: 'u2', createdAt: iso(2, 8), reviewStatus: 'pending' },
      { userId: 'u3', createdAt: iso(2, 19), reviewStatus: 'rejected' },
    ],
    checkinStatusKnown: true,
    follows: [
      { followerId: 'u9', followedId: 'u1', status: 'active' },
      { followerId: 'u9', followedId: 'u2', status: 'pending' },
      { followerId: 'u8', followedId: 'u1', status: 'active' },
    ],
    now: NOW,
  };

  it('aggregates counts only across the six units', () => {
    const metrics = summarizeBatch63AdminMetrics(base);
    expect(metrics.topicNewPosts7d).toBe(2);
    expect(metrics.topicNewKinds7d).toBe(2);
    expect(metrics.topicNewAuthors7d).toBe(2);
    expect(metrics.myRegionMeetupsUpcoming).toBe(2);
    expect(metrics.myRegionKindsUpcoming).toBe(2);
    expect(metrics.myRegionGoingUpcoming).toBe(2);
    expect(metrics.reviewAuthors90d).toBe(2);
    expect(metrics.reviewAuthorReviews90d).toBe(2);
    expect(metrics.reviewAuthorEvents90d).toBe(1);
    expect(metrics.memberJoins30d).toBe(1);
    expect(metrics.memberJoinsPrev30d).toBe(1);
    expect(metrics.memberJoinGroups30d).toBe(1);
    expect(metrics.checkinTime30d).toBe(2);
    expect(metrics.checkinTimeMembers30d).toBe(2);
    expect(metrics.checkinTimePeakShare30d).toBe(100);
    expect(metrics.followingPairsActive).toBe(2);
    expect(metrics.followingMembersActive).toBe(2);
    expect(metrics.followingActivityPosts7d).toBe(1);
  });

  it('keeps unreadable inputs null instead of a fake 0', () => {
    const metrics = summarizeBatch63AdminMetrics({
      ...base,
      posts: null,
      eventLocationKnown: false,
      reviews: null,
      memberDateKnown: false,
      checkinStatusKnown: false,
      follows: null,
    });
    expect(metrics.topicNewPosts7d).toBeNull();
    expect(metrics.myRegionMeetupsUpcoming).toBeNull();
    expect(metrics.reviewAuthors90d).toBeNull();
    expect(metrics.memberJoins30d).toBeNull();
    expect(metrics.checkinTime30d).toBeNull();
    expect(metrics.followingPairsActive).toBeNull();
    expect(metrics.followingActivityPosts7d).toBeNull();
  });
});
