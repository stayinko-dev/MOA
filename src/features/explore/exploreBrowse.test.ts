import { describe, expect, it } from 'vitest';
import type { Meetup } from '../meetups/meetupsApi';
import {
  buildCalendarMonth, categoryTopics, groupMeetupsByRegion,
  localDateKey, meetupsOnDate, regionOfLocation, shiftMonth,
  summarizeExploreMetrics,
} from './exploreBrowse';

function meetup(overrides: Partial<Meetup>): Meetup {
  return {
    id: 'm1', communityId: 'c1', communityName: 'Group', topic: 'Books',
    title: 'Meetup', description: '', startsAt: '2026-12-20T10:00:00',
    timezone: 'Asia/Seoul', location: '서울 연남동', capacity: null,
    priceKrw: 0, goingCount: 1, waitlistCount: 0, waitlistedByMe: false,
    rsvpedByMe: false, mine: false, member: false, joinPolicy: 'open',
    visibility: 'public', coverUrl: null, myRole: null, myStatus: null,
    past: false, sample: false, ...overrides,
  };
}

describe('regionOfLocation', () => {
  it('maps known cities in Korean and English', () => {
    expect(regionOfLocation('서울 연남동 북라운지')).toBe('서울');
    expect(regionOfLocation('Yeouido, Seoul')).toBe('서울');
    expect(regionOfLocation('부산 해운대')).toBe('부산');
    expect(regionOfLocation('온라인 Zoom')).toBe('온라인');
  });

  it('falls back to the first token and handles empty locations', () => {
    expect(regionOfLocation('연남 북라운지 2층')).toBe('연남');
    expect(regionOfLocation('')).toBeNull();
    expect(regionOfLocation(null)).toBeNull();
  });
});

describe('groupMeetupsByRegion', () => {
  it('groups upcoming meetups busiest first and skips past/unknown', () => {
    const groups = groupMeetupsByRegion([
      meetup({ id: 'a', location: '서울 연남' }),
      meetup({ id: 'b', location: '서울 성수' }),
      meetup({ id: 'c', location: '부산 해운대' }),
      meetup({ id: 'd', location: '서울 강남', past: true }),
      meetup({ id: 'e', location: null }),
    ]);
    expect(groups.map((g) => [g.region, g.meetups.length]))
      .toEqual([['서울', 2], ['부산', 1]]);
  });
});

describe('calendar', () => {
  const meetups = [
    meetup({ id: 'a', startsAt: '2026-12-20T10:00:00' }),
    meetup({ id: 'b', startsAt: '2026-12-20T18:00:00' }),
    meetup({ id: 'c', startsAt: '2026-12-25T10:00:00' }),
    meetup({ id: 'd', startsAt: '2026-12-20T09:00:00', past: true }),
  ];

  it('builds a Sunday-first month with real counts and today marked', () => {
    const cells = buildCalendarMonth(2026, 11, meetups, new Date(2026, 11, 15));
    // 2026-12-01 is a Tuesday: two leading blanks, then 31 days.
    expect(cells).toHaveLength(33);
    expect(cells[0].dateKey).toBeNull();
    const twentieth = cells.find((cell) => cell.day === 20);
    expect(twentieth?.count).toBe(2);
    expect(cells.find((cell) => cell.day === 15)?.isToday).toBe(true);
  });

  it('lists meetups on a date in start order', () => {
    expect(meetupsOnDate(meetups, '2026-12-20').map((m) => m.id))
      .toEqual(['d', 'a', 'b']);
    expect(localDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('shifts months across year boundaries', () => {
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month: 11 });
  });
});

describe('categoryTopics', () => {
  it('returns category topics and null for unknown ids', () => {
    expect(categoryTopics('food')).toEqual(['Cafes', 'Cooking']);
    expect(categoryTopics('nope')).toBeNull();
  });
});

describe('summarizeExploreMetrics', () => {
  it('counts upcoming meetups, distinct regions, active categories', () => {
    const now = new Date('2026-12-15T12:00:00');
    const metrics = summarizeExploreMetrics([
      { startsAt: '2026-12-20T10:00:00', location: '서울 연남', topic: 'Books' },
      { startsAt: '2026-12-22T10:00:00', location: '부산 해운대', topic: 'Running' },
      { startsAt: '2026-12-10T10:00:00', location: '서울 강남', topic: 'Books' },
      { startsAt: '2027-03-01T10:00:00', location: '제주', topic: 'Travel' },
    ], now);
    expect(metrics.upcoming30d).toBe(2);
    expect(metrics.regions).toBe(2);
    // Books -> culture/selfdev, Running -> sports.
    expect(metrics.activeCategories).toBe(3);
  });
});
