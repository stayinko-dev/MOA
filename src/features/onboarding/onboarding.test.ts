import { describe, expect, it } from 'vitest';
import {
  checklistComplete, checklistProgress, firstConnectionChecklist,
  needsOnboarding, nextChecklistItem,
  onboardingCompletionRate, parsePendingOnboarding, pendingOnboardingKey,
  serializePendingOnboarding, toggleInterest,
} from './onboarding';

const fresh = { interests: [], city: '', onboardingCompletedAt: null, onboardingSkippedAt: null };

describe('needsOnboarding', () => {
  it('shows onboarding to a fresh profile', () => {
    expect(needsOnboarding(fresh)).toBe(true);
  });
  it('never re-shows after completion or skip', () => {
    expect(needsOnboarding({ ...fresh, onboardingCompletedAt: '2026-12-15T00:00:00Z' })).toBe(false);
    expect(needsOnboarding({ ...fresh, onboardingSkippedAt: '2026-12-15T00:00:00Z' })).toBe(false);
  });
  it('treats an already set-up profile as done (pre-migration fallback)', () => {
    expect(needsOnboarding({ ...fresh, interests: ['Books'] })).toBe(false);
    expect(needsOnboarding({ ...fresh, city: 'Seoul' })).toBe(false);
  });
});

describe('toggleInterest', () => {
  it('adds and removes, capped at 10', () => {
    expect(toggleInterest([], 'Books')).toEqual(['Books']);
    expect(toggleInterest(['Books'], 'Books')).toEqual([]);
    const ten = Array.from({ length: 10 }, (_, i) => `t${i}`);
    expect(toggleInterest(ten, 'extra')).toEqual(ten);
  });
});

describe('firstConnectionChecklist', () => {
  it('maps activity to done flags, group included', () => {
    const items = firstConnectionChecklist({
      hasInterests: true, joinedMeetup: false, joinedGroup: true,
      wrotePost: true, joinedChallenge: false,
    });
    expect(items.map((i) => i.id))
      .toEqual(['interests', 'meetup', 'group', 'post', 'challenge']);
    expect(items.map((i) => i.done)).toEqual([true, false, true, true, false]);
    expect(checklistComplete(items)).toBe(false);
    expect(checklistProgress(items)).toEqual({ done: 3, total: 5 });
    expect(nextChecklistItem(items)?.id).toBe('meetup');
    const complete = firstConnectionChecklist({
      hasInterests: true, joinedMeetup: true, joinedGroup: true,
      wrotePost: true, joinedChallenge: true,
    });
    expect(checklistComplete(complete)).toBe(true);
    expect(nextChecklistItem(complete)).toBeNull();
  });
});

describe('onboardingCompletionRate', () => {
  it('is null until there is data, never a fake zero', () => {
    expect(onboardingCompletionRate(null, 3)).toBeNull();
    expect(onboardingCompletionRate(0, 0)).toBeNull();
    expect(onboardingCompletionRate(3, 1)).toBe(0.75);
  });
});

describe('pending onboarding (local-first retry)', () => {
  it('round-trips picks and rejects malformed payloads', () => {
    const raw = serializePendingOnboarding({ interests: ['Books', 'Books'], city: ' Seoul ', skipped: false });
    expect(parsePendingOnboarding(raw)).toEqual({ interests: ['Books'], city: 'Seoul', skipped: false });
    expect(pendingOnboardingKey('u1')).toBe('moa-onboarding-pending-u1');
    expect(parsePendingOnboarding(null)).toBeNull();
    expect(parsePendingOnboarding('not json')).toBeNull();
    expect(parsePendingOnboarding('{"interests":"Books","city":"Seoul","skipped":false}')).toBeNull();
  });
});
