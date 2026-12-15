import { describe, expect, it } from 'vitest';
import type { Meetup } from '../meetups/meetupsApi';
import {
  buildGroupSchedule, buildHallOfFame, summarizeBatch10AdminMetrics,
  summarizeMyAttendance, type EndedChallengeRow, type HallCheckinRow,
  type MyAttendanceRow,
} from './batch10Tools';

const NOW = new Date('2026-12-15T12:00:00');

function meetup(overrides: Partial<Meetup>): Meetup {
  return {
    id: 'm1', communityId: 'g1', communityName: 'Readers', topic: 'Books',
    title: 'Reading', description: '', startsAt: '2026-12-15T19:00:00',
    timezone: 'Asia/Seoul', location: null, capacity: null, priceKrw: 0,
    goingCount: 3, waitlistCount: 0, waitlistedByMe: false,
    rsvpedByMe: false, mine: false, member: true, joinPolicy: 'open',
    visibility: 'public', coverUrl: null, myRole: 'member',
    myStatus: 'active', past: false, sample: false, seed: false,
    ...overrides,
  };
}

describe('buildGroupSchedule', () => {
  it('buckets my groups upcoming meetups and drops the rest', () => {
    const schedule = buildGroupSchedule([
      meetup({ id: 'today' }),
      meetup({ id: 'week', communityId: 'g2', startsAt: '2026-12-20T10:00:00' }),
      meetup({ id: 'later', startsAt: '2027-01-05T10:00:00' }),
      meetup({ id: 'past', startsAt: '2026-12-14T10:00:00' }),
      meetup({ id: 'far', startsAt: '2027-02-01T10:00:00' }),
      meetup({ id: 'not-member', member: false, myStatus: null }),
      meetup({ id: 'pending', myStatus: 'pending' }),
      meetup({ id: 'sample', sample: true }),
      meetup({ id: 'seed', seed: true }),
    ], NOW);
    expect(schedule.entries.map((e) => [e.meetup.id, e.bucket, e.daysAway]))
      .toEqual([
        ['today', 'today', 0],
        ['week', 'week', 5],
        ['later', 'later', 21],
      ]);
    expect(schedule.groupCount).toBe(2);
    expect(schedule.todayCount).toBe(1);
    expect(schedule.weekCount).toBe(2);
  });

  it('is empty with no member meetups', () => {
    expect(buildGroupSchedule([], NOW).entries).toEqual([]);
  });
});

const challenge = (overrides: Partial<EndedChallengeRow>): EndedChallengeRow => ({
  id: 'c1', title: 'Run daily', topic: 'Running',
  startsOn: '2026-12-01', endsOn: '2026-12-03', totalDays: 3,
  ...overrides,
});

const checkin = (
  userId: string, date: string, overrides: Partial<HallCheckinRow> = {},
): HallCheckinRow => ({
  challengeId: 'c1', userId, checkinDate: date, ...overrides,
});

describe('buildHallOfFame', () => {
  it('crowns only every-day completers, rejected excluded', () => {
    const entries = buildHallOfFame([challenge({})], [
      checkin('u1', '2026-12-01'), checkin('u1', '2026-12-02'),
      checkin('u1', '2026-12-03'),
      // Duplicate date does not inflate the count.
      checkin('u2', '2026-12-01'), checkin('u2', '2026-12-01'),
      checkin('u2', '2026-12-02'),
      // Rejected day breaks completion.
      checkin('u3', '2026-12-01'), checkin('u3', '2026-12-02'),
      checkin('u3', '2026-12-03', { reviewStatus: 'rejected' }),
    ]);
    expect(entries.map((e) => e.userId)).toEqual(['u1']);
    expect(entries[0].totalDays).toBe(3);
  });

  it('excludes seed challenges and sorts newest finish first', () => {
    const entries = buildHallOfFame([
      challenge({}),
      challenge({
        id: 'c2', title: 'Newer', startsOn: '2026-12-10',
        endsOn: '2026-12-10', totalDays: 1,
      }),
      challenge({ id: 'seed', seed: true, totalDays: 1, endsOn: '2026-12-12' }),
    ], [
      checkin('u1', '2026-12-01'), checkin('u1', '2026-12-02'),
      checkin('u1', '2026-12-03'),
      checkin('u2', '2026-12-10', { challengeId: 'c2' }),
      checkin('u3', '2026-12-12', { challengeId: 'seed' }),
    ]);
    expect(entries.map((e) => e.challengeId)).toEqual(['c2', 'c1']);
  });
});

const attendanceRow = (
  overrides: Partial<MyAttendanceRow>,
): MyAttendanceRow => ({
  eventId: 'e1', title: 'Meetup', communityName: 'Readers',
  startsAt: '2026-12-10T19:00:00', mark: null, ...overrides,
});

describe('summarizeMyAttendance', () => {
  it('splits attended, no-show, and unmarked past meetups', () => {
    const summary = summarizeMyAttendance([
      attendanceRow({ eventId: 'a', mark: 'attended' }),
      attendanceRow({
        eventId: 'b', mark: 'attended', startsAt: '2026-12-12T19:00:00',
      }),
      attendanceRow({ eventId: 'c', mark: 'no_show' }),
      attendanceRow({ eventId: 'd' }),
      attendanceRow({ eventId: 'future', startsAt: '2026-12-20T19:00:00' }),
    ], NOW);
    expect(summary.pastGoing).toBe(4);
    expect(summary.attended).toBe(2);
    expect(summary.noShow).toBe(1);
    expect(summary.unmarked).toBe(1);
    expect(summary.rate).toBe(67);
    expect(summary.recentAttended.map((r) => r.eventId)).toEqual(['b', 'a']);
  });

  it('keeps the rate null when nothing is marked', () => {
    const summary = summarizeMyAttendance([attendanceRow({})], NOW);
    expect(summary.rate).toBeNull();
    expect(summary.unmarked).toBe(1);
  });
});

describe('summarizeBatch10AdminMetrics', () => {
  it('aggregates schedule, hall, and attendance counts', () => {
    const metrics = summarizeBatch10AdminMetrics({
      schedule: [
        { communityId: 'g1', startsAt: '2026-12-16T10:00:00' },
        { communityId: 'g1', startsAt: '2026-12-20T10:00:00' },
        { communityId: 'g2', startsAt: '2027-02-01T10:00:00' },
        { communityId: 'g2', startsAt: '2026-12-01T10:00:00' },
      ],
      hall: buildHallOfFame([challenge({})], [
        checkin('u1', '2026-12-01'), checkin('u1', '2026-12-02'),
        checkin('u1', '2026-12-03'),
        checkin('u2', '2026-12-01'), checkin('u2', '2026-12-02'),
        checkin('u2', '2026-12-03'),
      ]),
      attendance: [
        { status: 'attended', updatedAt: '2026-12-10T20:00:00' },
        { status: 'attended', updatedAt: '2026-12-11T20:00:00' },
        { status: 'attended', updatedAt: '2026-12-12T20:00:00' },
        { status: 'no_show', updatedAt: '2026-12-12T20:00:00' },
        { status: 'attended', updatedAt: '2026-10-01T20:00:00' },
      ],
      now: NOW,
    });
    expect(metrics.scheduledMeetups30d).toBe(2);
    expect(metrics.scheduledGroups30d).toBe(1);
    expect(metrics.hallChallenges).toBe(1);
    expect(metrics.hallCompletions).toBe(2);
    expect(metrics.hallMembers).toBe(2);
    expect(metrics.attendedMarks30d).toBe(3);
    expect(metrics.noShowMarks30d).toBe(1);
    expect(metrics.attendanceRate30d).toBe(75);
  });

  it('keeps unreadable inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch10AdminMetrics({
      schedule: null, hall: null, attendance: [], now: NOW,
    });
    expect(metrics.scheduledMeetups30d).toBeNull();
    expect(metrics.hallCompletions).toBeNull();
    expect(metrics.attendedMarks30d).toBe(0);
    expect(metrics.attendanceRate30d).toBeNull();
  });
});
