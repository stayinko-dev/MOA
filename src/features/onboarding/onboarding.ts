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

export function toggleInterest(selected: string[], topic: string): string[] {
  if (selected.includes(topic)) return selected.filter((t) => t !== topic);
  if (selected.length >= MAX_ONBOARDING_INTERESTS) return selected;
  return [...selected, topic];
}

export type FirstActivity = {
  hasInterests: boolean;
  joinedMeetup: boolean;
  wrotePost: boolean;
  joinedChallenge: boolean;
};

export type ChecklistItem = {
  id: 'interests' | 'meetup' | 'post' | 'challenge';
  done: boolean;
};

export function firstConnectionChecklist(activity: FirstActivity): ChecklistItem[] {
  return [
    { id: 'interests', done: activity.hasInterests },
    { id: 'meetup', done: activity.joinedMeetup },
    { id: 'post', done: activity.wrotePost },
    { id: 'challenge', done: activity.joinedChallenge },
  ];
}

export function checklistComplete(items: ChecklistItem[]): boolean {
  return items.every((item) => item.done);
}

/** Admin onboarding completion: completed / (completed + skipped). */
export function onboardingCompletionRate(
  completed: number | null, skipped: number | null,
): number | null {
  if (completed === null || skipped === null) return null;
  const total = completed + skipped;
  return total === 0 ? null : completed / total;
}
