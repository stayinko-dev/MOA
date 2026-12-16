import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeBatch84AdminMetrics, summarizeBoardHashtagTrend,
  summarizeChallengeCategoryRegionRank,
  summarizeMyInterestMonth, summarizeMyMeetupWeeklyTrend,
  summarizeParticipantInterestRankTrend,
  summarizeReviewInterestSummary,
} from './batch84Tools';

/**
 * Batch unit 84: my-interest month, challenge category x
 * region ranking, review interest summary, board hashtag
 * trend, participant interest rank trend, my meetup weekly
 * trend. No migration.
 */

const NOW = new Date(2026, 11, 16, 12, 0, 0);
const day = (offset: number) =>
  new Date(NOW.getTime() + offset * 86_400_000).toISOString();

describe('batch84 i18n', () => {
  it('EN/KO batch84 keys match', () => {
    expect(Object.keys(en.batch84Tools).sort())
      .toEqual(Object.keys(ko.batch84Tools).sort());
  });
});

describe('batch84 my interest month', () => {
  it('compares this month with last, excludes sample/seed', () => {
    const summary = summarizeMyInterestMonth({
      now: NOW,
      interests: ['Running', 'Books'],
      posts: [
        { id: 'p1', authorId: 'a1', createdAt: day(-2),
          topics: ['running'], likeCount: 3, commentCount: 2 },
        { id: 'p2', authorId: 'a2', createdAt: day(-40),
          topics: ['running'], likeCount: 1, commentCount: 0 },
        { id: 'p3', authorId: 'a1', createdAt: day(-1),
          topics: ['books'], sample: true },
        { id: 'p4', authorId: 'a1', createdAt: day(-1),
          topics: ['books'], scheduledAt: day(2) },
      ],
      meetups: [
        { id: 'm1', topic: 'running', title: 'Run',
          startsAt: day(3), goingCount: 5 },
        { id: 'm2', topic: 'running', title: 'Seed',
          startsAt: day(4), goingCount: 9, seed: true },
      ],
      challenges: [
        { id: 'c1', topic: 'books', startsOn: day(-10),
          endsOn: day(10) },
      ],
      groups: [
        { id: 'g1', topic: 'running' },
        { id: 'g2', topic: 'books', status: 'archived' },
      ],
    });
    expect(summary.posts).toBe(1);
    expect(summary.priorPosts).toBe(1);
    expect(summary.meetups).toBe(1);
    expect(summary.challenges).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      interest: 'running', posts: 1, priorPosts: 1,
      reactions: 5, authors: 1, meetups: 1, going: 5,
      groups: 1, nextMeetupId: 'm1',
    });
    expect(summary.quiet).toBe(false);
  });
});

describe('batch84 challenge category region ranking', () => {
  it('ranks joins with prior rank, unknown city stays unknown', () => {
    const summary = summarizeChallengeCategoryRegionRank({
      now: NOW,
      challenges: [
        { id: 'c1', title: 'Run daily', topic: 'Running' },
        { id: 'c2', title: 'Read daily', topic: 'Books' },
        { id: 'c3', title: 'Seed', topic: 'Running', seed: true },
      ],
      participants: [
        { challengeId: 'c1', userId: 'u1', joinedAt: day(-2) },
        { challengeId: 'c1', userId: 'u2', joinedAt: day(-3) },
        { challengeId: 'c2', userId: 'u3', joinedAt: day(-2) },
        { challengeId: 'c2', userId: 'u4', joinedAt: day(-40) },
        { challengeId: 'c2', userId: 'u5', joinedAt: day(-41) },
        { challengeId: 'c1', userId: 'u6', joinedAt: day(-1) },
        { challengeId: 'c3', userId: 'u7', joinedAt: day(-1) },
        { challengeId: 'c1', userId: 'u8', joinedAt: '' },
      ],
      cities: { u1: 'Seoul', u2: 'Seoul', u3: 'Busan',
        u4: 'Busan', u5: 'Busan' },
      myCity: 'Seoul',
    });
    expect(summary.joins).toBe(3);
    expect(summary.priorJoins).toBe(2);
    expect(summary.unknown).toBe(1);
    expect(summary.unknownDates).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      category: 'running', region: 'Seoul', rank: 1,
      priorRank: null, movement: 'new', joins: 2, mine: true,
      representativeChallengeId: 'c1',
    });
    expect(summary.rows[1]).toMatchObject({
      category: 'books', rank: 2, priorRank: 1,
      movement: 'down',
    });
  });
});

describe('batch84 review interest summary', () => {
  it('aggregates declared interests, unknown stays unknown', () => {
    const summary = summarizeReviewInterestSummary({
      reviews: [
        { id: 'r1', userId: 'u1', rating: 5 },
        { id: 'r2', userId: 'u2', rating: 3 },
        { id: 'r3', userId: 'u3', rating: 4 },
      ],
      interests: { u1: ['Running', 'Books'], u2: ['running'] },
      myInterests: ['books'],
    });
    expect(summary.reviews).toBe(3);
    expect(summary.knownReviews).toBe(2);
    expect(summary.unknownReviews).toBe(1);
    expect(summary.averageRating).toBe(4);
    expect(summary.rows[0]).toMatchObject({
      interest: 'running', reviews: 2, authors: 2,
      averageRating: 4, positive: 1,
    });
    expect(summary.rows[1]).toMatchObject({
      interest: 'books', mine: true,
    });
  });
});

describe('batch84 board hashtag trend', () => {
  it('compares 28d windows, excludes announcements/markers', () => {
    const summary = summarizeBoardHashtagTrend({
      now: NOW,
      posts: [
        { id: 'p1', userId: 'u1', body: 'morning #Run #MOAnotice',
          createdAt: day(-2), kind: 'post', photoUrl: 'x' },
        { id: 'p2', userId: 'u2', body: 'again #run',
          createdAt: day(-3), kind: 'post' },
        { id: 'p3', userId: 'u1', body: 'old #run #books',
          createdAt: day(-40), kind: 'post' },
        { id: 'p4', userId: 'u3', body: 'notice #run',
          createdAt: day(-1), kind: 'announcement' },
      ],
    });
    expect(summary.taggedRecent).toBe(2);
    expect(summary.taggedPrior).toBe(1);
    expect(summary.kinds).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      tag: 'Run', recent: 2, prior: 1, direction: 'up',
      authors: 2, photoPosts: 1, latestPostId: 'p1',
    });
  });
});

describe('batch84 participant interest rank trend', () => {
  it('ranks 14d check-ins, rejected never counts', () => {
    const summary = summarizeParticipantInterestRankTrend({
      now: NOW,
      participants: [
        { userId: 'u1', progress: 80, completed: false, mine: true },
        { userId: 'u2', progress: 40, completed: true, mine: false },
        { userId: 'u3', progress: 10, completed: false, mine: false },
      ],
      interests: { u1: ['Running'], u2: ['Books'] },
      checkins: [
        { id: 'k1', userId: 'u1', createdAt: day(-1) },
        { id: 'k2', userId: 'u1', createdAt: day(-2) },
        { id: 'k3', userId: 'u2', createdAt: day(-1) },
        { id: 'k4', userId: 'u2', createdAt: day(-20) },
        { id: 'k5', userId: 'u2', createdAt: day(-21) },
        { id: 'k6', userId: 'u1', createdAt: day(-1),
          reviewStatus: 'rejected' },
        { id: 'k7', userId: 'u3', createdAt: day(-1) },
      ],
    });
    expect(summary.checkins).toBe(4);
    expect(summary.priorCheckins).toBe(2);
    expect(summary.knownCheckins).toBe(3);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      interest: 'running', rank: 1, priorRank: null,
      movement: 'new', checkins: 2, mine: true,
      averageProgress: 80,
    });
    expect(summary.rows[1]).toMatchObject({
      interest: 'books', rank: 2, priorRank: 1,
      movement: 'down', completed: 1,
    });
  });
});

describe('batch84 my meetup weekly trend', () => {
  it('buckets past weeks and upcoming, null stays quiet', () => {
    const meetup = {
      title: 'Meetup', communityId: 'g1', hosting: false,
    };
    const summary = summarizeMyMeetupWeeklyTrend({
      now: NOW,
      meetups: [
        { ...meetup, id: 'm1', startsAt: day(-2), myStatus: 'going' },
        { ...meetup, id: 'm2', startsAt: day(-9), myStatus: 'going',
          communityId: 'g2', hosting: true },
        { ...meetup, id: 'm3', startsAt: day(-40), myStatus: 'going' },
        { ...meetup, id: 'm4', startsAt: day(3), myStatus: 'going' },
        { ...meetup, id: 'm5', startsAt: day(2),
          myStatus: 'waitlisted' },
        { ...meetup, id: 'm6', startsAt: day(-1), myStatus: 'going',
          seed: true },
      ],
    });
    expect(summary.going28d).toBe(2);
    expect(summary.priorGoing28d).toBe(1);
    expect(summary.hosting28d).toBe(1);
    expect(summary.groups28d).toBe(2);
    expect(summary.upcoming7d).toBe(1);
    expect(summary.waitlistedUpcoming).toBe(1);
    expect(summary.weeks[0].going).toBe(1);
    expect(summary.weeks[1].going).toBe(1);
    expect(summarizeMyMeetupWeeklyTrend({ meetups: null }).quiet)
      .toBe(true);
  });
});

describe('batch84 admin metrics', () => {
  it('counts only, null inputs stay null', () => {
    const metrics = summarizeBatch84AdminMetrics({
      now: NOW,
      posts: [
        { id: 'p1', userId: 'u1', createdAt: day(-2) },
        { id: 'p2', userId: 'u2', createdAt: day(-40) },
      ],
      postTopics: [{ postId: 'p1', topic: 'Running' }],
      challenges: [{ id: 'c1', topic: 'Running', seed: false }],
      challengeTopicKnown: true,
      participants: [
        { challengeId: 'c1', userId: 'u1', joinedAt: day(-2) },
      ],
      profiles: [
        { id: 'u1', city: 'Seoul', interests: ['Running'],
          visibility: 'public' },
        { id: 'u9', city: 'Busan', interests: ['Books'],
          visibility: 'private' },
      ],
      profileCityKnown: true,
      profileInterestsKnown: true,
      reviews: [{ id: 'r1', userId: 'u1', createdAt: day(-3) }],
      boardPosts: [
        { id: 'b1', userId: 'u1', body: '#run today',
          createdAt: day(-2), kind: 'post' },
      ],
      checkins: [
        { id: 'k1', userId: 'u1', createdAt: day(-1),
          reviewStatus: 'approved' },
      ],
      events: [
        { id: 'e1', startsAt: day(-2), seed: false },
        { id: 'e2', startsAt: day(-40), seed: false },
      ],
      rsvps: [
        { eventId: 'e1', userId: 'u1', status: 'going' },
        { eventId: 'e2', userId: 'u1', status: 'going' },
      ],
    });
    expect(metrics.interestMonthPosts).toBe(1);
    expect(metrics.interestMonthKinds).toBe(1);
    expect(metrics.challengeCategoryRegionJoins28d).toBe(1);
    expect(metrics.challengeCategoryRegionPairs28d).toBe(1);
    expect(metrics.reviewInterestKinds90d).toBe(1);
    expect(metrics.boardHashtagTrend28d).toBe(1);
    expect(metrics.boardHashtagTrendTags28d).toBe(1);
    expect(metrics.participantInterestRankTrendCheckins14d).toBe(1);
    expect(metrics.myMeetupWeeklyTrendGoing28d).toBe(1);
    expect(metrics.myMeetupWeeklyTrendPrior28d).toBe(1);
    expect(metrics.myMeetupWeeklyTrendMembers28d).toBe(1);

    const unavailable = summarizeBatch84AdminMetrics({
      now: NOW, posts: null, postTopics: null, challenges: null,
      challengeTopicKnown: false, participants: null,
      profiles: null, profileCityKnown: false,
      profileInterestsKnown: false, reviews: null,
      boardPosts: null, checkins: null, events: null, rsvps: null,
    });
    expect(Object.values(unavailable).every((v) => v === null))
      .toBe(true);
  });
});
