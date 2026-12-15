import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PHOTO_FILTERS, filterChallengePhotos, photoFiltersActive,
  summarizeBatch40AdminMetrics, waitlistGuide, weeklyBoardRanking,
  type PhotoCheckinLike, type WeeklyBoardPostRow,
} from './batch40Tools';

const NOW = new Date('2026-12-16T12:00:00Z');

describe('waitlistGuide', () => {
  const base = {
    capacity: 10, goingCount: 10, waitlistCount: 4,
    myPosition: null, waitlistedByMe: false, rsvpedByMe: false,
    past: false, startsAt: '2026-12-20T12:00:00Z', now: NOW,
  };

  it('guides a member facing a full meetup to the queue end', () => {
    const guide = waitlistGuide(base);
    expect(guide.state).toBe('full-open');
    expect(guide.joinPosition).toBe(5);
    expect(guide.seatsLeft).toBe(0);
    expect(guide.startsSoon).toBe(false);
  });

  it('shows ahead, behind, spots needed, and band when queued', () => {
    const guide = waitlistGuide({
      ...base, waitlistedByMe: true, myPosition: 3,
      startsAt: '2026-12-17T06:00:00Z',
    });
    expect(guide.state).toBe('waitlisted');
    expect(guide.ahead).toBe(2);
    expect(guide.behind).toBe(1);
    expect(guide.spotsNeeded).toBe(3);
    expect(guide.band).toBe('near');
    expect(guide.startsSoon).toBe(true);
  });

  it('counts opened seats against spots needed and clamps position', () => {
    const guide = waitlistGuide({
      ...base, goingCount: 8, waitlistedByMe: true, myPosition: 9,
    });
    expect(guide.myPosition).toBe(4);
    expect(guide.spotsNeeded).toBe(2);
    expect(guide.band).toBe('deep');
  });

  it('flags an open seat while a queue exists, hides otherwise', () => {
    expect(waitlistGuide({ ...base, goingCount: 9 }).state)
      .toBe('seat-open');
    expect(waitlistGuide({ ...base, goingCount: 9, waitlistCount: 0 }).state)
      .toBe('hidden');
    expect(waitlistGuide({ ...base, capacity: null }).state).toBe('hidden');
    expect(waitlistGuide({ ...base, past: true }).state).toBe('hidden');
    expect(waitlistGuide({ ...base, sample: true }).state).toBe('hidden');
    expect(waitlistGuide({ ...base, rsvpedByMe: true }).state)
      .toBe('hidden');
  });
});

describe('weeklyBoardRanking', () => {
  const post = (
    overrides: Partial<WeeklyBoardPostRow>,
  ): WeeklyBoardPostRow => ({
    id: 'p', body: 'short', displayName: 'Mina', userId: 'u1',
    createdAt: '2026-12-15T12:00:00Z', kind: 'post', pinnedAt: null,
    category: 'general', hasPhoto: false, ...overrides,
  });

  it('ranks this week by stored signals and excludes announcements', () => {
    const summary = weeklyBoardRanking([
      post({ id: 'plain' }),
      post({
        id: 'photo-review', hasPhoto: true, category: 'review',
        body: 'x'.repeat(400), userId: 'u2',
      }),
      post({ id: 'notice', kind: 'announcement', hasPhoto: true }),
      post({ id: 'old', createdAt: '2026-12-01T12:00:00Z' }),
    ], NOW);
    expect(summary.posts.map((row) => row.id))
      .toEqual(['photo-review', 'plain']);
    expect(summary.posts[0].rank).toBe(1);
    expect(summary.posts[0].reasons)
      .toContain('photo');
    expect(summary.posts7d).toBe(2);
    expect(summary.authors7d).toBe(2);
    expect(summary.photoPosts7d).toBe(1);
  });

  it('compares with the previous week by post count', () => {
    const summary = weeklyBoardRanking([
      post({ id: 'a' }),
      post({ id: 'b', createdAt: '2026-12-05T12:00:00Z' }),
      post({ id: 'c', createdAt: '2026-12-06T12:00:00Z' }),
    ], NOW);
    expect(summary.postsPrev7d).toBe(2);
    expect(summary.delta).toBe(-1);
  });

  it('handles a quiet week', () => {
    const summary = weeklyBoardRanking([], NOW);
    expect(summary.posts).toEqual([]);
    expect(summary.delta).toBe(0);
  });
});

describe('filterChallengePhotos', () => {
  const photo = (
    overrides: Partial<PhotoCheckinLike>,
  ): PhotoCheckinLike => ({
    id: 'c', displayName: 'Mina', username: 'mina', body: '',
    checkinDate: '2026-12-16', createdAt: '2026-12-16T01:00:00Z',
    reviewStatus: 'pending', ...overrides,
  });
  const photos = [
    photo({ id: 'today', body: 'Morning run' }),
    photo({
      id: 'week-ago', checkinDate: '2026-12-10',
      createdAt: '2026-12-10T01:00:00Z', reviewStatus: 'approved',
      displayName: 'Jun', username: 'jun',
    }),
    photo({
      id: 'old', checkinDate: '2026-11-01',
      createdAt: '2026-11-01T01:00:00Z', body: 'First day',
    }),
  ];

  it('filters by period from the newest check-in date', () => {
    const filtered = filterChallengePhotos(photos, {
      ...DEFAULT_PHOTO_FILTERS, period: '7d',
    });
    expect(filtered.map((row) => row.id)).toEqual(['today', 'week-ago']);
  });

  it('filters by review, text, and search, and sorts oldest first', () => {
    expect(filterChallengePhotos(photos, {
      ...DEFAULT_PHOTO_FILTERS, review: 'approved',
    }).map((row) => row.id)).toEqual(['week-ago']);
    expect(filterChallengePhotos(photos, {
      ...DEFAULT_PHOTO_FILTERS, withTextOnly: true, sort: 'oldest',
    }).map((row) => row.id)).toEqual(['old', 'today']);
    expect(filterChallengePhotos(photos, {
      ...DEFAULT_PHOTO_FILTERS, query: 'RUN',
    }).map((row) => row.id)).toEqual(['today']);
    expect(filterChallengePhotos(photos, {
      ...DEFAULT_PHOTO_FILTERS, query: 'jun',
    }).map((row) => row.id)).toEqual(['week-ago']);
  });

  it('reports whether filters differ from the default', () => {
    expect(photoFiltersActive(DEFAULT_PHOTO_FILTERS)).toBe(false);
    expect(photoFiltersActive({
      ...DEFAULT_PHOTO_FILTERS, query: '  ',
    })).toBe(false);
    expect(photoFiltersActive({
      ...DEFAULT_PHOTO_FILTERS, period: '30d',
    })).toBe(true);
  });
});

describe('summarizeBatch40AdminMetrics', () => {
  it('aggregates waitlist, weekly board, and photo counts', () => {
    const metrics = summarizeBatch40AdminMetrics({
      meetups: [
        {
          startsAt: '2026-12-17T06:00:00Z', capacity: 10,
          goingCount: 10, waitlistCount: 3,
        },
        {
          startsAt: '2026-12-25T06:00:00Z', capacity: 10,
          goingCount: 12, waitlistCount: 2,
        },
        {
          startsAt: '2026-12-10T06:00:00Z', capacity: 10,
          goingCount: 10, waitlistCount: 9,
        },
      ],
      boardPosts: [
        { communityId: 'g1', userId: 'u1', createdAt: '2026-12-15T00:00:00Z' },
        { communityId: 'g1', userId: 'u2', createdAt: '2026-12-14T00:00:00Z' },
        { communityId: 'g2', userId: 'u1', createdAt: '2026-12-01T00:00:00Z' },
      ],
      photoCheckins: [
        { userId: 'u1', checkinDate: '2026-12-16', hasText: true },
        { userId: 'u1', checkinDate: '2026-11-20', hasText: false },
        { userId: 'u2', checkinDate: '2026-10-01', hasText: true },
      ],
      now: NOW,
    });
    expect(metrics).toEqual({
      waitlistFullUpcoming: 2,
      waitlistQueuedUpcoming: 5,
      waitlistQueuedStarting24h: 3,
      boardWeeklyPosts7d: 2,
      boardWeeklyAuthors7d: 2,
      boardWeeklyGroups7d: 1,
      photoCheckins30d: 2,
      photoCheckinAuthors30d: 1,
      photoCheckinsWithText30d: 1,
    });
  });

  it('keeps unreadable inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch40AdminMetrics({
      meetups: null, boardPosts: null, photoCheckins: null, now: NOW,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
