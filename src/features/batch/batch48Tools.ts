import { placeKey } from './batch18Tools';

/**
 * Batch unit 48 pure logic, no migration:
 * 1. Meetup place favorites, strengthened: batch 18 kept
 *    favorite place labels on this device and listed the
 *    upcoming meetups there. This adds a digest over the
 *    same device list — this week's count, the next meetup,
 *    quiet favorites with nothing coming up, and repeat
 *    places worth favoriting. Favorites stay device-only;
 *    nothing is stored or reported server-side.
 * 2. Group new-member onboarding checklist: steps judged
 *    from real loaded signals (announcements read, my board
 *    post, my RSVP) plus one manual step kept on this
 *    device. Steps the group cannot offer yet (no
 *    announcements, no upcoming meetup) are unavailable,
 *    never counted against the member.
 * 3. Challenge goal helper: duration presets and an honest
 *    read of the create form — total days, the 80% target
 *    and miss allowance, difficulty by length, and whether
 *    the daily goal names a measurable amount. Guidance
 *    only; the creator still picks the dates and goal.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Favorite places,
 * checklist state, and goal text are never reported.
 */

// --- 1. Place favorites digest --------------------------------------

export type PlaceDigestMeetup = {
  id: string;
  title: string;
  startsAt: string;
  location: string | null;
  past?: boolean;
  sample?: boolean;
  seed?: boolean;
};

export type FavoritePlaceDigestRow = {
  key: string;
  label: string;
  upcomingCount: number;
  thisWeekCount: number;
  nextMeetup: { id: string; title: string; startsAt: string } | null;
  quiet: boolean;
};

export type PlaceSuggestion = {
  key: string;
  label: string;
  upcomingCount: number;
  totalCount: number;
  nextStartsAt: string | null;
};

export type PlaceFavoritesDigest = {
  favoriteCount: number;
  upcomingAtFavorites: number;
  thisWeekAtFavorites: number;
  /** Favorite places with nothing upcoming, labels only. */
  quietFavorites: string[];
  nextMeetup: {
    id: string; title: string; startsAt: string; place: string;
  } | null;
  rows: FavoritePlaceDigestRow[];
  /** Repeat places not favorited yet, best first. */
  suggestions: PlaceSuggestion[];
};

export function buildPlaceFavoritesDigest(input: {
  meetups: PlaceDigestMeetup[];
  favoriteKeys: string[];
  now?: Date;
}): PlaceFavoritesDigest {
  const now = input.now ?? new Date();
  const weekEnd = now.getTime() + 7 * 86_400_000;
  const favorites = [...new Set(
    input.favoriteKeys.map(placeKey).filter(Boolean))];
  const favoriteSet = new Set(favorites);
  const real = input.meetups.filter(
    (meetup) => !meetup.sample && !meetup.seed && placeKey(meetup.location));
  const upcoming = real.filter((meetup) => {
    const time = new Date(meetup.startsAt).getTime();
    return !meetup.past && Number.isFinite(time) && time >= now.getTime();
  }).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const labelOf = (key: string) => {
    const found = real.find((meetup) => placeKey(meetup.location) === key);
    return found
      ? (found.location ?? '').trim().replace(/\s+/g, ' ')
      : key;
  };

  const rows: FavoritePlaceDigestRow[] = favorites.map((key) => {
    const mine = upcoming.filter(
      (meetup) => placeKey(meetup.location) === key);
    const first = mine[0];
    return {
      key,
      label: labelOf(key),
      upcomingCount: mine.length,
      thisWeekCount: mine.filter(
        (meetup) => new Date(meetup.startsAt).getTime() <= weekEnd).length,
      nextMeetup: first
        ? { id: first.id, title: first.title, startsAt: first.startsAt }
        : null,
      quiet: mine.length === 0,
    };
  }).sort((a, b) => b.upcomingCount - a.upcomingCount
    || (a.nextMeetup?.startsAt ?? '9999')
      .localeCompare(b.nextMeetup?.startsAt ?? '9999')
    || a.label.localeCompare(b.label));

  const atFavorites = upcoming.filter(
    (meetup) => favoriteSet.has(placeKey(meetup.location)));
  const next = atFavorites[0];

  const byPlace = new Map<string, PlaceSuggestion>();
  for (const meetup of real) {
    const key = placeKey(meetup.location);
    if (favoriteSet.has(key)) continue;
    const entry = byPlace.get(key) ?? {
      key,
      label: labelOf(key),
      upcomingCount: 0,
      totalCount: 0,
      nextStartsAt: null,
    };
    entry.totalCount += 1;
    byPlace.set(key, entry);
  }
  for (const meetup of upcoming) {
    const entry = byPlace.get(placeKey(meetup.location));
    if (!entry) continue;
    entry.upcomingCount += 1;
    if (!entry.nextStartsAt || meetup.startsAt < entry.nextStartsAt) {
      entry.nextStartsAt = meetup.startsAt;
    }
  }
  const suggestions = [...byPlace.values()]
    .filter((place) => place.upcomingCount >= 2 || place.totalCount >= 3)
    .sort((a, b) => b.upcomingCount - a.upcomingCount
      || b.totalCount - a.totalCount
      || a.label.localeCompare(b.label))
    .slice(0, 3);

  return {
    favoriteCount: favorites.length,
    upcomingAtFavorites: atFavorites.length,
    thisWeekAtFavorites: atFavorites.filter(
      (meetup) => new Date(meetup.startsAt).getTime() <= weekEnd).length,
    quietFavorites: rows.filter((row) => row.quiet)
      .map((row) => row.label),
    nextMeetup: next
      ? {
        id: next.id,
        title: next.title,
        startsAt: next.startsAt,
        place: labelOf(placeKey(next.location)),
      }
      : null,
    rows,
    suggestions,
  };
}

// --- 2. Group new-member onboarding checklist -----------------------

export type OnboardingStepId =
  | 'joined' | 'announcements' | 'intro' | 'rsvp' | 'members';

export type OnboardingStepState = 'done' | 'todo' | 'unavailable';

export type OnboardingStep = {
  id: OnboardingStepId;
  state: OnboardingStepState;
  /** True when the member can tick it by hand on this device. */
  manual: boolean;
};

export type GroupOnboardingChecklist = {
  steps: OnboardingStep[];
  doneCount: number;
  /** Steps that can actually be done; unavailable excluded. */
  totalCount: number;
  percent: number;
  nextStepId: OnboardingStepId | null;
  /** Days since joining, null when the join date is unknown. */
  joinedDaysAgo: number | null;
  /** Joined within 30 days, or join date unknown. */
  isNewMember: boolean;
  allDone: boolean;
};

export type OnboardingDeviceState = {
  checked: string[];
  dismissed: boolean;
};

export function parseOnboardingState(
  raw: string | null,
): OnboardingDeviceState {
  try {
    const parsed = JSON.parse(raw ?? 'null') as unknown;
    if (!parsed || typeof parsed !== 'object') {
      return { checked: [], dismissed: false };
    }
    const record = parsed as Record<string, unknown>;
    return {
      checked: Array.isArray(record.checked)
        ? record.checked.filter(
          (item): item is string => typeof item === 'string')
        : [],
      dismissed: record.dismissed === true,
    };
  } catch {
    return { checked: [], dismissed: false };
  }
}

export function toggleOnboardingStep(
  state: OnboardingDeviceState,
  stepId: string,
): OnboardingDeviceState {
  const checked = state.checked.includes(stepId)
    ? state.checked.filter((item) => item !== stepId)
    : [...state.checked, stepId];
  return { ...state, checked };
}

export function buildGroupOnboardingChecklist(input: {
  member: boolean;
  joinedAt?: string | null;
  announcementCount: number;
  unreadAnnouncements: number;
  myBoardPostCount: number;
  upcomingMeetupCount: number;
  myRsvpCount: number;
  manualChecked: string[];
  now?: Date;
}): GroupOnboardingChecklist {
  const now = input.now ?? new Date();
  const manual = new Set(input.manualChecked);
  const joinedTime = input.joinedAt
    ? new Date(input.joinedAt).getTime() : Number.NaN;
  const joinedDaysAgo = Number.isFinite(joinedTime)
    ? Math.max(0, Math.floor((now.getTime() - joinedTime) / 86_400_000))
    : null;

  const steps: OnboardingStep[] = [
    {
      id: 'joined',
      state: input.member ? 'done' : 'todo',
      manual: false,
    },
    {
      id: 'announcements',
      state: input.announcementCount === 0
        ? 'unavailable'
        : input.unreadAnnouncements === 0 || manual.has('announcements')
          ? 'done' : 'todo',
      manual: true,
    },
    {
      id: 'intro',
      state: input.myBoardPostCount > 0 ? 'done' : 'todo',
      manual: false,
    },
    {
      id: 'rsvp',
      state: input.upcomingMeetupCount === 0
        ? 'unavailable'
        : input.myRsvpCount > 0 ? 'done' : 'todo',
      manual: false,
    },
    {
      id: 'members',
      state: manual.has('members') ? 'done' : 'todo',
      manual: true,
    },
  ];
  const counted = steps.filter((step) => step.state !== 'unavailable');
  const doneCount = counted.filter((step) => step.state === 'done').length;
  return {
    steps,
    doneCount,
    totalCount: counted.length,
    percent: counted.length === 0
      ? 100 : Math.round((doneCount / counted.length) * 100),
    nextStepId: steps.find((step) => step.state === 'todo')?.id ?? null,
    joinedDaysAgo,
    isNewMember: joinedDaysAgo === null || joinedDaysAgo <= 30,
    allDone: counted.length > 0 && doneCount === counted.length,
  };
}

// --- 3. Challenge goal helper ----------------------------------------

export const CHALLENGE_DURATION_PRESETS = [7, 14, 30] as const;

export type ChallengeGoalLevel = 'light' | 'standard' | 'steady' | 'long';
export type ChallengeGoalTipId =
  | 'add-number' | 'shorten-goal' | 'long-duration' | 'good';

export type ChallengeGoalPlan = {
  /** Null when the dates are missing or reversed. */
  totalDays: number | null;
  weeks: number | null;
  level: ChallengeGoalLevel | null;
  /** Check-ins needed for an 80% finish. */
  target80: number | null;
  /** Days that can be missed and still reach 80%. */
  missAllowance: number | null;
  goalHasNumber: boolean;
  tips: ChallengeGoalTipId[];
  presets: { days: number; endsOn: string }[];
};

function parseDateKey(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const time = Date.UTC(
    Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isFinite(time) ? time : null;
}

function dateKeyOf(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

/** End date for a duration preset starting on startsOn. */
export function challengeEndsOnForDuration(
  startsOn: string,
  days: number,
): string | null {
  const start = parseDateKey(startsOn);
  if (start === null || !Number.isInteger(days) || days < 1) return null;
  return dateKeyOf(start + (days - 1) * 86_400_000);
}

export function planChallengeGoal(input: {
  startsOn: string;
  endsOn: string;
  dailyGoal: string;
}): ChallengeGoalPlan {
  const start = parseDateKey(input.startsOn);
  const end = parseDateKey(input.endsOn);
  const totalDays = start !== null && end !== null && end >= start
    ? Math.round((end - start) / 86_400_000) + 1
    : null;
  const goal = input.dailyGoal.trim();
  const goalHasNumber = /\d/.test(goal);
  const tips: ChallengeGoalTipId[] = [];
  if (goal.length > 0 && !goalHasNumber) tips.push('add-number');
  if (goal.length > 60) tips.push('shorten-goal');
  if (totalDays !== null && totalDays > 45) tips.push('long-duration');
  if (tips.length === 0 && goal.length > 0) tips.push('good');
  const target80 = totalDays === null
    ? null : Math.ceil(totalDays * 0.8);
  return {
    totalDays,
    weeks: totalDays === null ? null : Math.ceil(totalDays / 7),
    level: totalDays === null ? null
      : totalDays <= 7 ? 'light'
        : totalDays <= 21 ? 'standard'
          : totalDays <= 45 ? 'steady' : 'long',
    target80,
    missAllowance: totalDays === null || target80 === null
      ? null : totalDays - target80,
    goalHasNumber,
    tips,
    presets: CHALLENGE_DURATION_PRESETS.flatMap((days) => {
      const endsOn = challengeEndsOnForDuration(input.startsOn, days);
      return endsOn ? [{ days, endsOn }] : [];
    }),
  };
}

// --- Admin aggregates ------------------------------------------------

export type Batch48AdminMetrics = {
  placeUpcomingWithPlace: number | null;
  placeDistinctUpcoming: number | null;
  placeRepeatUpcoming: number | null;
  onboardingNewMembers30d: number | null;
  onboardingGroupsWithNew30d: number | null;
  onboardingPendingApprovals: number | null;
  goalChallengesCreated30d: number | null;
  goalShortChallenges: number | null;
  goalLongChallenges: number | null;
};

export const BATCH48_ADMIN_UNAVAILABLE: Batch48AdminMetrics = {
  placeUpcomingWithPlace: null,
  placeDistinctUpcoming: null,
  placeRepeatUpcoming: null,
  onboardingNewMembers30d: null,
  onboardingGroupsWithNew30d: null,
  onboardingPendingApprovals: null,
  goalChallengesCreated30d: null,
  goalShortChallenges: null,
  goalLongChallenges: null,
};

export function summarizeBatch48AdminMetrics(input: {
  events: {
    startsAt: string; location: string | null; seed?: boolean;
  }[] | null;
  memberships: {
    communityId: string; createdAt: string; status: string;
  }[] | null;
  challenges: {
    startsOn: string; endsOn: string;
    createdAt?: string | null; seed?: boolean;
  }[] | null;
  now?: Date;
}): Batch48AdminMetrics {
  const now = input.now ?? new Date();
  const since30d = now.getTime() - 30 * 86_400_000;
  const within30d = (value: string | null | undefined) => {
    if (!value) return false;
    const time = new Date(value).getTime();
    return Number.isFinite(time) && time >= since30d
      && time <= now.getTime();
  };

  let placeUpcomingWithPlace: number | null = null;
  let placeDistinctUpcoming: number | null = null;
  let placeRepeatUpcoming: number | null = null;
  if (input.events) {
    const counts = new Map<string, number>();
    placeUpcomingWithPlace = 0;
    for (const event of input.events) {
      const time = new Date(event.startsAt).getTime();
      const key = placeKey(event.location);
      if (event.seed || !key || !Number.isFinite(time)
        || time < now.getTime()) continue;
      placeUpcomingWithPlace += 1;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    placeDistinctUpcoming = counts.size;
    placeRepeatUpcoming = [...counts.values()]
      .filter((count) => count >= 2).length;
  }

  let onboardingNewMembers30d: number | null = null;
  let onboardingGroupsWithNew30d: number | null = null;
  let onboardingPendingApprovals: number | null = null;
  if (input.memberships) {
    const fresh = input.memberships.filter(
      (row) => row.status === 'active' && within30d(row.createdAt));
    onboardingNewMembers30d = fresh.length;
    onboardingGroupsWithNew30d = new Set(
      fresh.map((row) => row.communityId).filter(Boolean)).size;
    onboardingPendingApprovals = input.memberships.filter(
      (row) => row.status === 'pending').length;
  }

  let goalChallengesCreated30d: number | null = null;
  let goalShortChallenges: number | null = null;
  let goalLongChallenges: number | null = null;
  if (input.challenges) {
    const real = input.challenges.filter((row) => !row.seed);
    goalChallengesCreated30d = real.filter(
      (row) => within30d(row.createdAt)).length;
    let short = 0;
    let long = 0;
    for (const row of real) {
      const start = parseDateKey(row.startsOn);
      const end = parseDateKey(row.endsOn);
      if (start === null || end === null || end < start) continue;
      const days = Math.round((end - start) / 86_400_000) + 1;
      if (days <= 14) short += 1;
      if (days >= 30) long += 1;
    }
    goalShortChallenges = short;
    goalLongChallenges = long;
  }

  return {
    placeUpcomingWithPlace,
    placeDistinctUpcoming,
    placeRepeatUpcoming,
    onboardingNewMembers30d,
    onboardingGroupsWithNew30d,
    onboardingPendingApprovals,
    goalChallengesCreated30d,
    goalShortChallenges,
    goalLongChallenges,
  };
}
