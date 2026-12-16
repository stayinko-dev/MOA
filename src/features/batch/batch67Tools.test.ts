import { describe, expect, it } from 'vitest';
import {
  summarizeAuthorActivity, summarizeBatch67AdminMetrics,
  summarizeMeetupRegionRank, summarizeMemberRoles,
  summarizeMyInterestActivity, summarizeParticipantFollowPicks,
  summarizeReviewRatingTrend,
} from './batch67Tools';

const NOW = new Date('2026-12-16T12:00:00');
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString();
const daysAhead = (days: number) =>
  new Date(NOW.getTime() + days * 86_400_000).toISOString();

describe('batch67 author activity', () => {
  it('ranks authors and excludes sample and scheduled posts', () => {
    const summary = summarizeAuthorActivity({
      now: NOW,
      posts: [
        { id: '1', authorId: 'a', displayName: 'A', createdAt: daysAgo(1), likeCount: 3, commentCount: 1, topics: ['Books'], imageCount: 1, mine: false, sample: false },
        { id: '2', authorId: 'a', displayName: 'A', createdAt: daysAgo(10), likeCount: 1, commentCount: 0, topics: ['Books', 'Cafes'], imageCount: 0, mine: false, sample: false },
        { id: '3', authorId: 'b', displayName: 'B', createdAt: daysAgo(2), likeCount: 9, commentCount: 9, topics: [], imageCount: 0, mine: true, sample: false },
        { id: '4', authorId: 'c', displayName: 'C', createdAt: daysAgo(40), likeCount: 0, commentCount: 0, topics: [], imageCount: 0, mine: false, sample: false },
        { id: '5', authorId: 'd', displayName: 'D', createdAt: daysAgo(1), likeCount: 0, commentCount: 0, topics: [], imageCount: 0, mine: false, sample: true },
        { id: '6', authorId: 'e', displayName: 'E', createdAt: daysAgo(1), likeCount: 0, commentCount: 0, topics: [], imageCount: 0, mine: false, sample: false, scheduledAt: daysAhead(1) },
      ],
    });
    expect(summary.authors).toBe(2);
    expect(summary.posts30d).toBe(3);
    expect(summary.postsPrev30d).toBe(1);
    expect(summary.rows[0].authorId).toBe('a');
    expect(summary.rows[0].topics).toEqual(['Books', 'Cafes']);
    expect(summary.topSharePercent).toBe(67);
    expect(summary.photoPosts30d).toBe(1);
  });
});

describe('batch67 meetup region rank', () => {
  it('groups upcoming meetups by place region and counts unlocated', () => {
    const summary = summarizeMeetupRegionRank({
      now: NOW,
      meetups: [
        { id: '1', topic: 'Books', startsAt: daysAhead(2), location: '서울 마포구 연남동', goingCount: 5, priceKrw: 0, sample: false },
        { id: '2', topic: 'Running', startsAt: daysAhead(20), location: '서울 강남구', goingCount: 3, priceKrw: 10000, sample: false },
        { id: '3', topic: 'Books', startsAt: daysAhead(3), location: '부산 해운대구', goingCount: 2, priceKrw: 0, sample: false },
        { id: '4', topic: 'Books', startsAt: daysAhead(3), location: null, goingCount: 2, priceKrw: 0, sample: false },
        { id: '5', topic: 'Books', startsAt: daysAgo(1), location: '서울 마포구', goingCount: 2, priceKrw: 0, sample: false },
        { id: '6', topic: 'Books', startsAt: daysAhead(3), location: '서울 마포구', goingCount: 2, priceKrw: 0, sample: true },
      ],
    });
    expect(summary.regions).toBe(2);
    expect(summary.located).toBe(3);
    expect(summary.unlocated).toBe(1);
    expect(summary.rows[0].meetups).toBe(2);
    expect(summary.rows[0].going).toBe(8);
    expect(summary.rows[0].topics).toBe(2);
  });
});

describe('batch67 review rating trend', () => {
  it('compares recent and previous 30 days', () => {
    const summary = summarizeReviewRatingTrend({
      now: NOW,
      reviews: [
        { id: '1', rating: 5, body: 'great', createdAt: daysAgo(2) },
        { id: '2', rating: 4, body: '', createdAt: daysAgo(5) },
        { id: '3', rating: 2, body: 'meh', createdAt: daysAgo(40) },
        { id: '4', rating: 3, body: '', createdAt: daysAgo(50) },
        { id: '5', rating: 5, body: 'old', createdAt: daysAgo(90) },
        { id: '6', rating: 9, body: 'bad', createdAt: daysAgo(1) },
      ],
    });
    expect(summary.total).toBe(5);
    expect(summary.recent30d.average).toBe(4.5);
    expect(summary.prev30d.average).toBe(2.5);
    expect(summary.delta).toBe(2);
    expect(summary.direction).toBe('up');
    expect(summary.distribution[0]).toEqual({ rating: 5, count: 2 });
  });

  it('keeps delta unknown without both periods', () => {
    const summary = summarizeReviewRatingTrend({
      now: NOW,
      reviews: [
        { id: '1', rating: 5, body: '', createdAt: daysAgo(2) },
      ],
    });
    expect(summary.delta).toBeNull();
    expect(summary.direction).toBe('unknown');
  });
});

describe('batch67 member roles', () => {
  it('counts active roles separately from pending', () => {
    const summary = summarizeMemberRoles({
      now: NOW,
      members: [
        { userId: '1', role: 'host', status: 'active', mine: true, joinedAt: daysAgo(100) },
        { userId: '2', role: 'moderator', status: 'active', joinedAt: daysAgo(5) },
        { userId: '3', role: 'member', status: 'active', joinedAt: daysAgo(3) },
        { userId: '4', role: 'member', status: 'active' },
        { userId: '5', role: 'member', status: 'pending' },
        { userId: '6', role: 'member', status: 'rejected' },
        { userId: '3', role: 'host', status: 'active' },
      ],
    });
    expect(summary.active).toBe(4);
    expect(summary.managers).toBe(2);
    expect(summary.pending).toBe(1);
    expect(summary.membersPerManager).toBe(2);
    expect(summary.myRole).toBe('host');
    expect(summary.newActive30d).toBe(2);
  });
});

describe('batch67 participant follow picks', () => {
  it('excludes me and already-followed, shared interests first', () => {
    const summary = summarizeParticipantFollowPicks({
      participants: [
        { userId: 'me', displayName: 'Me', checkinCount: 9, streak: 9, completed: true, mine: true, isCreator: false, interests: ['Books'] },
        { userId: 'a', displayName: 'A', checkinCount: 2, streak: 1, completed: false, mine: false, isCreator: false, interests: ['Books', 'Running'] },
        { userId: 'b', displayName: 'B', checkinCount: 8, streak: 8, completed: true, mine: false, isCreator: true, interests: [] },
        { userId: 'c', displayName: 'C', checkinCount: 5, streak: 5, completed: false, mine: false, isCreator: false, interests: ['Books'] },
      ],
      followingIds: ['c'],
      myInterests: ['books'],
    });
    expect(summary.participants).toBe(3);
    expect(summary.alreadyFollowing).toBe(1);
    expect(summary.rows[0].userId).toBe('a');
    expect(summary.rows[0].sharedInterests).toEqual(['Books']);
    expect(summary.withShared).toBe(1);
  });
});

describe('batch67 my interest activity', () => {
  it('matches my posts to declared interests and lists quiet ones', () => {
    const summary = summarizeMyInterestActivity({
      now: NOW,
      interests: ['Books', 'Running', 'Cooking'],
      posts: [
        { id: '1', createdAt: daysAgo(1), likeCount: 2, commentCount: 1, topics: ['books'], imageCount: 1 },
        { id: '2', createdAt: daysAgo(40), likeCount: 0, commentCount: 0, topics: ['Books', 'Running'], imageCount: 0 },
        { id: '3', createdAt: daysAgo(2), likeCount: 1, commentCount: 0, topics: ['Movies'], imageCount: 0 },
      ],
    });
    expect(summary.activeInterests).toBe(2);
    expect(summary.quietInterests).toEqual(['Cooking']);
    expect(summary.postsWithInterest).toBe(2);
    expect(summary.rows[0].interest).toBe('Books');
    expect(summary.rows[0].posts).toBe(2);
    expect(summary.rows[0].posts30d).toBe(1);
  });
});

describe('batch67 admin metrics', () => {
  it('aggregates counts only and keeps unreadable inputs null', () => {
    const metrics = summarizeBatch67AdminMetrics({
      now: NOW,
      posts: [
        { id: 'p1', userId: 'a', createdAt: daysAgo(1) },
        { id: 'p2', userId: 'b', createdAt: daysAgo(2) },
        { id: 'p3', userId: 'a', createdAt: daysAgo(40) },
      ],
      likes: [{ postId: 'p1', createdAt: daysAgo(1) }],
      comments: [{ postId: 'p2', createdAt: daysAgo(1) }],
      events: [
        { id: 'e1', startsAt: daysAhead(2), location: '서울 마포구', seed: false },
        { id: 'e2', startsAt: daysAhead(3), location: null, seed: false },
        { id: 'e3', startsAt: daysAhead(3), location: '부산', seed: true },
      ],
      eventLocationKnown: true,
      rsvps: [
        { eventId: 'e1', userId: 'a', status: 'going' },
        { eventId: 'e1', userId: 'a', status: 'going' },
        { eventId: 'e2', userId: 'b', status: 'going' },
      ],
      reviews: [
        { eventId: 'e0', rating: 5, createdAt: daysAgo(5) },
        { eventId: 'e0', rating: 3, createdAt: daysAgo(10) },
      ],
      memberships: [
        { communityId: 'g1', userId: 'a', role: 'host', status: 'active' },
        { communityId: 'g1', userId: 'b', role: 'member', status: 'active' },
        { communityId: 'g1', userId: 'c', role: 'member', status: 'pending' },
      ],
      membershipRoleKnown: true,
      participants: [
        { challengeId: 'c1', userId: 'a' },
        { challengeId: 'c1', userId: 'b' },
        { challengeId: 'c1', userId: 'c' },
      ],
      follows: [
        { followerId: 'a', followedId: 'b', status: 'active' },
        { followerId: 'a', followedId: 'x', status: 'active' },
      ],
      profiles: [
        { id: 'a', interests: ['Books'], visibility: 'public' },
        { id: 'b', interests: ['Running'], visibility: 'private' },
      ],
      profileInterestKnown: true,
      postTopics: [
        { postId: 'p1', topic: 'Books' },
        { postId: 'p2', topic: 'Books' },
      ],
    });
    expect(metrics.authorPosts30d).toBe(2);
    expect(metrics.authorActive30d).toBe(2);
    expect(metrics.authorReactions30d).toBe(2);
    expect(metrics.regionRankMeetupsUpcoming).toBe(1);
    expect(metrics.regionRankGoingUpcoming).toBe(2);
    expect(metrics.reviewTrendAverage90d).toBe(4);
    expect(metrics.memberRoleManagers).toBe(1);
    expect(metrics.participantFollowPairs).toBe(6);
    expect(metrics.participantFollowFollowingPairs).toBe(1);
    expect(metrics.myInterestMembers).toBe(1);
    expect(metrics.myInterestPosts30d).toBe(1);
  });

  it('returns nulls when inputs are unreadable', () => {
    const metrics = summarizeBatch67AdminMetrics({
      now: NOW,
      posts: null, likes: null, comments: null, events: null,
      eventLocationKnown: false, rsvps: null, reviews: null,
      memberships: null, membershipRoleKnown: false,
      participants: null, follows: null, profiles: null,
      profileInterestKnown: false, postTopics: null,
    });
    expect(Object.values(metrics).every((v) => v === null)).toBe(true);
  });
});
