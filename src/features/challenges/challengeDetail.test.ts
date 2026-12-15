import { describe, expect, it } from 'vitest';
import {
  challengeTimeline, myRank, photoCheckins, rankParticipants,
  summarizeChallengeDetailMetrics,
} from './challengeDetail';
import type { ParticipantProgress } from './challengeTools';

function participant(
  userId: string, checkinCount: number, mine = false,
): ParticipantProgress {
  return {
    userId, displayName: userId, username: userId, checkinCount,
    rejectedCount: 0, progress: checkinCount * 10, streak: 0,
    completed: false, mine, isCreator: false,
  };
}

describe('challenge timeline', () => {
  it('counts the start day as day 1 and includes today in remaining', () => {
    expect(challengeTimeline('2026-12-01', '2026-12-14', '2026-12-01'))
      .toMatchObject({
        phase: 'active', totalDays: 14, dayNumber: 1,
        remainingDays: 14, periodProgress: 7,
      });
    expect(challengeTimeline('2026-12-01', '2026-12-14', '2026-12-14'))
      .toMatchObject({
        phase: 'active', dayNumber: 14, remainingDays: 1, periodProgress: 100,
      });
  });

  it('separates upcoming and ended challenges', () => {
    expect(challengeTimeline('2026-12-20', '2027-01-02', '2026-12-15'))
      .toMatchObject({
        phase: 'upcoming', dayNumber: 0, startsInDays: 5,
        remainingDays: 14, periodProgress: 0,
      });
    expect(challengeTimeline('2026-12-01', '2026-12-14', '2026-12-17'))
      .toMatchObject({
        phase: 'ended', dayNumber: 14, remainingDays: 0,
        endedDaysAgo: 3, periodProgress: 100,
      });
  });
});

describe('participant ranking', () => {
  it('shares ranks on ties and skips the next rank', () => {
    const ranked = rankParticipants([
      participant('ana', 5), participant('ben', 5),
      participant('cho', 3), participant('dan', 0),
    ]);
    expect(ranked.map((p) => [p.userId, p.rank, p.isTop])).toEqual([
      ['ana', 1, true], ['ben', 1, true], ['cho', 3, true], ['dan', 4, false],
    ]);
  });

  it('does not call zero check-ins a top rank', () => {
    const ranked = rankParticipants([participant('ana', 0), participant('ben', 0)]);
    expect(ranked.map((p) => [p.rank, p.isTop])).toEqual([[1, false], [1, false]]);
  });

  it('finds my rank only when I participate', () => {
    const progress = [participant('ana', 5), participant('me', 5, true)];
    expect(myRank(progress)).toBe(1);
    expect(myRank([participant('ana', 5)])).toBeNull();
  });
});

describe('photo check-in feed', () => {
  it('keeps counting photos newest first and drops rejected ones', () => {
    const photos = photoCheckins([
      { id: 'old', photoUrl: 'a', reviewStatus: 'approved' as const, createdAt: '2026-12-10T00:00:00Z' },
      { id: 'text', photoUrl: null, reviewStatus: 'pending' as const, createdAt: '2026-12-14T00:00:00Z' },
      { id: 'rejected', photoUrl: 'b', reviewStatus: 'rejected' as const, createdAt: '2026-12-13T00:00:00Z' },
      { id: 'new', photoUrl: 'c', reviewStatus: 'pending' as const, createdAt: '2026-12-12T00:00:00Z' },
    ]);
    expect(photos.map((p) => p.id)).toEqual(['new', 'old']);
  });
});

describe('admin challenge-detail metrics', () => {
  it('derives active, today, photo, cheer, and completion metrics', () => {
    const metrics = summarizeChallengeDetailMetrics({
      today: '2026-12-15',
      challenges: [
        { id: 'live', startsOn: '2026-12-10', endsOn: '2026-12-20' },
        { id: 'done', startsOn: '2026-12-01', endsOn: '2026-12-02' },
        { id: 'soon', startsOn: '2026-12-20', endsOn: '2026-12-27' },
      ],
      participants: [
        { challengeId: 'done', userId: 'ana' },
        { challengeId: 'done', userId: 'ben' },
        { challengeId: 'live', userId: 'ana' },
      ],
      checkins: [
        { challengeId: 'live', userId: 'ana', checkinDate: '2026-12-15', hasPhoto: true },
        { challengeId: 'live', userId: 'ben', checkinDate: '2026-12-15', hasPhoto: true, reviewStatus: 'rejected' },
        { challengeId: 'done', userId: 'ana', checkinDate: '2026-12-01', hasPhoto: true },
        { challengeId: 'done', userId: 'ana', checkinDate: '2026-12-02', hasPhoto: false },
        { challengeId: 'done', userId: 'ben', checkinDate: '2026-12-01', hasPhoto: false },
      ],
      cheerComments: 7,
    });
    expect(metrics).toEqual({
      activeChallenges: 1,
      todayCheckins: 1,
      photoCheckins: 2,
      cheerComments: 7,
      completionRatePercent: 50,
    });
  });

  it('keeps completion and cheer null without a basis', () => {
    const metrics = summarizeChallengeDetailMetrics({
      today: '2026-12-15',
      challenges: [{ id: 'live', startsOn: '2026-12-10', endsOn: '2026-12-20' }],
      participants: [{ challengeId: 'live', userId: 'ana' }],
      checkins: [],
      cheerComments: null,
    });
    expect(metrics.completionRatePercent).toBeNull();
    expect(metrics.cheerComments).toBeNull();
    expect(metrics.activeChallenges).toBe(1);
  });
});
