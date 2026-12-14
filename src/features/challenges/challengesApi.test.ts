import { describe, expect, it } from 'vitest';
import {
  challengePhase, currentStreak, isChallengeCompleted, isMissingTableError,
  progressPercent, totalChallengeDays,
} from './challengesApi';

describe('challenge date math', () => {
  it('counts inclusive days', () => {
    expect(totalChallengeDays('2026-12-14', '2026-12-14')).toBe(1);
    expect(totalChallengeDays('2026-12-14', '2026-12-27')).toBe(14);
    expect(totalChallengeDays('2026-12-30', '2027-01-02')).toBe(4);
  });

  it('derives phase from today', () => {
    expect(challengePhase('2026-12-15', '2026-12-20', '2026-12-14')).toBe('upcoming');
    expect(challengePhase('2026-12-14', '2026-12-20', '2026-12-14')).toBe('active');
    expect(challengePhase('2026-12-01', '2026-12-13', '2026-12-14')).toBe('ended');
  });
});

describe('streaks and progress', () => {
  it('counts a streak ending today', () => {
    expect(currentStreak(
      ['2026-12-12', '2026-12-13', '2026-12-14'], '2026-12-14',
    )).toBe(3);
  });

  it('keeps yesterday-ending streak alive before today check-in', () => {
    expect(currentStreak(['2026-12-12', '2026-12-13'], '2026-12-14')).toBe(2);
  });

  it('breaks on a missed day', () => {
    expect(currentStreak(['2026-12-11', '2026-12-13', '2026-12-14'], '2026-12-14')).toBe(2);
    expect(currentStreak([], '2026-12-14')).toBe(0);
  });

  it('caps progress and requires every day for the badge', () => {
    expect(progressPercent(7, 14)).toBe(50);
    expect(progressPercent(20, 14)).toBe(100);
    expect(isChallengeCompleted(13, 14)).toBe(false);
    expect(isChallengeCompleted(14, 14)).toBe(true);
  });
});

describe('migration-pending detection', () => {
  it('recognizes missing-table errors only', () => {
    expect(isMissingTableError({ code: '42P01' })).toBe(true);
    expect(isMissingTableError({ code: 'PGRST205' })).toBe(true);
    expect(isMissingTableError(new Error('relation "public.challenges" does not exist'))).toBe(true);
    expect(isMissingTableError({ code: '42501' })).toBe(false);
    expect(isMissingTableError(null)).toBe(false);
  });
});
