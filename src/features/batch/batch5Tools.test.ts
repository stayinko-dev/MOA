import { describe, expect, it } from 'vitest';
import {
  MAX_FAVORITE_CATEGORIES, applyComposeTemplate, hasFavorites,
  parseExploreFavorites, serializeExploreFavorites,
  summarizeBatch5AdminMetrics, toggleFavoriteCategory,
  toggleFavoriteRegion, weekRange, weeklyActivitySummary,
} from './batch5Tools';
import type { FeedPost } from '../feed/feedApi';
import type { Group, Meetup } from '../meetups/meetupsApi';
import type { Challenge } from '../challenges/challengesApi';

const NOW = new Date(2026, 11, 16, 12, 0, 0); // Wednesday local

function post(overrides: Partial<FeedPost>): FeedPost {
  return {
    id: 'p1', authorId: 'me', mine: true, displayName: 'Me', username: 'me',
    body: 'hello', createdAt: new Date(2026, 11, 15, 9).toISOString(),
    likeCount: 2, likedByMe: false, commentCount: 1, topics: ['Books'],
    imageUrls: [], sample: false, visibility: 'public', savedByMe: false,
    edited: false, pinned: false, locationTag: null, scheduledAt: null,
    ...overrides,
  };
}

function meetup(overrides: Partial<Meetup>): Meetup {
  return {
    id: 'm1', communityId: 'c1', communityName: 'Readers', topic: 'Books',
    title: 'Reading', description: '', startsAt: new Date(2026, 11, 19, 10).toISOString(),
    timezone: 'Asia/Seoul', location: '서울 연남', capacity: 8, priceKrw: 0,
    goingCount: 3, waitlistCount: 0, waitlistedByMe: false,
    rsvpedByMe: true, mine: false, member: true, joinPolicy: 'open',
    visibility: 'public', coverUrl: null, myRole: 'member',
    myStatus: 'active', past: false, sample: false,
    ...overrides,
  };
}

function challenge(overrides: Partial<Challenge>): Challenge {
  return {
    id: 'ch1', createdBy: 'other', title: 'Run', description: '',
    topic: 'Running', dailyGoal: '3km', coverUrl: null,
    startsOn: '2026-12-01', endsOn: '2026-12-31', totalDays: 31,
    phase: 'active', participantCount: 5, joined: true, mine: false,
    myCheckinCount: 4, myProgress: 0.5, myStreak: 3,
    checkedInToday: true, completedByMe: false,
    ...overrides,
  };
}

function group(overrides: Partial<Group>): Group {
  return {
    id: 'g1', name: 'Readers', description: '', topic: 'Books',
    coverUrl: null, joinPolicy: 'open', visibility: 'public',
    memberCount: 4, upcomingCount: 1, pastCount: 0, nextStartsAt: null,
    member: true, mine: false, myRole: 'member', myStatus: 'active',
    sample: false,
    ...overrides,
  };
}

describe('weekly activity summary', () => {
  it('uses a Monday-based local week', () => {
    const range = weekRange(NOW);
    expect(range.start.getDay()).toBe(1);
    expect(range.start.getDate()).toBe(14);
    expect(range.end.getDate()).toBe(21);
    // Sunday belongs to the week that started the previous Monday.
    expect(weekRange(new Date(2026, 11, 20)).start.getDate()).toBe(14);
  });

  it('counts only my real activity this week', () => {
    const summary = weeklyActivitySummary({
      posts: [
        post({}),
        post({ id: 'old', createdAt: new Date(2026, 11, 10).toISOString() }),
        post({ id: 'sample', sample: true }),
        post({ id: 'theirs', mine: false }),
      ],
      meetups: [
        meetup({}),
        meetup({ id: 'seed', seed: true }),
        meetup({ id: 'next-week', startsAt: new Date(2026, 11, 22).toISOString() }),
        meetup({ id: 'not-mine', rsvpedByMe: false }),
      ],
      challenges: [
        challenge({}),
        challenge({ id: 'ch2', checkedInToday: false, myStreak: 7 }),
        challenge({ id: 'ch3', phase: 'ended', checkedInToday: false }),
        challenge({ id: 'ch4', joined: false }),
      ],
      groups: [group({}), group({ id: 'g2', member: false })],
      now: NOW,
    });
    expect(summary).toEqual({
      postsThisWeek: 1,
      reactionsThisWeek: 3,
      meetupsThisWeek: 1,
      activeChallenges: 2,
      checkedInToday: 1,
      bestStreak: 7,
      myGroups: 1,
      quiet: false,
    });
  });

  it('is quiet with no real activity', () => {
    const summary = weeklyActivitySummary({
      posts: [post({ sample: true })], meetups: [], challenges: [],
      groups: [], now: NOW,
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('explore favorites', () => {
  it('parses, validates categories, and round-trips', () => {
    const parsed = parseExploreFavorites(
      JSON.stringify({
        categories: ['sports', 'bogus', 'sports', 'food'],
        regions: [' 서울 ', '', '서울', '부산'],
      }),
      ['sports', 'food', 'culture'],
    );
    expect(parsed).toEqual({
      categories: ['sports', 'food'],
      regions: ['서울', '부산'],
    });
    expect(parseExploreFavorites(
      serializeExploreFavorites(parsed), ['sports', 'food'],
    )).toEqual(parsed);
    expect(parseExploreFavorites('not json', [])).toEqual({
      categories: [], regions: [],
    });
    expect(hasFavorites(parsed)).toBe(true);
    expect(hasFavorites({ categories: [], regions: [] })).toBe(false);
  });

  it('toggles and refuses beyond the cap', () => {
    let favorites = { categories: [] as string[], regions: [] as string[] };
    favorites = toggleFavoriteCategory(favorites, 'sports').favorites;
    expect(favorites.categories).toEqual(['sports']);
    favorites = toggleFavoriteCategory(favorites, 'sports').favorites;
    expect(favorites.categories).toEqual([]);

    const full = {
      categories: Array.from(
        { length: MAX_FAVORITE_CATEGORIES }, (_, i) => `c${i}`),
      regions: [],
    };
    const refused = toggleFavoriteCategory(full, 'extra');
    expect(refused.changed).toBe(false);
    expect(refused.favorites).toEqual(full);

    const region = toggleFavoriteRegion(favorites, ' 서울 ');
    expect(region.favorites.regions).toEqual(['서울']);
    expect(toggleFavoriteRegion(region.favorites, '  ').changed).toBe(false);
  });
});

describe('compose templates', () => {
  it('fills an empty draft and appends without overwriting', () => {
    expect(applyComposeTemplate('', 'Review\n\nBest: '))
      .toEqual({ body: 'Review\n\nBest: ', changed: true });
    expect(applyComposeTemplate('My note  ', 'Review'))
      .toEqual({ body: 'My note\n\nReview', changed: true });
  });

  it('is a no-op when already applied or empty', () => {
    expect(applyComposeTemplate('x\n\nReview', 'Review').changed).toBe(false);
    expect(applyComposeTemplate('x', '  ')).toEqual({ body: 'x', changed: false });
  });
});

describe('batch5 admin metrics', () => {
  it('aggregates counts only from existing rows', () => {
    const metrics = summarizeBatch5AdminMetrics({
      posts: [
        { createdAt: new Date(2026, 11, 15).toISOString(), authorId: 'a', topics: ['Books', 'Cafes'] },
        { createdAt: new Date(2026, 11, 14).toISOString(), authorId: 'a', topics: ['Books'] },
        { createdAt: new Date(2026, 11, 13).toISOString(), authorId: 'b', topics: [] },
        { createdAt: new Date(2026, 11, 1).toISOString(), authorId: 'c', topics: ['Pets'] },
      ],
      events: [
        { startsAt: new Date(2026, 11, 20).toISOString(), location: '서울 연남' },
        { startsAt: new Date(2026, 11, 21).toISOString(), location: 'Seoul Hongdae' },
        { startsAt: new Date(2026, 11, 22).toISOString(), location: '부산 해운대' },
        { startsAt: new Date(2026, 11, 23).toISOString(), location: null },
        { startsAt: new Date(2026, 11, 10).toISOString(), location: '제주' },
      ],
      categoryTopics: ['Books', 'Running'],
      now: NOW,
    });
    expect(metrics).toEqual({
      weeklyPosts7d: 3,
      weeklyActiveAuthors7d: 2,
      exploreCategorizedPosts7d: 2,
      exploreRegionsUpcoming: 2,
      exploreLocatedMeetupsUpcoming: 3,
      composeTopicsUsed7d: 2,
    });
  });

  it('keeps unreadable input null instead of a fake 0', () => {
    const metrics = summarizeBatch5AdminMetrics({
      posts: null, events: null, categoryTopics: [], now: NOW,
    });
    expect(Object.values(metrics).every((value) => value === null)).toBe(true);
  });
});
