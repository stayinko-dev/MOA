import { describe, expect, it } from 'vitest';
import {
  buildGroupActivitySignals, challengeDaysLeft, closingSoonChallenges,
  groupActivityScore, groupsWithFreshPosts, isChallengeClosingSoon,
  rankActiveGroups, rankPopularChallenges, sortChallengesBySignal,
  sortGroupsByActivity, sortReviewCollection, summarizeBatch3AdminMetrics,
  summarizeReviewCollection,
  type ChallengeSignalLike, type GroupActivityLike,
  type ReviewCollectionItem,
} from './batch3Tools';

const review = (
  id: string, rating: number, createdAt: string,
  overrides: Partial<ReviewCollectionItem> = {},
): ReviewCollectionItem => ({
  id, eventId: `e-${id}`, eventTitle: `Meetup ${id}`,
  eventStartsAt: '2026-12-10T10:00:00Z', rating, body: '',
  createdAt, authorName: '', authorUsername: '', ...overrides,
});

describe('review collection', () => {
  it('sorts newest first and drops invalid ratings', () => {
    const items = [
      review('a', 5, '2026-12-12T00:00:00Z'),
      review('b', 9, '2026-12-14T00:00:00Z'),
      review('c', 4, '2026-12-13T00:00:00Z'),
      review('d', 3, 'not-a-date'),
    ];
    expect(sortReviewCollection(items).map((i) => i.id)).toEqual(['c', 'a', 'd']);
  });

  it('summarizes count, average, five stars, bodies, and meetups', () => {
    const items = [
      review('a', 5, '2026-12-12T00:00:00Z', { body: 'Great', eventId: 'e1' }),
      review('b', 4, '2026-12-13T00:00:00Z', { eventId: 'e1' }),
      review('c', 5, '2026-12-14T00:00:00Z', { body: '  ', eventId: 'e2' }),
    ];
    expect(summarizeReviewCollection(items)).toEqual({
      count: 3, average: 4.7, fiveStar: 2, withBody: 1, meetups: 2,
    });
    expect(summarizeReviewCollection([])).toEqual({
      count: 0, average: null, fiveStar: 0, withBody: 0, meetups: 0,
    });
  });
});

const group = (
  id: string, overrides: Partial<GroupActivityLike> = {},
): GroupActivityLike => ({
  id, memberCount: null, upcomingCount: 0, pastCount: 0,
  nextStartsAt: null, member: false, sample: false,
  status: 'active', ...overrides,
});

describe('group activity', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  const signals = buildGroupActivitySignals([
    { communityId: 'g1', createdAt: '2026-12-15T09:00:00Z' },
    { communityId: 'g1', createdAt: '2026-12-10T09:00:00Z' },
    { communityId: 'g1', createdAt: '2026-11-20T09:00:00Z' },
    { communityId: 'g2', createdAt: '2026-12-01T09:00:00Z' },
    { communityId: '', createdAt: '2026-12-15T09:00:00Z' },
    { communityId: 'g3', createdAt: 'junk' },
  ], now);

  it('builds 7-day signals and latest post per group', () => {
    expect(signals.g1).toEqual({
      posts7d: 2, latestPostAt: '2026-12-15T09:00:00Z',
    });
    expect(signals.g2.posts7d).toBe(0);
    expect(signals.g3).toBeUndefined();
  });

  it('scores upcoming meetups and fresh posts above quiet groups', () => {
    const busy = group('g1', { upcomingCount: 2 });
    const quiet = group('g9');
    expect(groupActivityScore(busy, signals.g1)).toBeGreaterThan(0);
    expect(groupActivityScore(quiet, undefined)).toBe(0);
  });

  it('recommends busy unjoined groups and skips sample/seed/joined', () => {
    const groups = [
      group('g1', { upcomingCount: 1 }),
      group('g2', { upcomingCount: 3 }),
      group('g3', { upcomingCount: 5, member: true }),
      group('g4', { upcomingCount: 5, seed: true }),
      group('g5', { upcomingCount: 5, status: 'archived' }),
      group('g6'),
    ];
    const picks = rankActiveGroups(groups, signals);
    expect(picks.map((p) => p.group.id)).toEqual(['g2', 'g1']);
    expect(picks[1].posts7d).toBe(2);
  });

  it('lists groups with fresh posts newest first', () => {
    const fresh = buildGroupActivitySignals([
      { communityId: 'g1', createdAt: '2026-12-14T09:00:00Z' },
      { communityId: 'g2', createdAt: '2026-12-15T09:00:00Z' },
      { communityId: 'g3', createdAt: '2026-11-01T09:00:00Z' },
    ], now);
    const list = groupsWithFreshPosts(
      [group('g1', { member: true }), group('g2', { member: true }), group('g3')],
      fresh,
    );
    expect(list.map((entry) => entry.group.id)).toEqual(['g2', 'g1']);
  });

  it('sorts by activity or freshness, default keeps order', () => {
    const groups = [
      group('g6'),
      group('g2', { upcomingCount: 3 }),
      group('g1', { upcomingCount: 1 }),
    ];
    expect(sortGroupsByActivity(groups, signals, 'default')).toBe(groups);
    expect(sortGroupsByActivity(groups, signals, 'active').map((g) => g.id))
      .toEqual(['g2', 'g1', 'g6']);
    expect(sortGroupsByActivity(groups, signals, 'fresh').map((g) => g.id))
      .toEqual(['g1', 'g2', 'g6']);
  });
});

const challenge = (
  id: string, overrides: Partial<ChallengeSignalLike> = {},
): ChallengeSignalLike => ({
  id, startsOn: '2026-12-01', endsOn: '2026-12-31', phase: 'active',
  participantCount: 0, joined: false, ...overrides,
});

describe('challenge recommendation signals', () => {
  const today = '2026-12-15';

  it('counts days left and flags closing soon within 3 days', () => {
    expect(challengeDaysLeft('2026-12-18', today)).toBe(3);
    expect(challengeDaysLeft('2026-12-14', today)).toBe(-1);
    expect(challengeDaysLeft('junk', today)).toBeNull();
    expect(isChallengeClosingSoon(challenge('a', { endsOn: '2026-12-15' }), today))
      .toBe(true);
    expect(isChallengeClosingSoon(challenge('b', { endsOn: '2026-12-19' }), today))
      .toBe(false);
    expect(isChallengeClosingSoon(
      challenge('c', { endsOn: '2026-12-16', phase: 'ended' }), today,
    )).toBe(false);
  });

  it('ranks most-joined open challenges, skipping joined/seed/empty', () => {
    const list = [
      challenge('a', { participantCount: 5 }),
      challenge('b', { participantCount: 12, endsOn: '2026-12-20' }),
      challenge('c', { participantCount: 12, endsOn: '2026-12-18' }),
      challenge('d', { participantCount: 30, joined: true }),
      challenge('e', { participantCount: 30, seed: true }),
      challenge('f', { participantCount: 0 }),
      challenge('g', { participantCount: 30, phase: 'ended' }),
    ];
    expect(rankPopularChallenges(list).map((c) => c.id)).toEqual(['c', 'b', 'a']);
  });

  it('lists closing-soon challenges soonest first', () => {
    const list = [
      challenge('a', { endsOn: '2026-12-18', participantCount: 2 }),
      challenge('b', { endsOn: '2026-12-16', participantCount: 1 }),
      challenge('c', { endsOn: '2026-12-25' }),
      challenge('d', { endsOn: '2026-12-16', seed: true }),
    ];
    expect(closingSoonChallenges(list, today).map((e) => [e.challenge.id, e.daysLeft]))
      .toEqual([['b', 1], ['a', 3]]);
  });

  it('sorts popular and closing modes, default keeps order', () => {
    const list = [
      challenge('a', { participantCount: 1, endsOn: '2026-12-31' }),
      challenge('b', { participantCount: 9, endsOn: '2026-12-17' }),
      challenge('c', { participantCount: 5, endsOn: '2026-12-16', phase: 'upcoming' }),
      challenge('d', { participantCount: 99, endsOn: '2026-12-10', phase: 'ended' }),
    ];
    expect(sortChallengesBySignal(list, 'default', today)).toBe(list);
    expect(sortChallengesBySignal(list, 'popular', today).map((c) => c.id))
      .toEqual(['b', 'a', 'c', 'd']);
    expect(sortChallengesBySignal(list, 'closing', today).map((c) => c.id))
      .toEqual(['c', 'b', 'a', 'd']);
  });
});

describe('batch3 admin metrics', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  const today = '2026-12-15';

  it('aggregates reviews, group activity, and challenge signals', () => {
    const metrics = summarizeBatch3AdminMetrics({
      reviews: [
        { createdAt: '2026-12-14T00:00:00Z', eventId: 'e1' },
        { createdAt: '2026-12-01T00:00:00Z', eventId: 'e1' },
        { createdAt: '2026-12-15T00:00:00Z', eventId: 'e2' },
      ],
      boardPosts: [
        { createdAt: '2026-12-14T00:00:00Z', communityId: 'g1' },
        { createdAt: '2026-12-14T01:00:00Z', communityId: 'g1' },
        { createdAt: '2026-11-01T00:00:00Z', communityId: 'g2' },
      ],
      events: [
        { communityId: 'g1', startsAt: '2026-12-20T00:00:00Z' },
        { communityId: 'g1', startsAt: '2026-12-21T00:00:00Z' },
        { communityId: 'g2', startsAt: '2026-12-01T00:00:00Z' },
      ],
      challenges: [
        { id: 'c1', startsOn: '2026-12-01', endsOn: '2026-12-17', status: 'active' },
        { id: 'c2', startsOn: '2026-12-20', endsOn: '2026-12-27', status: 'active' },
        { id: 'c3', startsOn: '2026-11-01', endsOn: '2026-11-30', status: 'active' },
        { id: 'c4', startsOn: '2026-12-01', endsOn: '2026-12-16', status: 'archived' },
      ],
      participants: [
        { challengeId: 'c1', userId: 'u1' },
        { challengeId: 'c1', userId: 'u2' },
        { challengeId: 'c2', userId: 'u3' },
        { challengeId: 'c3', userId: 'u4' },
      ],
      today, now,
    });
    expect(metrics).toEqual({
      reviews7d: 2,
      reviewEvents: 2,
      groupFreshGroups7d: 1,
      groupUpcomingGroups: 1,
      challengeClosingSoon: 1,
      challengeActiveParticipants: 2,
    });
  });

  it('keeps unreadable inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch3AdminMetrics({
      reviews: null, boardPosts: null, events: null,
      challenges: null, participants: null, today, now,
    });
    expect(Object.values(metrics)).toEqual([null, null, null, null, null, null]);
  });
});
