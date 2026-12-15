/**
 * Onboarding + first-connection checklist logic (pure, unit-tested).
 *
 * Onboarding state lives on profiles (20261215_onboarding_unit.sql):
 * onboarding_completed_at / onboarding_skipped_at. Until that migration
 * is applied the columns read as null, so the client falls back to the
 * profile itself: a member who already picked interests or a city has
 * clearly been through setup and is never shown onboarding again.
 */
export type OnboardingProfile = {
  interests: string[];
  city: string;
  onboardingCompletedAt: string | null;
  onboardingSkippedAt: string | null;
};

export const MAX_ONBOARDING_INTERESTS = 10;

/** Region shortcuts; free text stays possible in the form. */
export const ONBOARDING_CITIES = [
  'Seoul', 'Busan', 'Incheon', 'Daegu', 'Gwangju', 'Daejeon', 'Jeju', 'Online',
] as const;

export function needsOnboarding(profile: OnboardingProfile): boolean {
  if (profile.onboardingCompletedAt || profile.onboardingSkippedAt) return false;
  // Pre-migration fallback / existing members: a set-up profile is done.
  if (profile.interests.length > 0 || profile.city.trim()) return false;
  return true;
}

/**
 * Local-first onboarding: when the server save fails (network, RLS,
 * missing profile row) the member still enters home with their picks,
 * and the pending payload is retried in the background on next load.
 * Onboarding must never trap a signed-in member on the setup screen.
 */
export type PendingOnboarding = {
  interests: string[];
  city: string;
  skipped: boolean;
};

export function pendingOnboardingKey(userId: string): string {
  return `moa-onboarding-pending-${userId}`;
}

export function serializePendingOnboarding(pending: PendingOnboarding): string {
  return JSON.stringify({
    interests: [...new Set(pending.interests)].slice(0, MAX_ONBOARDING_INTERESTS),
    city: pending.city.trim().slice(0, 100),
    skipped: pending.skipped,
  });
}

export function parsePendingOnboarding(raw: string | null): PendingOnboarding | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<PendingOnboarding>;
    if (!Array.isArray(value.interests) || typeof value.city !== 'string'
      || typeof value.skipped !== 'boolean') return null;
    return {
      interests: value.interests.filter((t): t is string => typeof t === 'string')
        .slice(0, MAX_ONBOARDING_INTERESTS),
      city: value.city.slice(0, 100),
      skipped: value.skipped,
    };
  } catch {
    return null;
  }
}

export function toggleInterest(selected: string[], topic: string): string[] {
  if (selected.includes(topic)) return selected.filter((t) => t !== topic);
  if (selected.length >= MAX_ONBOARDING_INTERESTS) return selected;
  return [...selected, topic];
}

export type FirstActivity = {
  hasInterests: boolean;
  joinedMeetup: boolean;
  joinedGroup: boolean;
  wrotePost: boolean;
  joinedChallenge: boolean;
};

export type ChecklistItem = {
  id: 'interests' | 'meetup' | 'group' | 'post' | 'challenge';
  done: boolean;
};

export function firstConnectionChecklist(activity: FirstActivity): ChecklistItem[] {
  return [
    { id: 'interests', done: activity.hasInterests },
    { id: 'meetup', done: activity.joinedMeetup },
    { id: 'group', done: activity.joinedGroup },
    { id: 'post', done: activity.wrotePost },
    { id: 'challenge', done: activity.joinedChallenge },
  ];
}

export function checklistComplete(items: ChecklistItem[]): boolean {
  return items.every((item) => item.done);
}

/** Done/total for the progress line; total is never zero in practice. */
export function checklistProgress(items: ChecklistItem[]): {
  done: number; total: number;
} {
  return { done: items.filter((item) => item.done).length, total: items.length };
}

/** The one next step to highlight: first unfinished item, or null. */
export function nextChecklistItem(items: ChecklistItem[]): ChecklistItem | null {
  return items.find((item) => !item.done) ?? null;
}

/** Admin onboarding completion: completed / (completed + skipped). */
export function onboardingCompletionRate(
  completed: number | null, skipped: number | null,
): number | null {
  if (completed === null || skipped === null) return null;
  const total = completed + skipped;
  return total === 0 ? null : completed / total;
}
