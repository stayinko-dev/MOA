import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeAttendeeInterestRankTrend,
  summarizeBatch83AdminMetrics,
  summarizeCategoryRegionTrend, summarizeCheerRank,
  summarizeMemberFollowTrend, summarizeMyPostWeeklyTrend,
  summarizeTopicCommentRank,
} from './batch83Tools';

/**
 * Batch unit 83: topic comment ranking, meetup category x
 * region trend, attendee interest rank trend, member follow
 * trend, cheer ranking, my post weekly trend. No migration.
 */

const NOW = new Date(2026, 11, 16, 12, 0, 0);
const day = (offset: number) =>
  new Date(NOW.getTime() + offset * 86_400_000).toISOString();

describe('batch83 i18n', () => {
  it('EN/KO batch83 keys match', () => {
    expect(Object.keys(en.batch83Tools).sort())
      .toEqual(Object.keys(ko.batch83Tools).sort());
  });
});

describe('batch83 topic comment ranking', () => {
  it('ranks last 14d with prior rank, excludes sample/scheduled', () => {
    const post = {
      authorId: 'a1', sample: false, scheduledAt: null,
    };
    const summary = summarizeTopicCommentRank({
      now: NOW,
      posts: [
        { ...post, id: 'p1', createdAt: day(-2),
          commentCount: 10, topics: ['Running'] },
        { ...post, id: 'p2', authorId: 'a2', createdAt: day(-3),
          commentCount: 6, topics: ['running', 'Books'] },
        { ...post, id: 'p3', createdAt: day(-20),
          commentCount: 20, topics: ['Books'] },
        { ...post, id: 'p4', createdAt: day(-21),
          commentCount: 4, topics: ['Running'] },
        { ...post, id: 'p5', createdAt: day(-1),
          commentCount: 99, topics: ['Books'], sample: true },
        { ...post, id: 'p6', createdAt: day(-1),
          commentCount: 99, topics: ['Books'],
          scheduledAt: day(2) },
        { ...post, id: 'p7', createdAt: day(-1),
          commentCount: 3, topics: [] },
      ],
    });
    expect(summary.comments).toBe(19);
    expect(summary.priorComments).toBe(24);
    expect(summary.untopicedComments).toBe(3);
    expect(summary.rows[0]).toMatchObject({
      topic: 'running', rank: 1, priorRank: 2,
      movement: 'up', comments: 16, priorComments: 4,
      representativePostId: 'p1',
    });
    expect(summary.rows[1]).toMatchObject({
      topic: 'books', rank: 2, priorRank: 1, movement: 'down',
    });
  });

  it('is quiet without commented posts', () => {
    expect(summarizeTopicCommentRank({
      now: NOW, posts: [],
    }).quiet).toBe(true);
  });
});

describe('batch83 category x region trend', () => {
  it('compares next/following 28d, unplaced stays unplaced', () => {
    const meetup = {
      title: 'Meet', goingCount: 3, waitlistCount: 1,
      priceKrw: 0, sample: false,
    };
    const summary = summarizeCategoryRegionTrend({
      now: NOW,
      meetups: [
        { ...meetup, id: 'm1', topic: 'Running',
          startsAt: day(3), location: 'Seoul Forest' },
        { ...meetup, id: 'm2', topic: 'Running',
          startsAt: day(10), location: 'Seoul Station',
          priceKrw: 5000 },
        { ...meetup, id: 'm3', topic: 'Running',
          startsAt: day(40), location: 'Seoul Forest' },
        { ...meetup, id: 'm4', topic: 'Books',
          startsAt: day(5), location: 'Busan Library' },
        { ...meetup, id: 'm5', topic: 'Books',
          startsAt: day(6), location: null },
        { ...meetup, id: 'm6', topic: 'Books',
          startsAt: day(6), location: 'Busan Library',
          seed: true },
        { ...meetup, id: 'm7', topic: 'Books',
          startsAt: day(-1), location: 'Busan Library' },
      ],
    });
    expect(summary.meetupsNext).toBe(3);
    expect(summary.meetupsFollowing).toBe(1);
    expect(summary.unplaced).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      category: 'running', next: 2, following: 1,
      goingNext: 8, freeNext: 1,
      representativeMeetupId: 'm1',
    });
  });
});

describe('batch83 attendee interest rank trend', () => {
  it('ranks recent cohort, private interests stay unknown', () => {
    const summary = summarizeAttendeeInterestRankTrend({
      now: NOW,
      myInterests: ['Running'],
      attendees: [
        { userId: 'u1', interests: ['Running', 'Books'] },
        { userId: 'u2', interests: ['Running'] },
        { userId: 'u3', interests: ['Books'] },
        { userId: 'u4', interests: ['Books'] },
        { userId: 'u5', interests: ['Hiking'],
          visibility: 'private' },
        { userId: 'u6', interests: ['Hiking'] },
      ],
      rsvpDates: [
        { userId: 'u1', createdAt: day(-2) },
        { userId: 'u2', createdAt: day(-3) },
        { userId: 'u3', createdAt: day(-30) },
        { userId: 'u4', createdAt: day(-31) },
        { userId: 'u5', createdAt: day(-1) },
      ],
    });
    expect(summary.recentAttendees).toBe(3);
    expect(summary.earlierAttendees).toBe(2);
    expect(summary.unknownDate).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      interest: 'running', rank: 1, priorRank: null,
      movement: 'new', recent: 2, mine: true,
    });
    expect(summary.rows[1]).toMatchObject({
      interest: 'books', rank: 2, priorRank: 1,
      movement: 'down', earlier: 2,
    });
    expect(summary.kinds).toBe(2);
  });
});

describe('batch83 member follow trend', () => {
  it('counts only my links to active members by age', () => {
    const member = { status: 'active' };
    const summary = summarizeMemberFollowTrend({
      now: NOW,
      myUserId: 'me',
      myInterests: ['Running'],
      members: [
        { ...member, userId: 'me', displayName: 'Me', mine: true },
        { ...member, userId: 'u1', displayName: 'A',
          interests: ['Running'] },
        { ...member, userId: 'u2', displayName: 'B' },
        { ...member, userId: 'u3', displayName: 'C',
          status: 'pending' },
        { ...member, userId: 'u4', displayName: 'D',
          interests: ['Running'], visibility: 'private' },
      ],
      links: [
        { followerId: 'me', followedId: 'u1',
          status: 'active', createdAt: day(-2) },
        { followerId: 'u1', followedId: 'me',
          status: 'active', createdAt: day(-3) },
        { followerId: 'u2', followedId: 'me',
          status: 'active', createdAt: day(-40) },
        { followerId: 'me', followedId: 'u3',
          status: 'active', createdAt: day(-2) },
        { followerId: 'u1', followedId: 'u2',
          status: 'active', createdAt: day(-2) },
        { followerId: 'me', followedId: 'u4',
          status: 'pending', createdAt: day(-2) },
      ],
    });
    expect(summary.members).toBe(3);
    expect(summary.connected).toBe(2);
    expect(summary.linksRecent).toBe(2);
    expect(summary.linksPrior).toBe(1);
    expect(summary.mutualRecent).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      userId: 'u1', relation: 'mutual',
      newestLink: 'recent', sharedInterests: 1,
    });
  });

  it('is quiet when links are unreadable', () => {
    expect(summarizeMemberFollowTrend({
      now: NOW, myUserId: 'me', members: [], links: null,
    }).quiet).toBe(true);
  });
});

describe('batch83 cheer ranking', () => {
  it('ranks givers, rejected check-in cheers never count', () => {
    const summary = summarizeCheerRank({
      now: NOW,
      checkins: [
        { id: 'c1', userId: 'u9', displayName: 'Nine',
          mine: true },
        { id: 'c2', userId: 'u8', displayName: 'Eight' },
        { id: 'c3', userId: 'u7', displayName: 'Seven',
          reviewStatus: 'rejected' },
      ],
      cheers: [
        { id: 'h1', checkinId: 'c1', userId: 'u1',
          displayName: 'A', createdAt: day(-1) },
        { id: 'h2', checkinId: 'c2', userId: 'u1',
          displayName: 'A', createdAt: day(-2) },
        { id: 'h3', checkinId: 'c1', userId: 'u2',
          displayName: 'B', createdAt: day(-2), mine: true },
        { id: 'h4', checkinId: 'c3', userId: 'u2',
          displayName: 'B', createdAt: day(-2) },
        { id: 'h5', checkinId: 'c1', userId: 'u2',
          displayName: 'B', createdAt: day(-40) },
        { id: 'h6', checkinId: 'missing', userId: 'u1',
          displayName: 'A', createdAt: day(-1) },
      ],
    });
    expect(summary.cheers).toBe(3);
    expect(summary.priorCheers).toBe(1);
    expect(summary.myCheers).toBe(1);
    expect(summary.cheersForMe).toBe(1);
    expect(summary.mostCheeredName).toBe('Nine');
    expect(summary.mostCheeredCount).toBe(2);
    expect(summary.rows[0]).toMatchObject({
      userId: 'u1', rank: 1, cheers: 2, cheeredMembers: 2,
      movement: 'new',
    });
    expect(summary.rows[1]).toMatchObject({
      userId: 'u2', rank: 2, priorRank: 1, movement: 'down',
    });
  });
});

describe('batch83 my post weekly trend', () => {
  it('buckets four weeks against prior 28d', () => {
    const summary = summarizeMyPostWeeklyTrend({
      now: NOW,
      posts: [
        { id: 'p1', createdAt: day(-1), likeCount: 3,
          commentCount: 2, topics: ['Running'], imageCount: 1 },
        { id: 'p2', createdAt: day(-8), likeCount: 1,
          commentCount: 0, topics: ['Running'] },
        { id: 'p3', createdAt: day(-15), likeCount: 0,
          commentCount: 4, topics: ['Books'] },
        { id: 'p4', createdAt: day(-40), likeCount: 9,
          commentCount: 9, topics: ['Books'] },
        { id: 'p5', createdAt: day(-2), likeCount: 99,
          commentCount: 99, scheduledAt: day(3) },
      ],
    });
    expect(summary.posts28d).toBe(3);
    expect(summary.priorPosts28d).toBe(1);
    expect(summary.reactions28d).toBe(10);
    expect(summary.priorReactions28d).toBe(18);
    expect(summary.weeks[0]).toMatchObject({
      label: 'thisWeek', posts: 1, reactions: 5, photoPosts: 1,
    });
    expect(summary.topTopic).toBe('running');
    expect(summary.bestWeek).toBe('thisWeek');
  });
});

describe('batch83 admin metrics', () => {
  it('counts supply, null inputs stay null', () => {
    const metrics = summarizeBatch83AdminMetrics({
      now: NOW,
      posts: [
        { id: 'p1', userId: 'u1', createdAt: day(-2) },
        { id: 'p2', userId: 'u2', createdAt: day(-40) },
      ],
      postTopics: [{ postId: 'p1', topic: 'Running' }],
      comments: [
        { id: 'cm1', postId: 'p1', createdAt: day(-1) },
        { id: 'cm2', postId: 'p2', createdAt: day(-1) },
      ],
      events: [
        { id: 'e1', topic: 'Running', startsAt: day(3),
          location: 'Seoul Forest', seed: false },
        { id: 'e2', topic: 'Running', startsAt: day(40),
          location: 'Seoul Forest', seed: false },
      ],
      eventTopicKnown: true,
      rsvps: [
        { eventId: 'e1', userId: 'u1', status: 'going',
          createdAt: day(-2), interests: ['Running'],
          visibility: 'public' },
        { eventId: 'e1', userId: 'u2', status: 'going',
          createdAt: day(-30), interests: ['Books'],
          visibility: 'private' },
      ],
      rsvpInterestsKnown: true,
      members: [
        { communityId: 'g1', userId: 'u1', status: 'active' },
        { communityId: 'g1', userId: 'u2', status: 'active' },
        { communityId: 'g2', userId: 'u3', status: 'active' },
      ],
      follows: [
        { followerId: 'u1', followedId: 'u2',
          status: 'active', createdAt: day(-2) },
        { followerId: 'u1', followedId: 'u3',
          status: 'active', createdAt: day(-2) },
      ],
      cheers: [
        { id: 'h1', checkinId: 'c1', userId: 'u1',
          createdAt: day(-1) },
      ],
      checkins: [
        { id: 'c1', userId: 'u2', reviewStatus: 'approved' },
      ],
    });
    expect(metrics.topicCommentRankComments14d).toBe(1);
    expect(metrics.topicCommentRankKinds14d).toBe(1);
    expect(metrics.categoryRegionTrendNext28d).toBe(1);
    expect(metrics.categoryRegionTrendPairs56d).toBe(1);
    expect(metrics.attendeeInterestRankTrendRecent14d).toBe(1);
    expect(metrics.attendeeInterestRankTrendKinds).toBe(1);
    expect(metrics.memberFollowTrendLinks28d).toBe(1);
    expect(metrics.memberFollowTrendGroups).toBe(1);
    expect(metrics.cheerRankCheers28d).toBe(1);
    expect(metrics.myPostWeeklyTrendPosts28d).toBe(1);
    expect(metrics.myPostWeeklyTrendPrior28d).toBe(1);
  });

  it('keeps unreadable inputs null, never fake zero', () => {
    const metrics = summarizeBatch83AdminMetrics({
      now: NOW,
      posts: null, postTopics: null, comments: null,
      events: null, eventTopicKnown: false,
      rsvps: null, rsvpInterestsKnown: false,
      members: null, follows: null,
      cheers: null, checkins: null,
    });
    expect(Object.values(metrics).every(
      (value) => value === null)).toBe(true);
  });
});
