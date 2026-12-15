import { describe, expect, it } from 'vitest';
import type { Meetup } from '../meetups/meetupsApi';
import {
  activityOnDate, buildActivityCalendar, rankInterestTrends,
  recommendMeetupsBoosted, summarizeActivityCalendar,
  summarizeBatch9AdminMetrics, BATCH9_ADMIN_UNAVAILABLE,
  type ActivityEntry,
} from './batch9Tools';

const NOW = new Date(2026, 11, 15, 12, 0, 0); // 2026-12-15 local

const ENTRIES: ActivityEntry[] = [
  { kind: 'post', dateKey: '2026-12-15', label: 'today post' },
  { kind: 'checkin', dateKey: '2026-12-14', label: 'Run' },
  { kind: 'post', dateKey: '2026-12-14', label: 'yesterday post' },
  { kind: 'meetup', dateKey: '2026-12-13', label: 'Book club', at: '2026-12-13T10:00:00' },
  { kind: 'meetup', dateKey: '2026-12-20', label: 'Future hike', at: '2026-12-20T09:00:00' },
  { kind: 'post', dateKey: 'not-a-date', label: 'broken' },
];

describe('activity calendar', () => {
  it('builds a Sunday-first month grid with per-kind counts', () => {
    const cells = buildActivityCalendar(2026, 11, ENTRIES, NOW);
    const dec15 = cells.find((cell) => cell.dateKey === '2026-12-15');
    expect(dec15).toMatchObject({ day: 15, total: 1, posts: 1, isToday: true });
    const dec14 = cells.find((cell) => cell.dateKey === '2026-12-14');
    expect(dec14).toMatchObject({ total: 2, posts: 1, checkins: 1 });
    const dec20 = cells.find((cell) => cell.dateKey === '2026-12-20');
    expect(dec20).toMatchObject({ meetups: 1, isFuture: true });
    // 2026-12-01 is a Tuesday: two leading blanks.
    expect(cells.slice(0, 2).every((cell) => cell.dateKey === null)).toBe(true);
  });

  it('lists one day with meetups first', () => {
    const entries: ActivityEntry[] = [
      { kind: 'post', dateKey: '2026-12-14', label: 'p' },
      { kind: 'meetup', dateKey: '2026-12-14', label: 'm', at: '2026-12-14T18:00:00' },
      { kind: 'checkin', dateKey: '2026-12-14', label: 'c' },
      { kind: 'post', dateKey: '2026-12-15', label: 'other' },
    ];
    expect(activityOnDate(entries, '2026-12-14').map((e) => e.kind))
      .toEqual(['meetup', 'checkin', 'post']);
  });

  it('summarizes the month and counts the streak through today', () => {
    expect(summarizeActivityCalendar(2026, 11, ENTRIES, NOW)).toEqual({
      activeDays: 4, posts: 2, checkins: 1, meetups: 2, streak: 3,
    });
  });

  it('keeps the streak alive when today is still empty', () => {
    const entries = ENTRIES.filter((e) => e.dateKey !== '2026-12-15');
    expect(summarizeActivityCalendar(2026, 11, entries, NOW).streak).toBe(2);
  });
});

describe('interest trends', () => {
  const rows = [
    // Running: 3 recent, 1 previous -> rising by 2
    { topic: 'Running', createdAt: '2026-12-10T10:00:00' },
    { topic: 'Running', createdAt: '2026-12-01T10:00:00' },
    { topic: 'Running', createdAt: '2026-11-20T10:00:00' },
    { topic: 'Running', createdAt: '2026-11-01T10:00:00' },
    // Books: 2 recent, 2 previous -> flat
    { topic: 'Books', createdAt: '2026-12-12T10:00:00' },
    { topic: 'Books', createdAt: '2026-11-25T10:00:00' },
    { topic: 'Books', createdAt: '2026-11-05T10:00:00' },
    { topic: 'Books', createdAt: '2026-10-20T10:00:00' },
    // Cafes: only previous -> never a trend
    { topic: 'Cafes', createdAt: '2026-11-02T10:00:00' },
    // Outside both windows / broken rows are ignored
    { topic: 'Running', createdAt: '2026-09-01T10:00:00' },
    { topic: '', createdAt: '2026-12-10T10:00:00' },
  ];

  it('ranks by real growth and flags my interests without boosting', () => {
    const trends = rankInterestTrends(rows, ['Books'], NOW);
    expect(trends.map((t) => t.topic)).toEqual(['Running', 'Books']);
    expect(trends[0]).toMatchObject({ recent: 3, previous: 1, delta: 2, mine: false });
    expect(trends[1]).toMatchObject({ recent: 2, previous: 2, delta: 0, mine: true });
  });

  it('returns nothing when no topic has recent posts', () => {
    expect(rankInterestTrends(
      [{ topic: 'Cafes', createdAt: '2026-11-02T10:00:00' }], [], NOW,
    )).toEqual([]);
  });
});

function meetup(overrides: Partial<Meetup>): Meetup {
  return {
    id: 'm1', communityId: 'c1', communityName: 'Group', topic: 'Running',
    title: 'Morning run', description: '', startsAt: '2026-12-18T09:00:00',
    timezone: 'Asia/Seoul', location: '서울 한강', capacity: 10,
    priceKrw: 0, goingCount: 8, waitlistCount: 0, waitlistedByMe: false,
    rsvpedByMe: false, mine: false, member: false, joinPolicy: 'open',
    visibility: 'public', coverUrl: null, myRole: null, myStatus: null,
    past: false, isSeed: false,
    ...overrides,
  } as Meetup;
}

describe('meetup recommendation boost', () => {
  it('scores interest, area, filling, soon, free, member, open with reasons', () => {
    const picks = recommendMeetupsBoosted(
      [meetup({ member: true })], ['Running'], '서울', NOW,
    );
    expect(picks).toHaveLength(1);
    expect(picks[0].reasons.map((r) => r.kind)).toEqual([
      'interest', 'same-area', 'filling', 'soon', 'free', 'member', 'open',
    ]);
    expect(picks[0].reasons).toContainEqual({ kind: 'filling', seatsLeft: 2 });
    expect(picks[0].reasons).toContainEqual({ kind: 'soon', days: 2 });
  });

  it('excludes past, joined, mine, duplicates, and signalless meetups', () => {
    const signalless = meetup({
      id: 'm2', topic: 'Books', location: '부산', capacity: null,
      priceKrw: 10000, joinPolicy: 'approval',
      startsAt: '2027-02-01T09:00:00', goingCount: 0,
    });
    const picks = recommendMeetupsBoosted([
      meetup({ past: true }),
      meetup({ id: 'm3', rsvpedByMe: true }),
      meetup({ id: 'm4', mine: true }),
      signalless,
      meetup({}),
      meetup({}),
    ], ['Running'], '서울', NOW);
    expect(picks.map((p) => p.meetup.id)).toEqual(['m1']);
  });

  it('ranks a stronger match above a weaker one', () => {
    const weak = meetup({
      id: 'weak', topic: 'Books', location: '부산', capacity: null,
      startsAt: '2027-01-20T09:00:00', goingCount: 0,
    });
    const strong = meetup({ id: 'strong' });
    const picks = recommendMeetupsBoosted(
      [weak, strong], ['Running'], '서울', NOW,
    );
    expect(picks.map((p) => p.meetup.id)).toEqual(['strong', 'weak']);
  });
});

describe('batch9 admin metrics', () => {
  it('derives counts only from existing rows', () => {
    const metrics = summarizeBatch9AdminMetrics({
      activity: [
        { userId: 'u1', createdAt: '2026-12-14T10:00:00' },
        { userId: 'u1', createdAt: '2026-12-15T10:00:00' },
        { userId: 'u2', createdAt: '2026-12-15T11:00:00' },
        { userId: 'u3', createdAt: '2026-10-01T10:00:00' },
      ],
      topics: [
        { topic: 'Running', createdAt: '2026-12-10T10:00:00' },
        { topic: 'Running', createdAt: '2026-12-01T10:00:00' },
        { topic: 'Books', createdAt: '2026-12-12T10:00:00' },
        { topic: 'Books', createdAt: '2026-11-05T10:00:00' },
        { topic: 'Books', createdAt: '2026-10-20T10:00:00' },
      ],
      meetups: [
        {
          topic: 'Running', startsAt: '2026-12-18T09:00:00',
          capacity: 10, goingCount: 8, priceKrw: 0,
        },
        {
          topic: 'Books', startsAt: '2027-02-01T09:00:00',
          capacity: null, goingCount: 3, priceKrw: 10000,
        },
        {
          topic: 'Books', startsAt: '2026-12-01T09:00:00',
          capacity: 10, goingCount: 10, priceKrw: 0,
        },
      ],
      now: NOW,
    });
    expect(metrics).toEqual({
      calendarActiveMembers30d: 2,
      calendarActiveDays30d: 2,
      trendTopics30d: 2,
      trendRisingTopics: 1,
      trendTopTopicPosts30d: 2,
      recommendableMeetups: 2,
      fillingMeetups: 1,
      freeUpcomingMeetups: 1,
      soonMeetups7d: 1,
    });
  });

  it('keeps unreadable inputs null instead of a fake 0', () => {
    expect(summarizeBatch9AdminMetrics({
      activity: null, topics: null, meetups: null, now: NOW,
    })).toEqual(BATCH9_ADMIN_UNAVAILABLE);
  });
});
