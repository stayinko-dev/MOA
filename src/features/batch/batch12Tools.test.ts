import { describe, expect, it } from 'vitest';
import {
  buildStreakCalendar, myWaitlistQueue, rankGroupMembers,
  summarizeBatch12AdminMetrics,
} from './batch12Tools';

describe('myWaitlistQueue', () => {
  const rsvps = [
    { userId: 'w2', status: 'waitlisted', createdAt: '2026-12-15T02:00:00Z' },
    { userId: 'g1', status: 'going', createdAt: '2026-12-15T00:00:00Z' },
    { userId: 'me', status: 'waitlisted', createdAt: '2026-12-15T03:00:00Z' },
    { userId: 'w1', status: 'waitlisted', createdAt: '2026-12-15T01:00:00Z' },
  ];

  it('reports my 1-based position, ahead count, and queue size', () => {
    expect(myWaitlistQueue(rsvps, 'me')).toEqual({
      position: 3, ahead: 2, total: 3,
    });
    expect(myWaitlistQueue(rsvps, 'w1')?.position).toBe(1);
  });

  it('is null when going, absent, or signed out', () => {
    expect(myWaitlistQueue(rsvps, 'g1')).toBeNull();
    expect(myWaitlistQueue(rsvps, 'nobody')).toBeNull();
    expect(myWaitlistQueue(rsvps, null)).toBeNull();
  });

  it('sorts rows without a timestamp last, ties by user id', () => {
    const rows = [
      { userId: 'me', status: 'waitlisted', createdAt: '' },
      { userId: 'a', status: 'waitlisted', createdAt: '2026-12-15T01:00:00Z' },
      { userId: 'b', status: 'waitlisted', createdAt: 'not-a-date' },
    ];
    expect(myWaitlistQueue(rows, 'me')).toEqual({
      position: 3, ahead: 2, total: 3,
    });
  });
});

describe('rankGroupMembers', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  const members = [
    { userId: 'a', displayName: 'A', username: 'a', status: 'active' },
    { userId: 'b', displayName: 'B', username: 'b', status: 'active', mine: true },
    { userId: 'c', displayName: 'C', username: 'c', status: 'active' },
    { userId: 'd', displayName: 'D', username: 'd', status: 'pending' },
    { userId: 'e', displayName: 'E', username: 'e', status: 'active' },
  ];
  const posts = [
    { userId: 'a', createdAt: '2026-12-14T10:00:00Z' },
    { userId: 'a', createdAt: '2026-12-10T10:00:00Z' },
    { userId: 'b', createdAt: '2026-12-14T11:00:00Z' },
    { userId: 'd', createdAt: '2026-12-14T12:00:00Z' },
    { userId: 'gone', createdAt: '2026-12-14T12:00:00Z' },
    { userId: 'c', createdAt: '2026-10-01T10:00:00Z' },
  ];

  it('ranks active members by posts plus meetup attendance', () => {
    const ranked = rankGroupMembers({
      members, posts, meetupGoingByUser: { b: 2, c: 1 }, now,
    });
    expect(ranked.map((row) => [row.userId, row.total, row.rank])).toEqual([
      ['b', 3, 1],
      ['a', 2, 2],
      ['c', 1, 3],
    ]);
    expect(ranked[0]).toMatchObject({
      mine: true, posts30d: 1, meetups90d: 2,
    });
  });

  it('shares ranks on ties and drops inactive members', () => {
    const ranked = rankGroupMembers({
      members, posts, meetupGoingByUser: { b: 1 }, now,
    });
    // a: 2 posts, b: 1 post + 1 meetup -> shared rank 1.
    expect(ranked.map((row) => [row.userId, row.rank])).toEqual([
      ['b', 1],
      ['a', 1],
    ]);
  });

  it('keeps meetups null when attendance rows are unreadable', () => {
    const ranked = rankGroupMembers({
      members, posts, meetupGoingByUser: null, now,
    });
    expect(ranked.map((row) => row.userId)).toEqual(['a', 'b']);
    expect(ranked[0].meetups90d).toBeNull();
    expect(ranked[0].total).toBe(2);
  });
});

describe('buildStreakCalendar', () => {
  it('lays checked days over the period with streaks and misses', () => {
    // 2026-12-07 is a Monday; period Mon 7th - Sun 20th.
    const calendar = buildStreakCalendar({
      startsOn: '2026-12-07',
      endsOn: '2026-12-20',
      checkedDates: [
        '2026-12-07', '2026-12-08', '2026-12-09',
        '2026-12-11', '2026-12-12', '2026-12-13',
        '2026-12-01', // outside the period: never marks a cell
      ],
      today: '2026-12-14',
    });
    expect(calendar.checkedDays).toBe(6);
    // 10th and 14th are unchecked; today (14th) is not a miss yet,
    // so only the 10th counts... plus none after today.
    expect(calendar.missedDays).toBe(1);
    expect(calendar.longestStreak).toBe(3);
    // Today unchecked: streak ending yesterday (11-13) still lives.
    expect(calendar.currentStreak).toBe(3);
    expect(calendar.weeks).toHaveLength(3);
    const flat = calendar.weeks.flat();
    expect(flat.filter((day) => day.checked)).toHaveLength(6);
    expect(flat.find((day) => day.isToday)?.date).toBe('2026-12-14');
    expect(flat.find((day) => day.date === '2026-12-06')?.inPeriod).toBe(false);
    expect(flat.find((day) => day.date === '2026-12-20')?.future).toBe(true);
  });

  it('counts the final run after the challenge ends', () => {
    const calendar = buildStreakCalendar({
      startsOn: '2026-12-01',
      endsOn: '2026-12-05',
      checkedDates: ['2026-12-03', '2026-12-04', '2026-12-05'],
      today: '2026-12-10',
    });
    expect(calendar.currentStreak).toBe(3);
    expect(calendar.missedDays).toBe(2);
  });
});

describe('summarizeBatch12AdminMetrics', () => {
  const now = new Date('2026-12-15T12:00:00Z');

  it('aggregates waitlist, board, and streak counts', () => {
    const metrics = summarizeBatch12AdminMetrics({
      waitlist: [
        { eventId: 'e1', startsAt: '2026-12-20T10:00:00Z' },
        { eventId: 'e1', startsAt: '2026-12-20T10:00:00Z' },
        { eventId: 'e2', startsAt: '2026-12-21T10:00:00Z' },
        { eventId: 'past', startsAt: '2026-12-01T10:00:00Z' },
      ],
      boardPosts30d: [
        { communityId: 'g1', userId: 'a' },
        { communityId: 'g1', userId: 'b' },
        { communityId: 'g2', userId: 'a' },
      ],
      checkins60d: [
        { userId: 'a', challengeId: 'c1', checkinDate: '2026-12-13', reviewStatus: 'approved' },
        { userId: 'a', challengeId: 'c1', checkinDate: '2026-12-14', reviewStatus: null },
        { userId: 'a', challengeId: 'c1', checkinDate: '2026-12-15', reviewStatus: 'pending' },
        { userId: 'b', challengeId: 'c1', checkinDate: '2026-12-15', reviewStatus: 'rejected' },
        { userId: 'c', challengeId: 'c2', checkinDate: '2026-12-01', reviewStatus: null },
      ],
      today: '2026-12-15',
      now,
    });
    expect(metrics).toEqual({
      waitlistMeetupsUpcoming: 2,
      waitlistedUpcoming: 3,
      waitlistDeepestQueue: 2,
      groupBoardActiveGroups30d: 2,
      groupBoardAuthors30d: 2,
      streakMembers7d: 1,
      streakMembers3Plus: 1,
    });
  });

  it('keeps unreadable inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch12AdminMetrics({
      waitlist: null, boardPosts30d: null, checkins60d: null,
      today: '2026-12-15', now,
    });
    expect(Object.values(metrics).every((value) => value === null)).toBe(true);
  });
});
