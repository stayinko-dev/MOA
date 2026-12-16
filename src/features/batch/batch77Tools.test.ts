import { describe, expect, it } from 'vitest';
import {
  BATCH77_ADMIN_UNAVAILABLE, summarizeBatch77AdminMetrics,
  summarizeChallengeCategoryTrend, summarizeCheerTrend,
  summarizeMemberRegionRank, summarizeMyChallengeMonth,
  summarizePhotoTopicSummary, summarizeReviewTrend,
} from './batch77Tools';

const NOW = new Date('2026-12-16T12:00:00Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86400000).toISOString();
const isoFuture = (daysAhead: number) =>
  new Date(NOW.getTime() + daysAhead * 86400000).toISOString();

describe('summarizePhotoTopicSummary', () => {
  it('ranks photo topics and excludes sample, scheduled, text-only', () => {
    const summary = summarizePhotoTopicSummary({
      now: NOW,
      posts: [
        { id: 'p1', authorId: 'u1', displayName: 'A', createdAt: iso(1),
          topics: ['Food'], imageUrls: ['a', 'b'], likeCount: 2,
          commentCount: 1 },
        { id: 'p2', authorId: 'u2', createdAt: iso(10),
          topics: ['food'], imageUrls: ['c'] },
        { id: 'p3', authorId: 'u3', createdAt: iso(1),
          topics: ['travel'], imageUrls: ['d'], sample: true },
        { id: 'p4', authorId: 'u4', createdAt: iso(1),
          topics: ['travel'], imageUrls: ['e'],
          scheduledAt: isoFuture(1) },
        { id: 'p5', authorId: 'u5', createdAt: iso(2),
          topics: [], imageUrls: ['f'] },
        { id: 'p6', authorId: 'u6', createdAt: iso(2),
          topics: ['food'], imageUrls: [] },
      ],
    });
    expect(summary.photoPosts).toBe(3);
    expect(summary.photos).toBe(4);
    expect(summary.untopiced).toBe(1);
    expect(summary.recent7d).toBe(2);
    expect(summary.rows[0].topic).toBe('food');
    expect(summary.rows[0].photoPosts).toBe(2);
    expect(summary.rows[0].reactions).toBe(3);
    expect(summary.rows[0].multiPhoto).toBe(1);
    expect(summary.rows[0].latestAuthor).toBe('A');
    expect(summary.quiet).toBe(false);
  });

  it('is quiet without photo posts', () => {
    expect(summarizePhotoTopicSummary({ now: NOW, posts: [] }).quiet)
      .toBe(true);
  });
});

describe('summarizeChallengeCategoryTrend', () => {
  it('trends categories and excludes seed and ended', () => {
    const summary = summarizeChallengeCategoryTrend({
      now: NOW,
      challenges: [
        { id: 'c1', title: 'Run', topic: 'fitness',
          startsOn: iso(5), endsOn: isoFuture(10),
          participantCount: 12, joined: true },
        { id: 'c2', title: 'Yoga', topic: 'fitness',
          startsOn: isoFuture(10), endsOn: isoFuture(40),
          participantCount: 3 },
        { id: 'c3', title: 'Swim', topic: 'fitness',
          startsOn: isoFuture(40), endsOn: isoFuture(70) },
        { id: 'c4', title: 'Seed', topic: 'food',
          startsOn: iso(1), endsOn: isoFuture(9), seed: true },
        { id: 'c5', title: 'Old', topic: 'food',
          startsOn: iso(40), endsOn: iso(10) },
      ],
    });
    expect(summary.challenges).toBe(3);
    expect(summary.active).toBe(1);
    expect(summary.next28d).toBe(1);
    expect(summary.following28d).toBe(1);
    expect(summary.joined).toBe(1);
    expect(summary.rows[0].topic).toBe('fitness');
    expect(summary.rows[0].participants).toBe(12);
    expect(summary.rows[0].ending28d).toBe(1);
    expect(summary.rows[0].representativeTitle).toBe('Run');
  });
});

describe('summarizeReviewTrend', () => {
  it('compares four weeks against the prior four', () => {
    const summary = summarizeReviewTrend({
      now: NOW,
      reviews: [
        { id: 'r1', userId: 'u1', rating: 5, body: 'great',
          createdAt: iso(1) },
        { id: 'r2', userId: 'u2', rating: 3, body: '',
          createdAt: iso(9) },
        { id: 'r3', userId: 'u1', rating: 4, body: 'ok',
          createdAt: iso(40) },
        { id: 'r4', userId: 'u3', rating: 5, body: 'old',
          createdAt: iso(70) },
      ],
    });
    expect(summary.reviews28d).toBe(2);
    expect(summary.averageRating28d).toBe(4);
    expect(summary.positiveSharePercent).toBe(50);
    expect(summary.textReviews28d).toBe(1);
    expect(summary.priorReviews28d).toBe(1);
    expect(summary.priorAverageRating).toBe(4);
    expect(summary.direction).toBe('up');
    expect(summary.weeks[3].reviews).toBe(1);
    expect(summary.weeks[2].reviews).toBe(1);
  });
});

describe('summarizeMemberRegionRank', () => {
  it('ranks declared regions with board activity, private unknown', () => {
    const summary = summarizeMemberRegionRank({
      now: NOW,
      members: [
        { userId: 'u1', city: 'Seoul', status: 'active',
          role: 'host', joinedAt: iso(3), mine: true },
        { userId: 'u2', city: 'Seoul', status: 'active' },
        { userId: 'u3', city: 'Busan', status: 'active' },
        { userId: 'u4', city: 'Busan', status: 'active',
          visibility: 'private' },
        { userId: 'u5', city: '', status: 'active' },
        { userId: 'u6', city: 'Seoul', status: 'pending' },
      ],
      posts: [
        { id: 'b1', userId: 'u1', createdAt: iso(2), kind: 'post' },
        { id: 'b2', userId: 'u2', createdAt: iso(2), kind: 'post' },
        { id: 'b3', userId: 'u1', createdAt: iso(2),
          kind: 'announcement' },
        { id: 'b4', userId: 'u3', createdAt: iso(40), kind: 'post' },
      ],
    });
    expect(summary.members).toBe(5);
    expect(summary.known).toBe(3);
    expect(summary.unknown).toBe(2);
    expect(summary.rows[0].region).toBe('Seoul');
    expect(summary.rows[0].members).toBe(2);
    expect(summary.rows[0].activeAuthors28d).toBe(2);
    expect(summary.rows[0].boardPosts28d).toBe(2);
    expect(summary.rows[0].newMembers28d).toBe(1);
    expect(summary.rows[0].managers).toBe(1);
    expect(summary.rows[0].mine).toBe(true);
  });
});

describe('summarizeCheerTrend', () => {
  it('compares cheers and coverage, rejected check-ins excluded', () => {
    const summary = summarizeCheerTrend({
      now: NOW,
      checkins: [
        { id: 'k1', userId: 'u1', createdAt: iso(1), mine: true },
        { id: 'k2', userId: 'u2', createdAt: iso(2) },
        { id: 'k3', userId: 'u3', createdAt: iso(2),
          reviewStatus: 'rejected' },
      ],
      cheers: [
        { id: 'h1', checkinId: 'k1', userId: 'u2', createdAt: iso(1) },
        { id: 'h2', checkinId: 'k2', userId: 'me', createdAt: iso(1),
          mine: true },
        { id: 'h3', checkinId: 'k2', userId: 'u1', createdAt: iso(40) },
      ],
    });
    expect(summary.cheers28d).toBe(2);
    expect(summary.priorCheers28d).toBe(1);
    expect(summary.checkins28d).toBe(2);
    expect(summary.coveragePercent).toBe(100);
    expect(summary.myCheers28d).toBe(1);
    expect(summary.cheersForMe28d).toBe(1);
    expect(summary.direction).toBe('up');
  });
});

describe('summarizeMyChallengeMonth', () => {
  it('summarizes this month against last, rejected excluded', () => {
    const summary = summarizeMyChallengeMonth({
      now: NOW,
      challenges: [
        { id: 'c1', title: 'Run', topic: 'fitness',
          startsOn: '2026-12-01', endsOn: '2026-12-31', totalDays: 31 },
        { id: 'c2', title: 'Seed', topic: 'food',
          startsOn: '2026-12-01', endsOn: '2026-12-31', seed: true },
        { id: 'c3', title: 'Later', topic: 'food',
          startsOn: '2027-02-01', endsOn: '2027-02-28' },
      ],
      checkins: [
        { id: 'k1', challengeId: 'c1', createdAt: iso(1),
          checkinDate: '2026-12-15', photoUrl: 'p' },
        { id: 'k2', challengeId: 'c1', createdAt: iso(2),
          checkinDate: '2026-12-14' },
        { id: 'k3', challengeId: 'c1', createdAt: iso(20),
          checkinDate: '2026-11-26' },
        { id: 'k4', challengeId: 'c1', createdAt: iso(1),
          checkinDate: '2026-12-15', reviewStatus: 'rejected' },
      ],
    });
    expect(summary.challenges).toBe(1);
    expect(summary.checkinsMonth).toBe(2);
    expect(summary.priorCheckins).toBe(1);
    expect(summary.activeDays).toBe(2);
    expect(summary.photoCheckins).toBe(1);
    expect(summary.rows[0].checkinsMonth).toBe(2);
    expect(summary.direction).toBe('up');
  });

  it('is quiet with no rows', () => {
    expect(summarizeMyChallengeMonth({
      now: NOW, challenges: null, checkins: null,
    }).quiet).toBe(true);
  });
});

describe('summarizeBatch77AdminMetrics', () => {
  it('counts only and keeps unreadable inputs null', () => {
    const metrics = summarizeBatch77AdminMetrics({
      now: NOW,
      posts: [
        { id: 'p1', userId: 'u1', createdAt: iso(1) },
        { id: 'p2', userId: 'u2', createdAt: iso(1) },
      ],
      topics: [
        { postId: 'p1', topic: 'food' },
        { postId: 'p2', topic: 'travel' },
      ],
      media: [
        { postId: 'p1', mediaType: 'image' },
        { postId: 'p2', mediaType: 'video' },
      ],
      mediaTypeKnown: true,
      challenges: [
        { id: 'c1', topic: 'fitness', startsOn: iso(2),
          endsOn: isoFuture(10) },
        { id: 'c2', topic: 'food', startsOn: isoFuture(10),
          endsOn: isoFuture(40) },
      ],
      challengeTopicKnown: true,
      reviews: [
        { id: 'r1', userId: 'u1', createdAt: iso(1) },
        { id: 'r2', userId: 'u2', createdAt: iso(40) },
      ],
      members: [
        { communityId: 'g1', userId: 'u1', status: 'active',
          city: 'Seoul' },
        { communityId: 'g1', userId: 'u2', status: 'active',
          city: 'Seoul', visibility: 'private' },
      ],
      memberCityKnown: true,
      cheers: [
        { id: 'h1', userId: 'u1', createdAt: iso(1) },
        { id: 'h2', userId: 'u2', createdAt: iso(40) },
      ],
      checkins: [
        { id: 'k1', challengeId: 'c1', userId: 'u1',
          createdAt: '2026-12-10T00:00:00Z' },
        { id: 'k2', challengeId: 'c1', userId: 'u2',
          createdAt: '2026-12-11T00:00:00Z',
          reviewStatus: 'rejected' },
      ],
    });
    expect(metrics.photoTopicPosts30d).toBe(1);
    expect(metrics.photoTopicKinds30d).toBe(1);
    expect(metrics.challengeCategoryTrendActive).toBe(1);
    expect(metrics.challengeCategoryTrendNext28d).toBe(1);
    expect(metrics.meetupReviewTrend28d).toBe(1);
    expect(metrics.meetupReviewTrendPrior28d).toBe(1);
    expect(metrics.memberRegionRankKnown).toBe(1);
    expect(metrics.cheerTrend28d).toBe(1);
    expect(metrics.myChallengeMonthCheckins).toBe(1);
    expect(metrics.myChallengeMonthMembers).toBe(1);
  });

  it('keeps metrics null when inputs are unreadable', () => {
    const metrics = summarizeBatch77AdminMetrics({
      now: NOW,
      posts: null, topics: null, media: null, mediaTypeKnown: false,
      challenges: null, challengeTopicKnown: false,
      reviews: null, members: null, memberCityKnown: false,
      cheers: null, checkins: null,
    });
    expect(metrics).toEqual(BATCH77_ADMIN_UNAVAILABLE);
  });
});
