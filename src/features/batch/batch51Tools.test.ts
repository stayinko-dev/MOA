import { describe, expect, it } from 'vitest';
import {
  buildWeekendCuration, summarizeBatch51AdminMetrics,
  summarizeGroupCategoryActivity, summarizeHostTrust,
  weekendWindow, type WeekendMeetup,
} from './batch51Tools';

// Wednesday 2026-12-16 10:00 local; weekend is Sat 19 - Sun 20.
const wed = new Date(2026, 11, 16, 10, 0, 0);
const sat = new Date(2026, 11, 19, 9, 0, 0);
const sun = new Date(2026, 11, 20, 9, 0, 0);

function meetup(over: Partial<WeekendMeetup>): WeekendMeetup {
  return {
    id: 'm1', title: 'Meetup', topic: 'Books',
    startsAt: new Date(2026, 11, 19, 14, 0).toISOString(),
    location: 'Seoul Yeonnam', priceKrw: 0, goingCount: 3,
    capacity: 10, ...over,
  };
}

describe('weekendWindow', () => {
  it('points at next Sat-Sun from a weekday', () => {
    const window = weekendWindow(wed);
    expect(window.thisWeekend).toBe(false);
    expect(window.start.getDay()).toBe(6);
    expect(window.start.getDate()).toBe(19);
    expect(window.end.getDate()).toBe(21);
  });

  it('keeps this weekend on Saturday and Sunday', () => {
    expect(weekendWindow(sat).thisWeekend).toBe(true);
    expect(weekendWindow(sat).start.getDate()).toBe(19);
    expect(weekendWindow(sun).thisWeekend).toBe(true);
    expect(weekendWindow(sun).start.getDate()).toBe(19);
  });
});

describe('buildWeekendCuration', () => {
  it('ranks by interest/nearby/going and sinks full meetups', () => {
    const curation = buildWeekendCuration({
      meetups: [
        meetup({ id: 'plain' }),
        meetup({
          id: 'match', topic: 'Running',
          startsAt: new Date(2026, 11, 20, 8, 0).toISOString(),
          goingCount: 8, capacity: 10,
        }),
        meetup({
          id: 'full', topic: 'Running', goingCount: 10, capacity: 10,
        }),
        meetup({ id: 'mine', rsvpedByMe: true }),
      ],
      interests: ['Running'],
      myCity: 'Seoul',
      now: wed,
    });
    expect(curation.total).toBe(4);
    expect(curation.saturdayCount).toBe(3);
    expect(curation.sundayCount).toBe(1);
    expect(curation.fullCount).toBe(1);
    expect(curation.picks[0].meetup.id).toBe('match');
    expect(curation.picks[0].reasons).toContain('interest');
    expect(curation.picks[0].reasons).toContain('seats');
    expect(curation.picks[curation.picks.length - 1].meetup.id)
      .toBe('full');
    expect(curation.picks.find((p) => p.meetup.id === 'mine')?.reasons)
      .toContain('going');
  });

  it('excludes sample, seed, past, and non-weekend meetups', () => {
    const curation = buildWeekendCuration({
      meetups: [
        meetup({ id: 'sample', sample: true }),
        meetup({ id: 'seed', seed: true }),
        meetup({ id: 'past', past: true }),
        meetup({
          id: 'monday',
          startsAt: new Date(2026, 11, 21, 14, 0).toISOString(),
        }),
        meetup({
          id: 'friday',
          startsAt: new Date(2026, 11, 18, 14, 0).toISOString(),
        }),
      ],
      interests: [],
      myCity: '',
      now: wed,
    });
    expect(curation.total).toBe(0);
    expect(curation.picks).toEqual([]);
  });

  it('on Sunday only keeps the rest of today', () => {
    const curation = buildWeekendCuration({
      meetups: [
        meetup({
          id: 'sat-past',
          startsAt: new Date(2026, 11, 19, 14, 0).toISOString(),
        }),
        meetup({
          id: 'sun-later',
          startsAt: new Date(2026, 11, 20, 15, 0).toISOString(),
        }),
      ],
      interests: [],
      myCity: '',
      now: sun,
    });
    expect(curation.picks.map((p) => p.meetup.id)).toEqual(['sun-later']);
    expect(curation.window.thisWeekend).toBe(true);
  });
});

describe('summarizeHostTrust', () => {
  const base = {
    hostedCount: 0, attendedCount: 0, reviewAverage: null,
    reviewCount: 0, completedChallenges: 0, noShowCount: null,
  };

  it('labels a host with no record as new with check-details guidance', () => {
    const card = summarizeHostTrust(base);
    expect(card.level).toBe('new');
    expect(card.guidance).toBe('checkDetails');
    expect(card.activeMember).toBe(false);
  });

  it('notes community activity even for a new host', () => {
    const card = summarizeHostTrust({ ...base, attendedCount: 4 });
    expect(card.level).toBe('new');
    expect(card.activeMember).toBe(true);
  });

  it('needs volume and reviews for proven', () => {
    expect(summarizeHostTrust({
      ...base, hostedCount: 1, reviewCount: 1, reviewAverage: 5,
    }).level).toBe('first');
    expect(summarizeHostTrust({
      ...base, hostedCount: 6, reviewCount: 2, reviewAverage: 5,
    }).level).toBe('steady');
    expect(summarizeHostTrust({
      ...base, hostedCount: 6, reviewCount: 4, reviewAverage: 4.2,
    }).level).toBe('steady');
    expect(summarizeHostTrust({
      ...base, hostedCount: 6, reviewCount: 4, reviewAverage: 4.8,
    }).level).toBe('proven');
  });
});

describe('summarizeGroupCategoryActivity', () => {
  const now = new Date(2026, 11, 16, 12, 0, 0);
  const daysAgo = (days: number) => new Date(
    now.getTime() - days * 86_400_000).toISOString();

  it('sums 30 days per category against the 30 before', () => {
    const summary = summarizeGroupCategoryActivity({
      posts: [
        { id: '1', userId: 'a', kind: 'post', category: 'question', photoUrl: null, createdAt: daysAgo(2) },
        { id: '2', userId: 'b', kind: 'post', category: 'question', photoUrl: 'x', createdAt: daysAgo(5) },
        { id: '3', userId: 'a', kind: 'post', category: 'general', photoUrl: null, createdAt: daysAgo(1) },
        { id: '4', userId: 'a', kind: 'post', category: 'question', photoUrl: null, createdAt: daysAgo(40) },
        { id: '5', userId: 'c', kind: 'announcement', category: 'general', photoUrl: null, createdAt: daysAgo(3) },
        { id: '6', userId: 'c', kind: 'post', category: 'photo', photoUrl: 'y', createdAt: daysAgo(90) },
      ],
      now,
    });
    expect(summary.total30d).toBe(3);
    expect(summary.previousTotal30d).toBe(1);
    expect(summary.announcements30d).toBe(1);
    expect(summary.authors30d).toBe(2);
    expect(summary.busiest).toBe('question');
    const question = summary.rows.find((r) => r.category === 'question')!;
    expect(question.posts30d).toBe(2);
    expect(question.trend).toBe(1);
    expect(question.photoPosts30d).toBe(1);
    expect(question.sharePercent).toBe(67);
    expect(summary.rows).toHaveLength(4);
    expect(summary.quiet).toBe(false);
  });

  it('reads quiet with no recent board posts', () => {
    const summary = summarizeGroupCategoryActivity({ posts: [], now });
    expect(summary.quiet).toBe(true);
    expect(summary.busiest).toBeNull();
    expect(summary.rows.every((r) => r.sharePercent === 0)).toBe(true);
  });
});

describe('summarizeBatch51AdminMetrics', () => {
  it('counts weekend, reviewed hosts, and category activity', () => {
    const metrics = summarizeBatch51AdminMetrics({
      events: [
        { id: 'e1', startsAt: new Date(2026, 11, 19, 14).toISOString(), hostId: 'h1', priceKrw: 0 },
        { id: 'e2', startsAt: new Date(2026, 11, 20, 14).toISOString(), hostId: 'h1', priceKrw: 5000 },
        { id: 'e3', startsAt: new Date(2026, 11, 19, 14).toISOString(), hostId: 'h2', priceKrw: 0, seed: true },
        { id: 'e4', startsAt: new Date(2026, 11, 10, 14).toISOString(), hostId: 'h3', priceKrw: 0 },
      ],
      reviews: [
        { eventId: 'e4', rating: 5, createdAt: new Date(2026, 11, 11).toISOString() },
        { eventId: 'e4', rating: 5, createdAt: new Date(2026, 11, 12).toISOString() },
        { eventId: 'e4', rating: 4.5, createdAt: new Date(2026, 11, 13).toISOString() },
        { eventId: 'e1', rating: 3, createdAt: new Date(2026, 8, 1).toISOString() },
      ],
      boardPosts: [
        { communityId: 'g1', category: 'question', kind: 'post', createdAt: new Date(2026, 11, 15).toISOString() },
        { communityId: 'g2', category: 'photo', kind: 'post', createdAt: new Date(2026, 11, 14).toISOString() },
        { communityId: 'g1', category: 'general', kind: 'announcement', createdAt: new Date(2026, 11, 15).toISOString() },
      ],
      now: wed,
    });
    expect(metrics.weekendMeetups).toBe(2);
    expect(metrics.weekendFreeMeetups).toBe(1);
    expect(metrics.weekendHosts).toBe(1);
    expect(metrics.hostTrustReviewedHosts).toBe(2);
    expect(metrics.hostTrustProvenHosts).toBe(1);
    expect(metrics.hostTrustReviews90d).toBe(3);
    expect(metrics.categoryBoardPosts30d).toBe(2);
    expect(metrics.categoryActiveGroups30d).toBe(2);
    expect(metrics.categoryDistinct30d).toBe(2);
  });

  it('keeps nulls instead of fake zeros', () => {
    const metrics = summarizeBatch51AdminMetrics({
      events: null, reviews: null, boardPosts: null, now: wed,
    });
    expect(Object.values(metrics).every((v) => v === null)).toBe(true);
    const partial = summarizeBatch51AdminMetrics({
      events: [{
        id: 'e1',
        startsAt: new Date(2026, 11, 19, 14).toISOString(),
        hostId: 'h1', priceKrw: null,
      }],
      reviews: null,
      boardPosts: [{
        communityId: 'g1', category: null, kind: null,
        createdAt: new Date(2026, 11, 15).toISOString(),
      }],
      now: wed,
    });
    expect(partial.weekendMeetups).toBe(1);
    expect(partial.weekendFreeMeetups).toBeNull();
    expect(partial.hostTrustReviewedHosts).toBeNull();
    expect(partial.categoryDistinct30d).toBeNull();
    expect(partial.categoryBoardPosts30d).toBe(1);
  });
});
