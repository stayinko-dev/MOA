/**
 * Profile unit pure logic: completeness, featured (primary) interest,
 * follow-list shaping, and member activity tabs. Kept free of Supabase
 * so the rules are unit-testable and shared by my profile, member
 * profiles, and the admin aggregates.
 */

export type ProfileCompletenessInput = {
  avatarPath?: string | null;
  avatarUrl?: string | null;
  displayName: string;
  bio: string;
  city: string;
  interests: string[];
  primaryInterest: string | null;
};

export type CompletenessKey =
  | 'photo' | 'displayName' | 'bio' | 'city' | 'interests' | 'primaryInterest';

export type ProfileCompleteness = {
  /** 0-100, rounded. */
  percent: number;
  done: CompletenessKey[];
  missing: CompletenessKey[];
  complete: boolean;
};

const COMPLETENESS_KEYS: CompletenessKey[] = [
  'photo', 'displayName', 'bio', 'city', 'interests', 'primaryInterest',
];

/**
 * A profile counts as complete when it has a photo, a display name, a
 * bio, a city, at least one interest, and a featured interest chosen
 * from those interests. Username/language/visibility always exist, so
 * they never gate completeness.
 */
export function profileCompleteness(
  input: ProfileCompletenessInput,
): ProfileCompleteness {
  const interests = [...new Set(input.interests.map((t) => t.trim()).filter(Boolean))];
  const checks: Record<CompletenessKey, boolean> = {
    photo: !!(input.avatarPath || input.avatarUrl),
    displayName: input.displayName.trim().length > 0,
    bio: input.bio.trim().length > 0,
    city: input.city.trim().length > 0,
    interests: interests.length > 0,
    primaryInterest: !!input.primaryInterest
      && interests.includes(input.primaryInterest),
  };
  const done = COMPLETENESS_KEYS.filter((key) => checks[key]);
  const missing = COMPLETENESS_KEYS.filter((key) => !checks[key]);
  return {
    percent: Math.round((done.length / COMPLETENESS_KEYS.length) * 100),
    done,
    missing,
    complete: missing.length === 0,
  };
}

/**
 * The featured interest must be one of the chosen interests; anything
 * else (removed interest, stale value) normalizes to null so the UI
 * never highlights an interest the member no longer lists.
 */
export function normalizePrimaryInterest(
  primaryInterest: string | null | undefined,
  interests: string[],
): string | null {
  if (!primaryInterest) return null;
  const clean = primaryInterest.trim();
  return interests.includes(clean) ? clean : null;
}

/** Interests with the featured one first, the rest in chosen order. */
export function orderedInterests(
  interests: string[],
  primaryInterest: string | null,
): string[] {
  const unique = [...new Set(interests.map((t) => t.trim()).filter(Boolean))];
  const primary = normalizePrimaryInterest(primaryInterest, unique);
  if (!primary) return unique;
  return [primary, ...unique.filter((t) => t !== primary)];
}

export type FollowListEntry = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  primaryInterest: string | null;
  /** True when I already follow this member (active). */
  following: boolean;
  isMe: boolean;
};

/** Dedupe by member id, drop rows without a visible profile, keep order. */
export function shapeFollowList(
  entries: (FollowListEntry | null | undefined)[],
): FollowListEntry[] {
  const seen = new Set<string>();
  const out: FollowListEntry[] = [];
  for (const entry of entries) {
    if (!entry || !entry.id || seen.has(entry.id)) continue;
    seen.add(entry.id);
    out.push(entry);
  }
  return out;
}

export type MemberActivityTab = 'posts' | 'meetups' | 'challenges';

export type MemberMeetupActivity = {
  id: string;
  title: string;
  startsAt: string;
  location: string;
  role: 'host' | 'going' | 'waitlisted';
};

export type MemberChallengeActivity = {
  id: string;
  title: string;
  topic: string;
  startsOn: string;
  endsOn: string;
  role: 'creator' | 'participant';
};

/** Upcoming first for meetups (soonest first), then past (newest first). */
export function sortMeetupActivity(
  items: MemberMeetupActivity[],
  now: Date = new Date(),
): MemberMeetupActivity[] {
  const at = (item: MemberMeetupActivity) => new Date(item.startsAt).getTime();
  const upcoming = items
    .filter((item) => at(item) >= now.getTime())
    .sort((a, b) => at(a) - at(b));
  const past = items
    .filter((item) => at(item) < now.getTime())
    .sort((a, b) => at(b) - at(a));
  const seen = new Set<string>();
  return [...upcoming, ...past].filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

/** Running/upcoming challenges first (earliest end), then finished. */
export function sortChallengeActivity(
  items: MemberChallengeActivity[],
  today: string = new Date().toISOString().slice(0, 10),
): MemberChallengeActivity[] {
  const active = items
    .filter((item) => item.endsOn >= today)
    .sort((a, b) => a.endsOn.localeCompare(b.endsOn));
  const finished = items
    .filter((item) => item.endsOn < today)
    .sort((a, b) => b.endsOn.localeCompare(a.endsOn));
  const seen = new Set<string>();
  return [...active, ...finished].filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

/**
 * Admin aggregate over profile rows the dashboard can read. Returns
 * nulls (preparing) when there are no rows to judge, never fake zeros
 * for the average.
 */
export function summarizeProfileCompleteness(
  rows: ProfileCompletenessInput[],
): { complete: number; averagePercent: number | null; withPrimary: number } {
  if (rows.length === 0) {
    return { complete: 0, averagePercent: null, withPrimary: 0 };
  }
  let complete = 0;
  let total = 0;
  let withPrimary = 0;
  for (const row of rows) {
    const result = profileCompleteness(row);
    if (result.complete) complete += 1;
    total += result.percent;
    if (normalizePrimaryInterest(row.primaryInterest, row.interests)) {
      withPrimary += 1;
    }
  }
  return {
    complete,
    averagePercent: Math.round(total / rows.length),
    withPrimary,
  };
}
