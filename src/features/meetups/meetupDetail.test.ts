import { describe, expect, it } from 'vitest';
import {
  buildMeetupIcs, daysUntil, googleCalendarUrl, groupAttendees,
  mapLinks, meetupIcsFileName, seatsLeft, summarizeMeetupDetailMetrics,
  summarizeReviews,
} from './meetupDetail';

const meetup = {
  id: 'evt-1',
  title: 'Saturday reading, coffee; bring a book',
  description: 'Quiet hour\nthen coffee',
  startsAt: '2026-12-20T01:00:00.000Z',
  location: '연남 북라운지 2층',
  communityName: 'Yeonnam Readers',
};

describe('daysUntil / seatsLeft', () => {
  it('counts whole local days and handles past/invalid dates', () => {
    const now = new Date(2026, 11, 15, 23, 30);
    expect(daysUntil(new Date(2026, 11, 15, 10).toISOString(), now)).toBe(0);
    expect(daysUntil(new Date(2026, 11, 18, 10).toISOString(), now)).toBe(3);
    expect(daysUntil(new Date(2026, 11, 14, 10).toISOString(), now)).toBe(-1);
    expect(daysUntil('not-a-date', now)).toBeNull();
  });

  it('keeps unlimited capacity unknown instead of inventing seats', () => {
    expect(seatsLeft(null, 5)).toBeNull();
    expect(seatsLeft(8, 7)).toBe(1);
    expect(seatsLeft(8, 9)).toBe(0);
  });
});

describe('mapLinks', () => {
  it('builds keyless search links and none for an empty place', () => {
    const links = mapLinks('연남 북라운지');
    expect(links.map((l) => l.provider)).toEqual(['naver', 'kakao', 'google']);
    expect(links[0].url).toContain(encodeURIComponent('연남 북라운지'));
    expect(mapLinks('  ')).toEqual([]);
    expect(mapLinks(null)).toEqual([]);
  });
});

describe('calendar export', () => {
  it('builds a Google Calendar template link with a 2-hour block', () => {
    const url = googleCalendarUrl(meetup);
    expect(url).toContain('calendar.google.com/calendar/render');
    expect(url).toContain(encodeURIComponent('20261220T010000Z/20261220T030000Z'));
    expect(googleCalendarUrl({ ...meetup, startsAt: 'bad' })).toBeNull();
  });

  it('builds an escaped, folded .ics', () => {
    const ics = buildMeetupIcs(meetup, new Date('2026-12-15T00:00:00.000Z'));
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('UID:meetup-evt-1@moa');
    expect(ics).toContain('DTSTART:20261220T010000Z');
    expect(ics).toContain('DTEND:20261220T030000Z');
    expect(ics).toContain('SUMMARY:Saturday reading\\, coffee\\; bring a book');
    expect(ics).toContain('DESCRIPTION:Quiet hour\\nthen coffee\\n\\nYeonnam Readers');
    expect(ics?.endsWith('\r\n')).toBe(true);
    for (const line of (ics ?? '').split('\r\n')) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(buildMeetupIcs({ ...meetup, startsAt: 'bad' })).toBeNull();
    expect(meetupIcsFileName('토요일 독서!')).toBe('토요일-독서.ics');
    expect(meetupIcsFileName('!!!')).toBe('moa-meetup.ics');
  });
});

describe('groupAttendees', () => {
  it('groups organizers first, dedupes, and keeps waitlist order', () => {
    const person = (userId: string) => ({
      userId, displayName: userId, username: userId,
    });
    const groups = groupAttendees({
      attendees: [person('host'), person('a'), person('b')],
      members: [
        { ...person('host'), role: 'host', status: 'active' },
        { ...person('mod'), role: 'moderator', status: 'active' },
        { ...person('pending-mod'), role: 'moderator', status: 'pending' },
        { ...person('a'), role: 'member', status: 'active' },
      ],
      waitlist: [person('w2'), person('w1'), person('a')],
    });
    expect(groups.map((g) => [g.group, g.people.map((p) => p.userId)])).toEqual([
      ['host', ['host']],
      ['moderator', ['mod']],
      ['going', ['a', 'b']],
      ['waitlisted', ['w2', 'w1']],
    ]);
  });
});

describe('summarizeReviews', () => {
  it('averages valid ratings and never fakes a zero average', () => {
    expect(summarizeReviews([])).toEqual({
      count: 0,
      average: null,
      distribution: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: 0 })),
    });
    const summary = summarizeReviews([
      { rating: 5 }, { rating: 4 }, { rating: 5 }, { rating: 9 },
    ]);
    expect(summary.count).toBe(3);
    expect(summary.average).toBe(4.7);
    expect(summary.distribution[0]).toEqual({ stars: 5, count: 2 });
  });
});

describe('summarizeMeetupDetailMetrics', () => {
  it('derives upcoming supply, fill rate, full count, and review average', () => {
    const now = new Date('2026-12-15T00:00:00.000Z');
    const metrics = summarizeMeetupDetailMetrics({
      now,
      events: [
        { startsAt: '2026-12-20T00:00:00.000Z', capacity: 10, goingCount: 10 },
        { startsAt: '2026-12-25T00:00:00.000Z', capacity: 10, goingCount: 5 },
        { startsAt: '2026-12-22T00:00:00.000Z', capacity: null, goingCount: 3 },
        { startsAt: '2027-02-01T00:00:00.000Z', capacity: 10, goingCount: 10 },
        { startsAt: '2026-12-01T00:00:00.000Z', capacity: 10, goingCount: 10 },
      ],
      reviewRatings: [5, 3],
    });
    expect(metrics).toEqual({
      upcoming30d: 3,
      fillRatePercent: 75,
      fullUpcoming: 1,
      reviewAverage: 4,
      reviewCount: 2,
    });
  });

  it('keeps fill rate and review average null with no basis', () => {
    const metrics = summarizeMeetupDetailMetrics({
      now: new Date('2026-12-15T00:00:00.000Z'),
      events: [{ startsAt: '2026-12-20T00:00:00.000Z', capacity: null, goingCount: 2 }],
      reviewRatings: [],
    });
    expect(metrics.fillRatePercent).toBeNull();
    expect(metrics.reviewAverage).toBeNull();
  });
});
