import { describe, expect, it } from 'vitest';
import type { Challenge } from '../challenges/challengesApi';
import type { FeedPost } from '../feed/feedApi';
import type { Group, Meetup } from '../meetups/meetupsApi';
import {
  categoryPopulars, summarizeBatch36AdminMetrics,
  todayMeetupPicks, weeklyBest,
} from './batch36Tools';

const NOW = new Date(2026, 11, 16, 9, 0, 0);
const at = (dayOffset: number, hour: number) => new Date(
  2026, 11, 16 + dayOffset, hour, 0, 0).toISOString();

function meetup(overrides: Partial<Meetup>): Meetup {
  return {
    id: 'm1', communityId: 'c1', communityName: 'Group',
    topic: 'Running', title: 'Meetup', description: '',
    startsAt: at(0, 18), timezone: 'Asia/Seoul', location: 'Seoul',
    capacity: null, priceKrw: 0, goingCount: 0, waitlistCount: 0,
    waitlistedByMe: false, rsvpedByMe: false, mine: false,
    member: false, joinPolicy: 'open', visibility: 'public',
    coverUrl: null, myRole: null, myStatus: null, past: false,
    sample: false, ...overrides,
  };
}

function group(overrides: Partial<Group>): Group {
  return {
    id: 'g1', name: 'Group', description: '', topic: 'Running',
    coverUrl: null, joinPolicy: 'open', visibility: 'public',
    memberCount: null, upcomingCount: 0, pastCount: 0,
    nextStartsAt: null, member: false, mine: false, myRole: null,
    myStatus: null, sample: false, ...overrides,
  };
}

function post(overrides: Partial<FeedPost>): FeedPost {
  return {
    id: 'p1', authorId: 'u1', mine: false, displayName: 'A',
    username: 'a', body: 'hello', createdAt: at(-1, 12),
    likeCount: 0, likedByMe: false, commentCount: 0, topics: [],
    imageUrls: [], sample: false, visibility: 'public',
    savedByMe: false, edited: false, pinned: false,
    locationTag: null, scheduledAt: null, ...overrides,
  };
}

function challenge(overrides: Partial<Challenge>): Challenge {
  return {
    id: 'ch1', createdBy: 'u1', title: 'Challenge',
    description: '', topic: 'Running', dailyGoal: '',
    coverUrl: null, startsOn: '2026-12-01', endsOn: '2026-12-31',
    totalDays: 31, phase: 'active', participantCount: 0,
    joined: false, mine: false, myCheckinCount: 0, myProgress: 0,
    myStreak: 0, checkedInToday: false, completedByMe: false,
    ...overrides,
  };
}

describe('today meetup picks', () => {
  it('ranks interest, area, soon, and seats with real reasons', () => {
    const result = todayMeetupPicks({
      meetups: [
        meetup({ id: 'plain', topic: 'Cooking', location: 'Busan' }),
        meetup({
          id: 'match', startsAt: at(0, 11), goingCount: 5,
          capacity: 7,
        }),
        meetup({ id: 'tomorrow', startsAt: at(1, 10) }),
      ],
      interests: ['Running'], city: 'Seoul', now: NOW,
    });
    expect(result.picks.map((pick) => pick.meetup.id))
      .toEqual(['match', 'tomorrow', 'plain']);
    expect(result.picks[0].reasons).toContain('interest');
    expect(result.picks[0].reasons).toContain('sameArea');
    expect(result.picks[0].reasons).toContain('soon');
    expect(result.picks[0].reasons).toContain('almostFull');
    expect(result.picks[0].seatsLeft).toBe(2);
    expect(result.todayCount).toBe(2);
    expect(result.tomorrowCount).toBe(1);
    expect(result.quiet).toBe(false);
  });

  it('excludes sample, seed, past, mine, joined, and later meetups', () => {
    const result = todayMeetupPicks({
      meetups: [
        meetup({ id: 'sample', sample: true }),
        meetup({ id: 'seed', seed: true }),
        meetup({ id: 'past', startsAt: at(0, 8) }),
        meetup({ id: 'mine', mine: true }),
        meetup({ id: 'joined', rsvpedByMe: true }),
        meetup({ id: 'later', startsAt: at(2, 10) }),
      ],
      interests: [], city: '', now: NOW,
    });
    expect(result.quiet).toBe(true);
    expect(result.picks).toEqual([]);
  });

  it('keeps full meetups last with a waitlist reason', () => {
    const result = todayMeetupPicks({
      meetups: [
        meetup({
          id: 'full', goingCount: 20, capacity: 20,
          startsAt: at(0, 11),
        }),
        meetup({ id: 'open', topic: 'Cooking', location: 'Busan' }),
      ],
      interests: ['Running'], city: 'Seoul', now: NOW,
    });
    expect(result.picks.map((pick) => pick.meetup.id))
      .toEqual(['open', 'full']);
    expect(result.picks[1].reasons).toContain('full');
    expect(result.picks[1].seatsLeft).toBe(0);
  });
});

describe('category populars', () => {
  const categories = [
    { id: 'sports', topics: ['Running', 'Hiking'] },
    { id: 'food', topics: ['Cooking'] },
    { id: 'pets', topics: ['Pets'] },
  ];

  it('picks the most active group and most-joined meetup', () => {
    const rows = categoryPopulars({
      categories,
      groups: [
        group({ id: 'quiet', upcomingCount: 0, pastCount: 9 }),
        group({ id: 'busy', upcomingCount: 4, pastCount: 0 }),
        group({ id: 'seed', seed: true, upcomingCount: 99 }),
        group({
          id: 'archived', status: 'archived', upcomingCount: 99,
        }),
        group({ id: 'food', topic: 'Cooking', upcomingCount: 1 }),
      ],
      meetups: [
        meetup({ id: 'small', goingCount: 2 }),
        meetup({ id: 'big', goingCount: 9, startsAt: at(3, 10) }),
        meetup({ id: 'sample', sample: true, goingCount: 99 }),
        meetup({ id: 'gone', goingCount: 99, startsAt: at(-1, 10) }),
      ],
      now: NOW,
    });
    expect(rows.map((row) => row.categoryId))
      .toEqual(['sports', 'food']);
    expect(rows[0].group?.id).toBe('busy');
    expect(rows[0].meetup?.id).toBe('big');
    expect(rows[0].groupCount).toBe(2);
    expect(rows[0].meetupCount).toBe(2);
    expect(rows[0].goingTotal).toBe(11);
    expect(rows[1].meetup).toBeNull();
  });

  it('returns nothing when only sample rows exist', () => {
    expect(categoryPopulars({
      categories,
      groups: [group({ sample: true })],
      meetups: [meetup({ seed: true })],
      now: NOW,
    })).toEqual([]);
  });
});

describe('weekly best', () => {
  it('ranks seven-day posts and highlights meetup and challenge', () => {
    const best = weeklyBest({
      posts: [
        post({ id: 'liked', likeCount: 5 }),
        post({ id: 'discussed', likeCount: 1, commentCount: 3 }),
        post({ id: 'old', likeCount: 99, createdAt: at(-8, 12) }),
        post({ id: 'sample', sample: true, likeCount: 99 }),
        post({
          id: 'scheduled', likeCount: 99,
          scheduledAt: at(1, 12),
        }),
        post({ id: 'quiet' }),
      ],
      meetups: [
        meetup({ id: 'soon', goingCount: 4, startsAt: at(2, 10) }),
        meetup({ id: 'later', goingCount: 99, startsAt: at(9, 10) }),
        meetup({ id: 'seed', seed: true, goingCount: 50 }),
      ],
      challenges: [
        challenge({ id: 'big', participantCount: 12 }),
        challenge({
          id: 'ended', phase: 'ended', participantCount: 99,
        }),
        challenge({ id: 'seed', seed: true, participantCount: 50 }),
      ],
      now: NOW,
    });
    expect(best.posts.map((entry) => entry.post.id))
      .toEqual(['discussed', 'liked']);
    expect(best.posts[0].rank).toBe(1);
    expect(best.totalReactions).toBe(9);
    expect(best.meetup?.id).toBe('soon');
    expect(best.challenge?.id).toBe('big');
    expect(best.quiet).toBe(false);
  });

  it('is quiet without real weekly activity', () => {
    const best = weeklyBest({
      posts: [post({ sample: true, likeCount: 3 })],
      meetups: [meetup({ goingCount: 0 })],
      challenges: [challenge({ participantCount: 0 })],
      now: NOW,
    });
    expect(best.quiet).toBe(true);
    expect(best.posts).toEqual([]);
    expect(best.meetup).toBeNull();
    expect(best.challenge).toBeNull();
  });
});

describe('batch 36 admin metrics', () => {
  const categories = [
    { id: 'sports', topics: ['Running'] },
    { id: 'food', topics: ['Cooking'] },
    { id: 'pets', topics: ['Pets'] },
  ];

  it('summarizes counts only', () => {
    const metrics = summarizeBatch36AdminMetrics({
      meetups: [
        { startsAt: at(0, 18), goingCount: 4, topic: 'Running' },
        { startsAt: at(0, 8), goingCount: 9, topic: 'Running' },
        { startsAt: at(1, 10), goingCount: 2, topic: 'Cooking' },
        { startsAt: at(10, 10), goingCount: 1, topic: 'Other' },
      ],
      groups: [
        { topic: 'Running', active: true },
        { topic: 'Cooking', active: false },
        { topic: 'Other', active: true },
      ],
      posts7d: [
        { likeCount: 3, commentCount: 2 },
        { likeCount: 1, commentCount: 0 },
      ],
      categories,
      now: NOW,
    });
    expect(metrics).toEqual({
      todayPicksToday: 1,
      todayPicksGoing: 4,
      todayPicksTomorrow: 1,
      categoryPopularCategories: 2,
      categoryPopularGroups: 1,
      categoryPopularMeetups: 2,
      weeklyBestPosts7d: 2,
      weeklyBestReactions7d: 6,
      weeklyBestMeetups7d: 2,
    });
  });

  it('keeps unreadable sources null instead of fake zero', () => {
    const metrics = summarizeBatch36AdminMetrics({
      meetups: null, groups: null, posts7d: null,
      categories, now: NOW,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
