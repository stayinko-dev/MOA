import { describe, expect, it } from 'vitest';
import {
  favoritePlaceMeetups, placeKey, projectChallengeGoal,
  summarizeBatch18AdminMetrics, summarizeFollowerActivity,
  summarizePlaces, toggleFavoritePlace,
} from './batch18Tools';

const NOW = new Date('2026-12-15T12:00:00Z');

describe('summarizeFollowerActivity', () => {
  const posts = [
    { id: 'p1', authorId: 'a', displayName: 'A', body: 'new', createdAt: '2026-12-15T10:00:00Z' },
    { id: 'p2', authorId: 'b', displayName: 'B', body: 'older', createdAt: '2026-12-13T10:00:00Z' },
    { id: 'p3', authorId: 'c', displayName: 'C', body: 'not follower', createdAt: '2026-12-15T11:00:00Z' },
    { id: 'p4', authorId: 'a', displayName: 'A', body: 'stale', createdAt: '2026-12-01T10:00:00Z' },
    { id: 'p5', authorId: 'a', displayName: 'A', body: 'sample', createdAt: '2026-12-15T11:30:00Z', sample: true },
  ];

  it('keeps follower posts in window, newest first, with new flags', () => {
    const summary = summarizeFollowerActivity({
      posts,
      followerIds: ['a', 'b', 'me'],
      myUserId: 'me',
      lastSeenAt: '2026-12-14T00:00:00Z',
      now: NOW,
    });
    expect(summary.posts.map((post) => post.id)).toEqual(['p1', 'p2']);
    expect(summary.newCount).toBe(1);
    expect(summary.posts[0].isNew).toBe(true);
    expect(summary.activeFollowers).toBe(2);
    expect(summary.followerCount).toBe(2);
  });

  it('first visit marks nothing new', () => {
    const summary = summarizeFollowerActivity({
      posts, followerIds: ['a'], myUserId: 'me',
      lastSeenAt: null, now: NOW,
    });
    expect(summary.newCount).toBe(0);
    expect(summary.totalCount).toBe(1);
  });
});

describe('place favorites', () => {
  const meetups = [
    { id: 'm1', title: 'One', startsAt: '2026-12-20T10:00:00Z', location: 'Seongsu Cafe', past: false },
    { id: 'm2', title: 'Two', startsAt: '2026-12-18T10:00:00Z', location: ' seongsu  cafe ', past: false },
    { id: 'm3', title: 'Three', startsAt: '2026-12-19T10:00:00Z', location: 'Hangang Park', past: false },
    { id: 'm4', title: 'Past', startsAt: '2026-12-01T10:00:00Z', location: 'Hangang Park', past: true },
    { id: 'm5', title: 'Seed', startsAt: '2026-12-21T10:00:00Z', location: 'Seed Place', past: false, seed: true },
    { id: 'm6', title: 'Nowhere', startsAt: '2026-12-21T10:00:00Z', location: null, past: false },
  ];

  it('normalizes place keys', () => {
    expect(placeKey('  Seongsu   Cafe ')).toBe('seongsu cafe');
    expect(placeKey(null)).toBe('');
  });

  it('groups places, favorites first, seeds excluded', () => {
    const places = summarizePlaces(meetups, ['hangang park']);
    expect(places.map((place) => place.key)).toEqual([
      'hangang park', 'seongsu cafe',
    ]);
    expect(places[0].favorite).toBe(true);
    expect(places[0].upcomingCount).toBe(1);
    expect(places[1].upcomingCount).toBe(2);
    expect(places[1].nextStartsAt).toBe('2026-12-18T10:00:00Z');
  });

  it('toggles and lists favorite meetups soonest first', () => {
    const favorites = toggleFavoritePlace([], 'Seongsu Cafe');
    expect(favorites).toEqual(['seongsu cafe']);
    expect(toggleFavoritePlace(favorites, 'seongsu cafe')).toEqual([]);
    expect(
      favoritePlaceMeetups(meetups, favorites).map((row) => row.id),
    ).toEqual(['m2', 'm1']);
  });
});

describe('projectChallengeGoal', () => {
  const base = {
    phase: 'active' as const,
    startsOn: '2026-12-01',
    endsOn: '2026-12-30',
    totalDays: 30,
    today: '2026-12-15',
  };

  it('perfect pace is on track with a goal date inside the period', () => {
    const projection = projectChallengeGoal({
      ...base, myCheckinCount: 15, checkedInToday: true,
    });
    expect(projection.status).toBe('on-track');
    expect(projection.elapsedDays).toBe(15);
    expect(projection.remainingDays).toBe(16);
    expect(projection.projectedFinal).toBe(30);
    expect(projection.projectedGoalDate).toBe('2026-12-30');
  });

  it('slow pace is at risk with needed-per-day guidance', () => {
    const projection = projectChallengeGoal({
      ...base, myCheckinCount: 5, checkedInToday: false,
    });
    expect(projection.status).toBe('at-risk');
    expect(projection.projectedFinal).toBeLessThan(30);
    expect(projection.projectedGoalDate).toBeNull();
    expect(projection.neededPerDay).toBeGreaterThan(1);
  });

  it('no check-ins means no invented projection', () => {
    const projection = projectChallengeGoal({
      ...base, myCheckinCount: 0, checkedInToday: false,
    });
    expect(projection.status).toBe('no-pace');
    expect(projection.projectedFinal).toBeNull();
  });

  it('completed and upcoming short-circuit', () => {
    expect(projectChallengeGoal({
      ...base, myCheckinCount: 30, checkedInToday: true,
    }).status).toBe('completed');
    expect(projectChallengeGoal({
      ...base, phase: 'upcoming', myCheckinCount: 0,
      checkedInToday: false,
    }).status).toBe('upcoming');
  });
});

describe('summarizeBatch18AdminMetrics', () => {
  it('counts follower activity, places, and projections', () => {
    const metrics = summarizeBatch18AdminMetrics({
      follows: [
        { followerId: 'x', followedId: 'a' },
        { followerId: 'y', followedId: 'a' },
        { followerId: 'x', followedId: 'b' },
      ],
      posts7d: [
        { authorId: 'a', createdAt: '2026-12-14T10:00:00Z' },
        { authorId: 'c', createdAt: '2026-12-14T10:00:00Z' },
        { authorId: 'b', createdAt: '2026-12-01T10:00:00Z' },
      ],
      upcomingMeetups: [
        { location: 'Seongsu Cafe', seed: false },
        { location: 'seongsu cafe', seed: false },
        { location: null, seed: false },
        { location: 'Seed Place', seed: true },
      ],
      activeChallenges: [{
        startsOn: '2026-12-01',
        endsOn: '2026-12-30',
        totalDays: 30,
        seed: false,
        participants: [
          { checkinCount: 15, checkedInToday: true },
          { checkinCount: 5, checkedInToday: false },
          { checkinCount: 0, checkedInToday: false },
        ],
      }],
      today: '2026-12-15',
      now: NOW,
    });
    expect(metrics.followerActivityPosts7d).toBe(1);
    expect(metrics.followerActiveAuthors7d).toBe(1);
    expect(metrics.membersWithFollowers).toBe(2);
    expect(metrics.meetupsWithPlaceUpcoming).toBe(2);
    expect(metrics.meetupPlacesUpcoming).toBe(1);
    expect(metrics.challengeOnTrackMembers).toBe(1);
    expect(metrics.challengeAtRiskMembers).toBe(1);
    expect(metrics.challengeNoPaceMembers).toBe(1);
  });

  it('null inputs stay null, not fake zeros', () => {
    const metrics = summarizeBatch18AdminMetrics({
      follows: null, posts7d: null, upcomingMeetups: null,
      activeChallenges: null, today: '2026-12-15', now: NOW,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
