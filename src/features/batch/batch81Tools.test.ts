import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeAttendeeFollowTrend, summarizeBatch81AdminMetrics,
  summarizeChallengeRegionTrend, summarizeCheckinWeeklyRank,
  summarizeHashtagAuthorRank, summarizeMemberRegionTrend,
  summarizeNotificationWeeklyTrend,
} from './batch81Tools';

/**
 * Batch unit 81: hashtag author ranking, challenge region
 * trend, attendee follow trend, member region trend,
 * check-in weekly ranking, notification weekly trend.
 * No migration.
 */

const NOW = new Date(2026, 11, 16, 12, 0, 0);
const day = (offset: number) =>
  new Date(NOW.getTime() + offset * 86_400_000).toISOString();

describe('batch81 i18n', () => {
  it('EN/KO batch81 keys match', () => {
    expect(Object.keys(en.batch81Tools).sort())
      .toEqual(Object.keys(ko.batch81Tools).sort());
  });
});

describe('batch81 hashtag author ranking', () => {
  it('ranks tag-author pairs with ties, excludes sample/scheduled/old', () => {
    const base = {
      displayName: 'A', username: 'a', likeCount: 1,
      commentCount: 0, mine: false, sample: false,
    };
    const summary = summarizeHashtagAuthorRank({
      now: NOW,
      posts: [
        { ...base, id: '1', authorId: 'u1', body: '#run day',
          createdAt: day(-1) },
        { ...base, id: '2', authorId: 'u1', body: '#run again',
          createdAt: day(-2) },
        { ...base, id: '3', authorId: 'u2', displayName: 'B',
          username: 'b', body: '#run too', createdAt: day(-1),
          likeCount: 0, commentCount: 2 },
        { ...base, id: '4', authorId: 'u2', displayName: 'B',
          username: 'b', body: '#RUN more', createdAt: day(-3),
          likeCount: 0, commentCount: 0 },
        { ...base, id: '5', authorId: 'u3', body: '#run sample',
          createdAt: day(-1), sample: true },
        { ...base, id: '6', authorId: 'u3', body: '#run later',
          createdAt: day(-1), scheduledAt: day(1) },
        { ...base, id: '7', authorId: 'u3', body: '#run old',
          createdAt: day(-40) },
        { ...base, id: '8', authorId: 'me', body: '#food yum',
          createdAt: day(-1), mine: true },
      ],
    });
    expect(summary.taggedPosts).toBe(5);
    expect(summary.pairs).toBe(3);
    expect(summary.authors).toBe(3);
    expect(summary.tags).toBe(2);
    expect(summary.myPairs).toBe(1);
    // u1 and u2 both have 2 posts and 2 reactions: tied rank 1.
    expect(summary.rows[0].rank).toBe(1);
    expect(summary.rows[1].rank).toBe(1);
    expect(summary.rows[0].sharePercent).toBe(50);
    expect(summary.rows[2].rank).toBe(3);
  });
});

describe('batch81 challenge region trend', () => {
  it('compares joins by declared city, unknown stays unknown', () => {
    const summary = summarizeChallengeRegionTrend({
      now: NOW,
      challenges: [
        { id: 'c1', title: 'Run' },
        { id: 'c2', title: 'Seed', seed: true },
      ],
      participants: [
        { challengeId: 'c1', userId: 'u1', joinedAt: day(-2) },
        { challengeId: 'c1', userId: 'u2', joinedAt: day(-3) },
        { challengeId: 'c1', userId: 'u3', joinedAt: day(-40) },
        { challengeId: 'c1', userId: 'u4', joinedAt: day(-2) },
        { challengeId: 'c2', userId: 'u5', joinedAt: day(-2) },
        { challengeId: 'c1', userId: 'u6', joinedAt: '' },
      ],
      cities: { u1: 'Seoul', u2: 'seoul', u3: 'Seoul', u5: 'Busan' },
      myCity: 'Seoul',
    });
    expect(summary.joins28d).toBe(2);
    expect(summary.joinsPrior28d).toBe(1);
    expect(summary.kinds).toBe(1);
    expect(summary.unknownCity28d).toBe(1);
    expect(summary.unknownDates).toBe(1);
    expect(summary.rows[0].city).toBe('Seoul');
    expect(summary.rows[0].members28d).toBe(2);
    expect(summary.rows[0].myRegion).toBe(true);
    expect(summary.rows[0].topChallengeId).toBe('c1');
  });
});

describe('batch81 attendee follow trend', () => {
  it('counts only my links with attendees, hides when unreadable', () => {
    const attendees = [
      { userId: 'me', displayName: 'Me', interests: ['run'] },
      { userId: 'u1', displayName: 'A', interests: ['run'] },
      { userId: 'u2', displayName: 'B', interests: ['food'] },
    ];
    const summary = summarizeAttendeeFollowTrend({
      now: NOW,
      attendees,
      myUserId: 'me',
      myInterests: ['run'],
      links: [
        { followerId: 'me', followedId: 'u1', status: 'active',
          createdAt: day(-2) },
        { followerId: 'u1', followedId: 'me', status: 'active',
          createdAt: day(-3) },
        { followerId: 'me', followedId: 'u2', status: 'active',
          createdAt: day(-40) },
        { followerId: 'u1', followedId: 'u2', status: 'active',
          createdAt: day(-1) },
        { followerId: 'me', followedId: 'u2', status: 'pending',
          createdAt: day(-1) },
      ],
    });
    expect(summary.attendees).toBe(2);
    expect(summary.linksRecent).toBe(2);
    expect(summary.linksPrior).toBe(1);
    expect(summary.mutualRecent).toBe(1);
    expect(summary.connectedSharePercent).toBe(100);
    expect(summary.rows[0].userId).toBe('u1');
    expect(summary.rows[0].relation).toBe('mutual');
    expect(summary.rows[0].sharedInterests).toEqual(['run']);
    const hidden = summarizeAttendeeFollowTrend({
      now: NOW, attendees, myUserId: 'me',
      myInterests: [], links: null,
    });
    expect(hidden.quiet).toBe(true);
    expect(hidden.rows).toEqual([]);
  });
});

describe('batch81 member region trend', () => {
  it('compares joins and board posts, private region unknown', () => {
    const summary = summarizeMemberRegionTrend({
      now: NOW,
      members: [
        { userId: 'u1', city: 'Seoul', status: 'active',
          joinedAt: day(-2), mine: true },
        { userId: 'u2', city: 'Seoul', status: 'active',
          joinedAt: day(-40) },
        { userId: 'u3', city: 'Busan', status: 'active',
          joinedAt: day(-3), visibility: 'private' },
        { userId: 'u4', city: 'Busan', status: 'pending',
          joinedAt: day(-1) },
      ],
      posts: [
        { id: 'p1', userId: 'u1', createdAt: day(-1), kind: 'post' },
        { id: 'p2', userId: 'u2', createdAt: day(-40), kind: 'post' },
        { id: 'p3', userId: 'u1', createdAt: day(-1),
          kind: 'announcement' },
      ],
    });
    expect(summary.joins28d).toBe(1);
    expect(summary.joinsPrior28d).toBe(1);
    expect(summary.kinds).toBe(1);
    expect(summary.unknown).toBe(1);
    expect(summary.rows).toHaveLength(1);
    expect(summary.rows[0].region).toBe('Seoul');
    expect(summary.rows[0].boardPosts28d).toBe(1);
    expect(summary.rows[0].boardPostsPrior28d).toBe(1);
    expect(summary.rows[0].mine).toBe(true);
  });
});

describe('batch81 check-in weekly ranking', () => {
  it('ranks last 7 days with prior rank, rejected excluded', () => {
    const summary = summarizeCheckinWeeklyRank({
      now: NOW,
      participants: [
        { userId: 'u1', displayName: 'A', checkinCount: 10,
          progress: 50, mine: false },
        { userId: 'me', displayName: 'Me', checkinCount: 4,
          progress: 20, mine: true },
        { userId: 'u3', displayName: 'C', checkinCount: 9,
          progress: 45, mine: false },
      ],
      checkins: [
        { id: '1', userId: 'u1', createdAt: day(0),
          photoUrl: 'x', reviewStatus: 'approved' },
        { id: '2', userId: 'u1', createdAt: day(-1),
          reviewStatus: 'pending' },
        { id: '3', userId: 'me', createdAt: day(-2),
          reviewStatus: 'approved' },
        { id: '4', userId: 'me', createdAt: day(-9),
          reviewStatus: 'approved' },
        { id: '5', userId: 'me', createdAt: day(-10),
          reviewStatus: 'approved' },
        { id: '6', userId: 'u3', createdAt: day(-1),
          reviewStatus: 'rejected' },
        { id: '7', userId: 'u3', createdAt: day(-8),
          reviewStatus: 'approved' },
      ],
    });
    expect(summary.checkins7d).toBe(3);
    expect(summary.checkinsPrior7d).toBe(3);
    expect(summary.members7d).toBe(2);
    expect(summary.photo7d).toBe(1);
    expect(summary.myRank).toBe(2);
    expect(summary.rows[0].userId).toBe('u1');
    expect(summary.rows[0].activeToday).toBe(true);
    expect(summary.rows[0].priorRank).toBeNull();
    expect(summary.rows[1].priorRank).toBe(1);
  });
});

describe('batch81 notification weekly trend', () => {
  it('buckets 4 weeks against prior 4 by kind', () => {
    const summary = summarizeNotificationWeeklyTrend({
      now: NOW,
      notifications: [
        { id: '1', type: 'like', actorId: 'u1', read: false,
          createdAt: day(-1) },
        { id: '2', type: 'comment', actorId: 'u2', read: true,
          createdAt: day(-8) },
        { id: '3', type: 'like', actorId: 'u1', read: true,
          createdAt: day(-35) },
        { id: '4', type: 'challenge_cheer', actorId: null,
          read: false, createdAt: day(-2) },
        { id: '1', type: 'like', actorId: 'u1', read: false,
          createdAt: day(-1) },
        { id: '5', type: 'like', actorId: 'u3', read: false,
          createdAt: day(-70) },
      ],
    });
    expect(summary.total28d).toBe(3);
    expect(summary.prior28d).toBe(1);
    expect(summary.unread28d).toBe(2);
    expect(summary.actors28d).toBe(2);
    expect(summary.weeks[3].count).toBe(2);
    expect(summary.weeks[2].count).toBe(1);
    const like = summary.rows.find((row) => row.kind === 'like');
    expect(like?.count28d).toBe(1);
    expect(like?.prior28d).toBe(1);
    expect(summary.rows.some((row) => row.kind === 'challenge'))
      .toBe(true);
  });
});

describe('batch81 admin metrics', () => {
  it('counts only, null inputs stay null', () => {
    const metrics = summarizeBatch81AdminMetrics({
      now: NOW,
      posts: [
        { id: 'p1', userId: 'u1', body: '#run', createdAt: day(-1) },
        { id: 'p2', userId: 'u2', body: 'plain', createdAt: day(-1) },
      ],
      postBodyKnown: true,
      challenges: [{ id: 'c1' }, { id: 'c2', seed: true }],
      participants: [
        { challengeId: 'c1', userId: 'u1', joinedAt: day(-2) },
        { challengeId: 'c1', userId: 'u2', joinedAt: day(-40) },
        { challengeId: 'c2', userId: 'u3', joinedAt: day(-2) },
      ],
      participantDateKnown: true,
      profiles: [
        { id: 'u1', city: 'Seoul', visibility: 'public' },
        { id: 'u2', city: 'Seoul', visibility: 'public' },
        { id: 'u3', city: 'Busan', visibility: 'private' },
      ],
      profileCityKnown: true,
      rsvps: [
        { eventId: 'e1', userId: 'u1', status: 'going' },
        { eventId: 'e1', userId: 'u2', status: 'going' },
      ],
      follows: [
        { followerId: 'u1', followedId: 'u2', status: 'active',
          createdAt: day(-2) },
        { followerId: 'u2', followedId: 'u1', status: 'active',
          createdAt: day(-40) },
      ],
      followDateKnown: true,
      members: [
        { communityId: 'g1', userId: 'u1', status: 'active',
          joinedAt: day(-2) },
        { communityId: 'g1', userId: 'u3', status: 'active',
          joinedAt: day(-2) },
      ],
      memberDateKnown: true,
      checkins: [
        { id: 'k1', challengeId: 'c1', userId: 'u1',
          createdAt: day(-1), reviewStatus: 'approved' },
        { id: 'k2', challengeId: 'c1', userId: 'u1',
          createdAt: day(-9), reviewStatus: 'rejected' },
      ],
      notifications: [
        { id: 'n1', userId: 'u1', type: 'like', read: false,
          createdAt: day(-1) },
        { id: 'n2', userId: 'u2', type: 'like', read: true,
          createdAt: day(-35) },
      ],
    });
    expect(metrics.hashtagAuthorRankPairs30d).toBe(1);
    expect(metrics.hashtagAuthorRankPosts30d).toBe(1);
    expect(metrics.challengeRegionTrendJoins28d).toBe(1);
    expect(metrics.challengeRegionTrendPrior28d).toBe(1);
    expect(metrics.challengeRegionTrendKinds28d).toBe(1);
    expect(metrics.attendeeFollowTrendLinks28d).toBe(1);
    expect(metrics.attendeeFollowTrendPrior28d).toBe(1);
    expect(metrics.attendeeFollowTrendMeetups28d).toBe(1);
    expect(metrics.memberRegionTrendJoins28d).toBe(1);
    expect(metrics.memberRegionTrendKinds28d).toBe(1);
    expect(metrics.checkinWeeklyRankCheckins7d).toBe(1);
    expect(metrics.checkinWeeklyRankPrior7d).toBe(0);
    expect(metrics.notificationWeeklyTrend28d).toBe(1);
    expect(metrics.notificationWeeklyTrendPrior28d).toBe(1);
    expect(metrics.notificationWeeklyTrendUnread28d).toBe(1);

    const unavailable = summarizeBatch81AdminMetrics({
      now: NOW,
      posts: null, postBodyKnown: false,
      challenges: null, participants: null,
      participantDateKnown: false,
      profiles: null, profileCityKnown: false,
      rsvps: null, follows: null, followDateKnown: false,
      members: null, memberDateKnown: false,
      checkins: null, notifications: null,
    });
    expect(Object.values(unavailable).every((v) => v === null))
      .toBe(true);
  });
});
