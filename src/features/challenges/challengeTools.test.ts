import { describe, expect, it } from 'vitest';
import {
  buildParticipantProgress, checkinCounts, duplicateChallengeDates,
  summarizeChallengeResult, type ParticipantRow,
} from './challengeTools';

const participants: ParticipantRow[] = [
  { userId: 'host', displayName: 'Host', username: 'host', joinedAt: '2026-12-01T00:00:00Z' },
  { userId: 'ana', displayName: 'Ana', username: 'ana', joinedAt: '2026-12-02T00:00:00Z' },
  { userId: 'ben', displayName: 'Ben', username: 'ben', joinedAt: '2026-12-03T00:00:00Z' },
];

describe('checkin review counting', () => {
  it('counts pending, approved, and pre-migration rows, not rejected', () => {
    expect(checkinCounts('pending')).toBe(true);
    expect(checkinCounts('approved')).toBe(true);
    expect(checkinCounts('rejected')).toBe(false);
    expect(checkinCounts(null)).toBe(true);
    expect(checkinCounts(undefined)).toBe(true);
  });
});

describe('participant progress', () => {
  it('excludes rejected check-ins and sorts best progress first', () => {
    const progress = buildParticipantProgress(participants, [
      { userId: 'ana', checkinDate: '2026-12-12', reviewStatus: 'approved' },
      { userId: 'ana', checkinDate: '2026-12-13', reviewStatus: 'pending' },
      { userId: 'ana', checkinDate: '2026-12-14', reviewStatus: 'rejected' },
      { userId: 'host', checkinDate: '2026-12-14' },
    ], 14, 'ana', 'host', '2026-12-14');
    expect(progress.map((p) => p.userId)).toEqual(['ana', 'host', 'ben']);
    expect(progress[0]).toMatchObject({
      checkinCount: 2, rejectedCount: 1, progress: 14, streak: 2,
      completed: false, mine: true, isCreator: false,
    });
    expect(progress[1]).toMatchObject({ checkinCount: 1, isCreator: true });
    expect(progress[2]).toMatchObject({ checkinCount: 0, progress: 0, streak: 0 });
  });

  it('marks completion only when every day counts', () => {
    const checkins = ['2026-12-12', '2026-12-13', '2026-12-14']
      .map((checkinDate) => ({ userId: 'ana', checkinDate, reviewStatus: 'approved' }));
    const [ana] = buildParticipantProgress(
      [participants[1]], checkins, 3, null, 'host', '2026-12-14',
    );
    expect(ana.completed).toBe(true);
    const [rejected] = buildParticipantProgress(
      [participants[1]],
      checkins.map((c, i) => (i === 0 ? { ...c, reviewStatus: 'rejected' } : c)),
      3, null, 'host', '2026-12-14',
    );
    expect(rejected.completed).toBe(false);
  });
});

describe('duplicate dates', () => {
  it('starts the next round the day after the original ends', () => {
    expect(duplicateChallengeDates('2026-12-20', '2027-01-02', '2026-12-15'))
      .toEqual({ startsOn: '2027-01-03', endsOn: '2027-01-16' });
  });

  it('duplicates a finished challenge from tomorrow, same length', () => {
    expect(duplicateChallengeDates('2026-12-01', '2026-12-14', '2026-12-15'))
      .toEqual({ startsOn: '2026-12-16', endsOn: '2026-12-29' });
  });
});

describe('result summary', () => {
  it('summarizes completers, rate, and average check-ins', () => {
    const progress = buildParticipantProgress(participants, [
      { userId: 'ana', checkinDate: '2026-12-12' },
      { userId: 'ana', checkinDate: '2026-12-13' },
      { userId: 'host', checkinDate: '2026-12-12' },
      { userId: 'host', checkinDate: '2026-12-13' },
      { userId: 'ben', checkinDate: '2026-12-12', reviewStatus: 'rejected' },
    ], 2, null, 'host', '2026-12-14');
    expect(summarizeChallengeResult(progress)).toEqual({
      participantCount: 3,
      completerCount: 2,
      completionRate: 67,
      totalCheckins: 4,
      averageCheckins: 1.3,
    });
    expect(summarizeChallengeResult([])).toEqual({
      participantCount: 0, completerCount: 0, completionRate: 0,
      totalCheckins: 0, averageCheckins: 0,
    });
  });
});
