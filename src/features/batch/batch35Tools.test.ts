import { describe, expect, it } from 'vitest';
import type { ActivityEntry } from './batch9Tools';
import {
  annualReportYears, buildAnnualReport, buildPendingGuide,
  meetupCheckinState, parseCheckinMarks, pruneCheckinMarks,
  summarizeBatch35AdminMetrics,
} from './batch35Tools';

const entry = (
  kind: ActivityEntry['kind'], dateKey: string,
): ActivityEntry => ({ kind, dateKey, label: '' });

describe('annual activity report', () => {
  const entries = [
    entry('post', '2026-01-05'),
    entry('checkin', '2026-01-05'),
    entry('checkin', '2026-01-06'),
    entry('meetup', '2026-01-07'),
    entry('post', '2026-03-02'),
    entry('post', '2025-12-31'),
  ];

  it('summarizes one year with monthly counts and streak', () => {
    const report = buildAnnualReport(entries, 2026);
    expect(report.posts).toBe(2);
    expect(report.checkins).toBe(2);
    expect(report.meetups).toBe(1);
    expect(report.total).toBe(5);
    expect(report.activeDays).toBe(4);
    expect(report.monthly[0]).toBe(4);
    expect(report.monthly[2]).toBe(1);
    expect(report.busiestMonth).toBe(0);
    expect(report.busiestCount).toBe(4);
    expect(report.longestStreak).toBe(3);
    expect(report.quiet).toBe(false);
  });

  it('reports a quiet year honestly', () => {
    const report = buildAnnualReport(entries, 2024);
    expect(report.quiet).toBe(true);
    expect(report.busiestMonth).toBeNull();
    expect(report.longestStreak).toBe(0);
  });

  it('lists years newest first, current year always present', () => {
    expect(annualReportYears(entries, new Date(2026, 5, 1)))
      .toEqual([2026, 2025]);
    expect(annualReportYears([], new Date(2026, 5, 1))).toEqual([2026]);
  });
});

describe('meetup self check-in', () => {
  const startsAt = '2026-12-16T10:00:00.000Z';
  const base = { startsAt, iAmParticipant: true };

  it('opens two hours before and closes six hours after', () => {
    expect(meetupCheckinState({
      ...base, now: new Date('2026-12-16T07:59:00Z'),
    }).state).toBe('tooEarly');
    expect(meetupCheckinState({
      ...base, now: new Date('2026-12-16T08:00:00Z'),
    }).state).toBe('open');
    expect(meetupCheckinState({
      ...base, now: new Date('2026-12-16T16:00:00Z'),
    }).state).toBe('open');
    expect(meetupCheckinState({
      ...base, now: new Date('2026-12-16T16:01:00Z'),
    }).state).toBe('closed');
  });

  it('keeps a stored mark visible after the window', () => {
    const result = meetupCheckinState({
      ...base,
      checkedInAt: '2026-12-16T09:50:00.000Z',
      now: new Date('2026-12-20T00:00:00Z'),
    });
    expect(result.state).toBe('checkedIn');
    expect(result.checkedInAt).toBe('2026-12-16T09:50:00.000Z');
  });

  it('never allows sample, seed, or non-participant check-in', () => {
    const now = new Date('2026-12-16T10:00:00Z');
    expect(meetupCheckinState({ ...base, sample: true, now }).state)
      .toBe('ineligible');
    expect(meetupCheckinState({ ...base, seed: true, now }).state)
      .toBe('ineligible');
    expect(meetupCheckinState({
      startsAt, iAmParticipant: false, now,
    }).state).toBe('ineligible');
  });

  it('parses and prunes device marks safely', () => {
    expect(parseCheckinMarks(null)).toEqual({});
    expect(parseCheckinMarks('not json')).toEqual({});
    expect(parseCheckinMarks(JSON.stringify({
      a: '2026-12-16T09:50:00.000Z', b: 'nope', c: 3,
    }))).toEqual({ a: '2026-12-16T09:50:00.000Z' });
    const many = Object.fromEntries(Array.from(
      { length: 120 },
      (_, i) => [`m${i}`, new Date(Date.UTC(2026, 0, 1, i)).toISOString()]));
    expect(Object.keys(pruneCheckinMarks(many))).toHaveLength(100);
  });
});

describe('group pending guide', () => {
  it('counts whole waiting days and flags a long wait', () => {
    const now = new Date('2026-12-16T12:00:00Z');
    expect(buildPendingGuide({
      requestedAt: '2026-12-16T09:00:00Z', now,
    })).toEqual({ waitingDays: 0, longWait: false });
    expect(buildPendingGuide({
      requestedAt: '2026-12-08T12:00:00Z', now,
    })).toEqual({ waitingDays: 8, longWait: true });
  });

  it('omits the wait when the request date is unknown', () => {
    expect(buildPendingGuide({})).toEqual({
      waitingDays: null, longWait: false,
    });
    expect(buildPendingGuide({ requestedAt: 'bad' })).toEqual({
      waitingDays: null, longWait: false,
    });
  });
});

describe('batch 35 admin metrics', () => {
  it('aggregates annual, check-in window, and pending counts', () => {
    const metrics = summarizeBatch35AdminMetrics({
      annualPostsYear: 42,
      checkinMembersYear: ['a', 'a', 'b'],
      meetups: [
        { startsAt: '2026-12-16T10:00:00', goingCount: 5 },
        { startsAt: '2026-12-20T10:00:00', goingCount: 3 },
        { startsAt: '2025-06-01T10:00:00', goingCount: 9 },
      ],
      pendingRequests: [
        { communityId: 'g1', createdAt: '2026-12-15T10:00:00' },
        { communityId: 'g1', createdAt: '2026-12-01T10:00:00' },
        { communityId: 'g2', createdAt: 'bad' },
      ],
      now: new Date(2026, 11, 16, 11, 0, 0),
    });
    expect(metrics.annualPostsYear).toBe(42);
    expect(metrics.annualCheckinMembersYear).toBe(2);
    expect(metrics.annualMeetupsYear).toBe(2);
    expect(metrics.checkinWindowMeetups).toBe(1);
    expect(metrics.checkinWindowGoing).toBe(5);
    expect(metrics.checkinTodayMeetups).toBe(1);
    expect(metrics.pendingJoinRequestsTotal).toBe(3);
    expect(metrics.pendingJoinGroups).toBe(2);
    expect(metrics.pendingJoinOver7d).toBe(1);
  });

  it('keeps unreadable inputs null instead of a fake 0', () => {
    const metrics = summarizeBatch35AdminMetrics({
      annualPostsYear: null,
      checkinMembersYear: null,
      meetups: null,
      pendingRequests: null,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
