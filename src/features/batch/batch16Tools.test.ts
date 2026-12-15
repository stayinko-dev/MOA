import { describe, expect, it } from 'vitest';
import {
  BATCH16_ADMIN_UNAVAILABLE, categoryIdsForTopic, exploreCombo,
  summarizeBatch16AdminMetrics, summarizeMyContribution,
  weeklyHighlights,
} from './batch16Tools';

const NOW = new Date('2026-12-15T12:00:00.000Z');
const day = 24 * 3600_000;
const iso = (offsetDays: number) => new Date(
  NOW.getTime() + offsetDays * day,
).toISOString();

describe('weeklyHighlights', () => {
  it('picks the most-reacted recent post, soonest busy meetup, biggest active challenge', () => {
    const result = weeklyHighlights({
      now: NOW,
      posts: [
        {
          id: 'p1', body: 'old hit', authorName: 'A',
          createdAt: iso(-20), likeCount: 99, commentCount: 99,
        },
        {
          id: 'p2', body: 'quiet', authorName: 'B',
          createdAt: iso(-1), likeCount: 1, commentCount: 0,
        },
        {
          id: 'p3', body: 'loved', authorName: 'C',
          createdAt: iso(-2), likeCount: 3, commentCount: 4,
        },
        {
          id: 'p4', body: 'sample', authorName: 'S',
          createdAt: iso(-1), likeCount: 50, commentCount: 50,
          sample: true,
        },
      ],
      meetups: [
        {
          id: 'm1', title: 'far', topic: 'Books',
          startsAt: iso(20), goingCount: 40,
        },
        {
          id: 'm2', title: 'soon small', topic: 'Books',
          startsAt: iso(2), goingCount: 3,
        },
        {
          id: 'm3', title: 'soon big', topic: 'Running',
          startsAt: iso(5), goingCount: 12,
        },
        {
          id: 'm4', title: 'seed', topic: 'Running',
          startsAt: iso(1), goingCount: 99, seed: true,
        },
      ],
      challenges: [
        {
          id: 'c1', title: 'ended', topic: 'Books',
          startsOn: '2026-11-01', endsOn: '2026-11-30',
          participantCount: 99,
        },
        {
          id: 'c2', title: 'active', topic: 'Fitness',
          startsOn: '2026-12-01', endsOn: '2026-12-31',
          participantCount: 8,
        },
      ],
    });
    expect(result.topPost?.id).toBe('p3');
    expect(result.posts7d).toBe(2);
    expect(result.reactions7d).toBe(8);
    expect(result.topMeetup?.id).toBe('m3');
    expect(result.meetupsNext7d).toBe(2);
    expect(result.topChallenge?.id).toBe('c2');
    expect(result.activeChallenges).toBe(1);
    expect(result.hasAny).toBe(true);
  });

  it('stays empty without real evidence', () => {
    const result = weeklyHighlights({
      now: NOW,
      posts: [{
        id: 'p1', body: 'no reactions', authorName: 'A',
        createdAt: iso(-1), likeCount: 0, commentCount: 0,
      }],
      meetups: [{
        id: 'm1', title: 'nobody yet', topic: 'Books',
        startsAt: iso(3), goingCount: 0,
      }],
      challenges: [],
    });
    expect(result.topPost).toBeNull();
    expect(result.topMeetup).toBeNull();
    expect(result.topChallenge).toBeNull();
    expect(result.hasAny).toBe(false);
  });
});

describe('summarizeMyContribution', () => {
  it('totals received likes/comments with averages, best post, top topic', () => {
    const stats = summarizeMyContribution([
      {
        id: 'a', body: 'first', createdAt: iso(-40),
        likeCount: 10, commentCount: 2, topics: ['Books'],
      },
      {
        id: 'b', body: 'second', createdAt: iso(-3),
        likeCount: 4, commentCount: 6, topics: ['Books', 'Cafes'],
      },
      {
        id: 'c', body: 'third', createdAt: iso(-1),
        likeCount: 0, commentCount: 0, topics: ['Cafes'],
      },
    ], NOW);
    expect(stats.totalPosts).toBe(3);
    expect(stats.totalLikes).toBe(14);
    expect(stats.totalComments).toBe(8);
    expect(stats.totalReactions).toBe(22);
    expect(stats.averageLikes).toBe(4.7);
    expect(stats.reactedPosts).toBe(2);
    expect(stats.reactedRatePercent).toBe(66.7);
    expect(stats.posts7d).toBe(2);
    expect(stats.reactionsOnPosts7d).toBe(10);
    expect(stats.reactionsOnPosts30d).toBe(10);
    expect(stats.bestPost?.id).toBe('b');
    expect(stats.bestPost?.sharePercent).toBe(45.5);
    expect(stats.topTopic).toEqual(
      { topic: 'Books', reactions: 22, posts: 2 },
    );
  });

  it('handles no posts without fake rates', () => {
    const stats = summarizeMyContribution([], NOW);
    expect(stats.totalReactions).toBe(0);
    expect(stats.reactedRatePercent).toBeNull();
    expect(stats.bestPost).toBeNull();
    expect(stats.topTopic).toBeNull();
  });
});

describe('exploreCombo', () => {
  const categories = [
    { id: 'sports', topics: ['Running', 'Hiking'] },
    { id: 'culture', topics: ['Books'] },
    { id: 'travel', topics: ['Hiking'] },
  ];
  const rows = [
    { id: '1', region: '서울', categoryIds: ['sports'] },
    { id: '2', region: '서울', categoryIds: ['culture'] },
    { id: '3', region: '부산', categoryIds: ['sports', 'travel'] },
    { id: '4', region: null, categoryIds: ['sports'] },
  ];

  it('maps topics to every matching category', () => {
    expect(categoryIdsForTopic('Hiking', categories))
      .toEqual(['sports', 'travel']);
    expect(categoryIdsForTopic('', categories)).toEqual([]);
  });

  it('counts regions/categories and filters the combo', () => {
    const combo = exploreCombo(rows, '서울', 'sports');
    expect(combo.total).toBe(3);
    expect(combo.regions).toEqual([
      { key: '서울', count: 2 }, { key: '부산', count: 1 },
    ]);
    expect(combo.categories[0]).toEqual({ key: 'sports', count: 2 });
    expect(combo.comboCount).toBe(1);
    expect(combo.comboIds).toEqual(['1']);
    expect(combo.sameRegionAlternatives).toEqual([]);
  });

  it('suggests honest alternatives for an empty combo', () => {
    const combo = exploreCombo(rows, '부산', 'culture');
    expect(combo.comboCount).toBe(0);
    expect(combo.sameRegionAlternatives).toEqual([
      { key: 'sports', count: 1 }, { key: 'travel', count: 1 },
    ]);
    expect(combo.sameCategoryAlternatives).toEqual([
      { key: '서울', count: 1 },
    ]);
  });
});

describe('summarizeBatch16AdminMetrics', () => {
  it('aggregates counts only', () => {
    const metrics = summarizeBatch16AdminMetrics({
      now: NOW,
      today: '2026-12-15',
      recentPosts: [
        {
          userId: 'u1', createdAt: iso(-2), likeCount: 3, commentCount: 1,
        },
        {
          userId: 'u1', createdAt: iso(-10), likeCount: 5, commentCount: 5,
        },
        {
          userId: 'u2', createdAt: iso(-1), likeCount: 0, commentCount: 2,
        },
      ],
      upcomingMeetups: [
        { startsAt: iso(3), region: '서울', categoryIds: ['sports'] },
        { startsAt: iso(30), region: '부산', categoryIds: ['culture'] },
        { startsAt: iso(1), region: null, categoryIds: [] },
      ],
      challenges: [
        { startsOn: '2026-12-01', endsOn: '2026-12-31' },
        { startsOn: '2026-11-01', endsOn: '2026-11-30' },
      ],
    });
    expect(metrics.highlightPosts7d).toBe(2);
    expect(metrics.highlightReactions7d).toBe(6);
    expect(metrics.contributionAuthors30d).toBe(2);
    expect(metrics.highlightMeetupsNext7d).toBe(2);
    expect(metrics.highlightActiveChallenges).toBe(1);
    expect(metrics.comboRegionsUpcoming).toBe(2);
    expect(metrics.comboCategoriesUpcoming).toBe(2);
    expect(metrics.comboLocatedUpcoming).toBe(2);
  });

  it('keeps null inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch16AdminMetrics({
      now: NOW,
      today: '2026-12-15',
      recentPosts: null,
      upcomingMeetups: null,
      challenges: null,
    });
    expect(metrics).toEqual(BATCH16_ADMIN_UNAVAILABLE);
  });
});
