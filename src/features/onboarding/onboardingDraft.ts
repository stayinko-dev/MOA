/**
 * Mid-onboarding draft kept on this device: leaving halfway and coming
 * back resumes the same picks instead of starting over. Pure parsing
 * so the resume behavior is testable without a browser.
 */
export type OnboardingDraft = { interests: string[]; city: string };

export function onboardingDraftKey(profileId: string): string {
  return `moa-onboarding-draft-${profileId}`;
}

export function parseOnboardingDraft(
  raw: string | null,
  fallback: OnboardingDraft,
): OnboardingDraft {
  if (!raw) return fallback;
  try {
    const draft = JSON.parse(raw) as Partial<OnboardingDraft> | null;
    const interests = Array.isArray(draft?.interests)
      ? draft.interests.filter((item): item is string => typeof item === 'string')
      : [];
    return {
      interests: interests.length > 0 ? interests : fallback.interests,
      city: typeof draft?.city === 'string' && draft.city ? draft.city : fallback.city,
    };
  } catch {
    return fallback;
  }
}

export function serializeOnboardingDraft(draft: OnboardingDraft): string {
  return JSON.stringify({ interests: draft.interests, city: draft.city });
}
