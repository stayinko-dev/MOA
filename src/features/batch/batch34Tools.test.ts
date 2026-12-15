import { describe, expect, it } from 'vitest';
import {
  buildChallengeSeason, buildGroupMonthlyRecap, filterReviews,
  summarizeBatch34AdminMetrics, summarizeReviewInsights,
  type ReviewItem,
} from './batch34Tools';

const reviews: ReviewItem[] = [
  {
    id: 'r1', eventTitle: 'Morning Run', rating: 5,
    body: 'Great pace', createdAt: '2026-12-10T10:00:00',
    authorName: 'Ana',
  },
  {
    id: 'r2', eventTitle: 'Morning Run', rating: 4,
    body: '', createdAt: '2026-12-12T10:00:00', authorName: 'Ben',
  },
  {
    id: 'r3', eventTitle: 'Book Club', rating: 2,
    body: 'Too crowded', createdAt: '2026-11-20T10:00:00',
    authorName: 'Ana',
  },
];

describe('filterReviews', () => {
  it('searches title, body, and author case-insensitively', () => {
    expect(filterReviews(reviews, { query: 'run' }).map((r) => r.id))
      .toEqual(['r2', 'r1']);
    expect(filterReviews(reviews, { query: 'CROWDED' }).map((r) => r.id))
      .toEqual(['r3']);
    expect(filterReviews(reviews, { query: 'ana' }).map((r) => r.id))
      .toEqual(['r1', 'r3']);
  });

  it('filters by rating and text, sorts three ways', () => {
    expect(filterReviews(reviews, { filter: 'five' }).map((r) => r.id))
      .toEqual(['r1']);
    expect(filterReviews(reviews, { filter: 'positive' }).map((r) => r.id))
      .toEqual(['r2', 'r1']);
    expect(filterReviews(reviews, { filter: 'withText' }).map((r) => r.id))
      .toEqual(['r1', 'r3']);
    expect(filterReviews(reviews, { sort: 'highest' }).map((r) => r.id))
      .toEqual(['r1', 'r2', 'r3']);
    expect(filterReviews(reviews, { sort: 'lowest' }).map((r) => r.id))
      .toEqual(['r3', 'r2', 'r1']);
  });

  it('does not mutate the input', () => {
    const copy = [...reviews];
    filterReviews(reviews, { sort: 'lowest' });
    expect(reviews).toEqual(copy);
  });
});

describe('summarizeReviewInsights', () => {
  it('counts positive rate, text, this month, top meetup', () => {
    const insights = summarizeReviewInsights(
      reviews, new Date(2026, 11, 16));
    expect(insights).toEqual({
      total: 3,
      positiveRate: 67,
      withText: 2,
      thisMonth: 2,
      topMeetup: { title: 'Morning Run', count: 2 },
    });
  });

  it('keeps the rate null when empty', () => {
    expect(summarizeReviewInsights([]).positiveRate).toBeNull();
    expect(summarizeReviewInsights([]).topMeetup).toBeNull();
  });
});

describe('buildGroupMonthlyRecap', () => {
  const now = new Date(2026, 11, 16);
  const recap = buildGroupMonthlyRecap({
    posts: [
      {
        userId: 'u1', createdAt: '2026-12-02T10:00:00',
        kind: 'post', category: 'photo', photoUrl: 'x.jpg',
      },
      {
        userId: 'u2', createdAt: '2026-12-03T10:00:00',
        kind: 'post', category: 'photo', photoUrl: null,
      },
      {
        userId: 'u1', createdAt: '2026-12-04T10:00:00',
        kind: 'announcement', category: 'general', photoUrl: null,
      },
      {
        userId: 'u1', createdAt: '2026-11-05T10:00:00',
        kind: 'post', category: 'general', photoUrl: null,
      },
    ],
    meetups: [
      { startsAt: '2026-12-06T10:00:00', goingCount: 8 },
      { startsAt: '2026-12-20T10:00:00', goingCount: 5, seed: true },
      { startsAt: '2026-11-06T10:00:00', goingCount: 6 },
    ],
    members: [
      { status: 'active', joinedAt: '2026-12-01T10:00:00' },
      { status: 'pending', joinedAt: '2026-12-02T10:00:00' },
      { status: 'active', joinedAt: '2026-11-01T10:00:00' },
    ],
    now,
  });

  it('recaps this month against last month', () => {
    expect(recap.current).toMatchObject({
      monthKey: '2026-12', posts: 2, announcements: 1,
      photoPosts: 1, authors: 2, meetups: 1, goingTotal: 8,
      newMembers: 1, quiet: false,
    });
    expect(recap.current.topCategory)
      .toEqual({ category: 'photo', count: 2 });
    expect(recap.previous).toMatchObject({
      monthKey: '2026-11', posts: 1, meetups: 1, newMembers: 1,
    });
    expect(recap.postsDelta).toBe(1);
    expect(recap.meetupsDelta).toBe(0);
  });

  it('says quiet instead of inventing activity', () => {
    const empty = buildGroupMonthlyRecap({
      posts: null, meetups: null, members: null, now,
    });
    expect(empty.current.quiet).toBe(true);
    expect(empty.current.topCategory).toBeNull();
  });
});

describe('buildChallengeSeason', () => {
  const challenges = [
    {
      id: 'c1', title: 'Run Nov', topic: 'Running',
      startsOn: '2026-11-01', endsOn: '2026-11-30',
      participantCount: 10,
    },
    {
      id: 'c2', title: 'Run Dec', topic: 'Running',
      startsOn: '2026-12-01', endsOn: '2026-12-31',
      participantCount: 12,
    },
    {
      id: 'c3', title: 'Run Jan', topic: 'Running',
      startsOn: '2027-01-05', endsOn: '2027-02-03',
      participantCount: 3,
    },
    {
      id: 'seed1', title: 'Seed', topic: 'Running',
      startsOn: '2026-10-01', endsOn: '2026-10-31',
      participantCount: 99, seed: true,
    },
    {
      id: 'b1', title: 'Books', topic: 'Books',
      startsOn: '2026-12-01', endsOn: '2026-12-31',
      participantCount: 4,
    },
  ];

  it('derives season, cohort, active day, and next cohort', () => {
    const season = buildChallengeSeason({
      challenge: challenges[1], challenges,
      now: new Date(2026, 11, 16),
    });
    expect(season).toMatchObject({
      seasonKey: '2026-12', year: 2026, month: 12,
      cohort: 2, cohortTotal: 3, phase: 'active',
      dayOfRun: 16, totalDays: 31,
    });
    expect(season?.nextCohort).toEqual({
      id: 'c3', title: 'Run Jan', startsOn: '2027-01-05',
      participantCount: 3,
    });
  });

  it('handles upcoming and ended phases', () => {
    const upcoming = buildChallengeSeason({
      challenge: challenges[2], challenges,
      now: new Date(2026, 11, 16),
    });
    expect(upcoming).toMatchObject({
      phase: 'upcoming', daysAway: 20, dayOfRun: null,
      nextCohort: null,
    });
    const ended = buildChallengeSeason({
      challenge: challenges[0], challenges,
      now: new Date(2026, 11, 16),
    });
    expect(ended).toMatchObject({ phase: 'ended', daysAway: 16 });
  });

  it('returns null for unparseable dates', () => {
    expect(buildChallengeSeason({
      challenge: { ...challenges[0], startsOn: 'soon' },
      challenges,
    })).toBeNull();
  });
});

describe('summarizeBatch34AdminMetrics', () => {
  it('aggregates counts only', () => {
    const metrics = summarizeBatch34AdminMetrics({
      reviews90d: [
        { rating: 5, hasText: true },
        { rating: 4, hasText: false },
        { rating: 2, hasText: true },
      ],
      boardPostsMonth: [
        { communityId: 'g1' }, { communityId: 'g1' },
        { communityId: 'g2' },
      ],
      newGroupMembersMonth: 7,
      challenges: [
        { topic: 'Running', startsOn: '2026-12-01' },
        { topic: 'Running', startsOn: '2027-01-05' },
        { topic: 'Books', startsOn: '2026-12-10' },
      ],
      now: new Date(2026, 11, 16),
    });
    expect(metrics).toEqual({
      reviewInsights90d: 3,
      reviewPositive90d: 2,
      reviewWithText90d: 2,
      recapActiveGroupsMonth: 2,
      recapBoardPostsMonth: 3,
      recapNewGroupMembersMonth: 7,
      seasonChallengesMonth: 2,
      seasonChallengesNextMonth: 1,
      seasonTopicsWithCohorts: 1,
    });
  });

  it('keeps unreadable inputs null, never a fake 0', () => {
    const metrics = summarizeBatch34AdminMetrics({
      reviews90d: null, boardPostsMonth: null,
      newGroupMembersMonth: null, challenges: null,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
