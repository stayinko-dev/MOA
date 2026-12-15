import { describe, expect, it } from 'vitest';
import { en } from '../i18n/en';
import { ko } from '../i18n/ko';
import { localizeAuthError } from '../features/auth/AuthScreen';
import {
  checklistComplete, firstConnectionChecklist, needsOnboarding,
  onboardingCompletionRate, toggleInterest,
} from '../features/onboarding/onboarding';
import {
  meetupRecommendationReasons, popularChallenges, recommendMeetups,
} from '../features/feed/homeDashboard';
import { weeklyStarts, type Meetup } from '../features/meetups/meetupsApi';
import {
  currentStreak, isChallengeCompleted, progressPercent, type Challenge,
} from '../features/challenges/challengesApi';
import { detectPersonalData } from '../features/safety/contentGuard';
import { computeFirstConnectionMetrics } from '../features/admin/firstConnectionMetrics';

/**
 * Core-journey integration tests: one member's path through signup
 * errors -> onboarding -> home recommendations -> meetup/group series
 * -> challenge check-ins -> safety guard -> admin metrics, exercised
 * through the same pure logic the screens call. Live account flows
 * (real Supabase rows, RLS) still need the manual E2E checklist in
 * docs/e2e-smoke.md; these tests pin the decision logic in between.
 */

const meetup = (patch: Partial<Meetup>): Meetup => ({
  id: 'm', communityId: 'c', communityName: 'C', topic: 'Books', title: 'T',
  description: '', startsAt: '2026-12-20T10:00:00.000Z', timezone: 'Asia/Seoul',
  location: null, capacity: null, priceKrw: 0, goingCount: 0, waitlistCount: 0, waitlistedByMe: false, rsvpedByMe: false,
  mine: false, member: true, joinPolicy: 'open', visibility: 'public',
  coverUrl: null, myRole: null, myStatus: null, past: false, sample: false,
  ...patch,
});

const challenge = (patch: Partial<Challenge>): Challenge => ({
  id: 'c', createdBy: 'u', title: 'T', description: '', topic: 'Running',
  dailyGoal: '', coverUrl: null, startsOn: '2026-12-15', endsOn: '2026-12-21',
  totalDays: 7, phase: 'active', participantCount: 0, joined: false,
  mine: false, myCheckinCount: 0, myProgress: 0, myStreak: 0,
  checkedInToday: false, completedByMe: false, ...patch,
});

describe('core journey: signup -> onboarding -> first connection', () => {
  it('never shows raw English server errors on the signup form', () => {
    for (const copy of [en.auth, ko.auth]) {
      expect(localizeAuthError('User already registered', copy))
        .toBe(copy.errorAlreadyRegistered);
      expect(localizeAuthError('Password should be at least 8 characters', copy))
        .toBe(copy.errorWeakPassword);
      expect(localizeAuthError('Load failed', copy)).toBe(copy.errorNetwork);
      expect(localizeAuthError('something unheard of', copy)).toBe(copy.errorGeneric);
    }
  });

  it('shows onboarding once, then home recommends by interest and city', () => {
    const fresh = {
      interests: [], city: '', onboardingCompletedAt: null, onboardingSkippedAt: null,
    };
    expect(needsOnboarding(fresh)).toBe(true);

    let interests: string[] = [];
    interests = toggleInterest(interests, 'Running');
    interests = toggleInterest(interests, 'Books');
    const done = { ...fresh, interests, city: 'Seoul', onboardingCompletedAt: '2026-12-15' };
    expect(needsOnboarding(done)).toBe(false);
    expect(needsOnboarding({ ...fresh, onboardingSkippedAt: '2026-12-15' })).toBe(false);

    const recommended = recommendMeetups([
      meetup({ id: 'far', topic: 'Movies', location: 'Busan', goingCount: 99 }),
      meetup({ id: 'near', topic: 'Running', location: 'Seoul, Han River' }),
    ], interests, 'Seoul');
    expect(recommended[0].id).toBe('near');
    expect(meetupRecommendationReasons(recommended[0], interests, 'Seoul'))
      .toEqual([
        { kind: 'interest', topic: 'Running' },
        { kind: 'same-area', city: 'Seoul' },
      ]);
  });

  it('checklist completes as meetup, group, post and challenge happen', () => {
    const start = firstConnectionChecklist({
      hasInterests: true, joinedMeetup: false, joinedGroup: false, wrotePost: false, joinedChallenge: false,
    });
    expect(checklistComplete(start)).toBe(false);
    const end = firstConnectionChecklist({
      hasInterests: true, joinedMeetup: true, joinedGroup: true, wrotePost: true, joinedChallenge: true,
    });
    expect(checklistComplete(end)).toBe(true);
    expect(onboardingCompletionRate(3, 1)).toBe(0.75);
    expect(onboardingCompletionRate(null, 1)).toBeNull();
  });
});

describe('core journey: group series, challenge, safety, admin', () => {
  it('weekly group meetups expand to one row per week, clamped', () => {
    const starts = weeklyStarts('2026-12-20T01:00:00.000Z', 4);
    expect(starts).toHaveLength(4);
    expect(starts[1]).toBe('2026-12-27T01:00:00.000Z');
    expect(weeklyStarts('2026-12-20T01:00:00.000Z', 99)).toHaveLength(12);
    expect(weeklyStarts('not-a-date', 4)).toEqual([]);
  });

  it('challenge check-ins drive streak, progress and completion', () => {
    const dates = ['2026-12-13', '2026-12-14', '2026-12-15'];
    expect(currentStreak(dates, '2026-12-15')).toBe(3);
    expect(currentStreak(dates, '2026-12-16')).toBe(3); // yesterday keeps it alive
    expect(currentStreak(dates, '2026-12-17')).toBe(0);
    expect(progressPercent(3, 7)).toBe(43);
    expect(isChallengeCompleted(7, 7)).toBe(true);
    expect(popularChallenges([
      challenge({ id: 'ended', phase: 'ended', participantCount: 99 }),
      challenge({ id: 'live', participantCount: 2 }),
    ], ['Running']).map((c) => c.id)).toEqual(['live']);
  });

  it('public writing blocks contact details (report path stays clean)', () => {
    expect(detectPersonalData('see you Saturday at the cafe')).toEqual([]);
    expect(detectPersonalData('call me 010-1234-5678')).toContain('phone');
    expect(detectPersonalData('mail me at a@b.com')).toContain('email');
  });

  it('admin first-connection metrics derive from real event rows only', () => {
    const metrics = computeFirstConnectionMetrics(
      [
        { id: 'u1', createdAt: '2026-12-01T00:00:00.000Z' },
        { id: 'u2', createdAt: '2026-12-01T00:00:00.000Z' },
      ],
      [
        { userId: 'u1', kind: 'meetup', createdAt: '2026-12-01T01:00:00.000Z' },
        { userId: 'u1', kind: 'message', createdAt: '2026-12-08T01:00:00.000Z' },
      ],
      new Date('2026-12-15T00:00:00.000Z'),
    );
    expect(metrics.sampleSize).toBe(2);
    expect(metrics.connectedCount).toBe(1);
    expect(metrics.medianMinutes).toBe(60);
    expect(metrics.firstDayRate).toBe(0.5);
    expect(metrics.sevenDayReturnRate).toBe(0.5);
    // Signup attempts are not recorded anywhere: never faked.
    expect(metrics.signupCompletionRate).toBeNull();
  });
});
