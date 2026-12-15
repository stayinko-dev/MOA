/**
 * Batch unit 18 pure logic, no migration:
 * 1. Follower activity card: follows rows where I am the
 *    followed member are readable under "follows read", and
 *    the home feed already loads recent posts, so new posts
 *    by my followers derive client-side. "New" is measured
 *    against a device-only last-seen stamp; no server
 *    notification is faked.
 * 2. Meetup place favorites: community_events.location is
 *    free text, so a favorite is the normalized place label
 *    kept on this device only (no schema to store it
 *    server-side). Upcoming meetups at favorite places and
 *    place counts derive from loaded meetups.
 * 3. Challenge goal projection: my check-in count, the
 *    period, and today give an honest pace — projected
 *    final count at the current rate, the date the goal
 *    would be reached, and whether that lands inside the
 *    period. No check-ins yet means no projection, not a
 *    made-up one.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Device-only favorites
 * are never reported to admin.
 */

const DAY_MS = 24 * 3600_000;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function parseDay(isoDay: string): number {
  const [y, m, d] = isoDay.split('-').map(Number);
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1);
}

function formatDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

// --- 1. Follower activity ----------------------------------------

export type FollowerActivityPost = {
  id: string;
  authorId: string;
  displayName: string;
  body: string;
  createdAt: string;
  sample?: boolean;
};

export type FollowerActivitySummary = {
  /** Follower posts inside the window, newest first. */
  posts: (FollowerActivityPost & { isNew: boolean })[];
  totalCount: number;
  /** Posts after the device last-seen stamp. */
  newCount: number;
  /** Distinct followers who posted inside the window. */
  activeFollowers: number;
  followerCount: number;
};

export function summarizeFollowerActivity(input: {
  posts: FollowerActivityPost[];
  followerIds: string[];
  myUserId: string | null;
  /** Device last-seen ISO stamp; null on first visit. */
  lastSeenAt: string | null;
  windowDays?: number;
  now?: Date;
  limit?: number;
}): FollowerActivitySummary {
  const nowMs = (input.now ?? new Date()).getTime();
  const windowMs = (input.windowDays ?? 7) * DAY_MS;
  const followerIds = new Set(
    input.followerIds.filter((id) => id && id !== input.myUserId),
  );
  const lastSeenMs = input.lastSeenAt
    ? Date.parse(input.lastSeenAt)
    : Number.NaN;

  const matched = input.posts
    .filter((post) => {
      if (post.sample || !followerIds.has(post.authorId)) return false;
      const at = Date.parse(post.createdAt);
      return !Number.isNaN(at) && at <= nowMs && at >= nowMs - windowMs;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((post) => ({
      ...post,
      // First visit: nothing is "new" yet, the card just shows
      // recent activity and the stamp starts from here.
      isNew: !Number.isNaN(lastSeenMs)
        && Date.parse(post.createdAt) > lastSeenMs,
    }));

  return {
    posts: matched.slice(0, Math.max(0, input.limit ?? 3)),
    totalCount: matched.length,
    newCount: matched.filter((post) => post.isNew).length,
    activeFollowers: new Set(matched.map((post) => post.authorId)).size,
    followerCount: followerIds.size,
  };
}

// --- 2. Meetup place favorites -----------------------------------

/** Normalized favorite key for a free-text place label. */
export function placeKey(location: string | null | undefined): string {
  return (location ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export type PlaceMeetupRow = {
  id: string;
  title: string;
  startsAt: string;
  location: string | null;
  past: boolean;
  sample?: boolean;
  seed?: boolean;
};

export type PlaceSummary = {
  key: string;
  /** Display label, first-seen original casing. */
  label: string;
  upcomingCount: number;
  totalCount: number;
  favorite: boolean;
  nextStartsAt: string | null;
};

export function summarizePlaces(
  meetups: PlaceMeetupRow[],
  favoriteKeys: string[],
): PlaceSummary[] {
  const favorites = new Set(favoriteKeys.map(placeKey).filter(Boolean));
  const byKey = new Map<string, PlaceSummary>();
  for (const meetup of meetups) {
    if (meetup.sample || meetup.seed) continue;
    const key = placeKey(meetup.location);
    if (!key) continue;
    const existing = byKey.get(key);
    if (existing) {
      existing.totalCount += 1;
      if (!meetup.past) {
        existing.upcomingCount += 1;
        if (!existing.nextStartsAt
          || meetup.startsAt < existing.nextStartsAt) {
          existing.nextStartsAt = meetup.startsAt;
        }
      }
    } else {
      byKey.set(key, {
        key,
        label: (meetup.location ?? '').trim().replace(/\s+/g, ' '),
        upcomingCount: meetup.past ? 0 : 1,
        totalCount: 1,
        favorite: favorites.has(key),
        nextStartsAt: meetup.past ? null : meetup.startsAt,
      });
    }
  }
  // Favorites first, then places with the most upcoming meetups.
  return [...byKey.values()].sort((a, b) => (
    Number(b.favorite) - Number(a.favorite)
    || b.upcomingCount - a.upcomingCount
    || b.totalCount - a.totalCount
    || a.label.localeCompare(b.label)
  ));
}

/** Toggle one place in the device favorite list (keys only). */
export function toggleFavoritePlace(
  favoriteKeys: string[],
  location: string | null | undefined,
): string[] {
  const key = placeKey(location);
  if (!key) return favoriteKeys;
  const keys = [...new Set(favoriteKeys.map(placeKey).filter(Boolean))];
  return keys.includes(key)
    ? keys.filter((item) => item !== key)
    : [...keys, key];
}

/** Upcoming meetups at favorite places, soonest first. */
export function favoritePlaceMeetups(
  meetups: PlaceMeetupRow[],
  favoriteKeys: string[],
): PlaceMeetupRow[] {
  const favorites = new Set(favoriteKeys.map(placeKey).filter(Boolean));
  if (favorites.size === 0) return [];
  return meetups
    .filter((meetup) => !meetup.sample && !meetup.seed && !meetup.past
      && favorites.has(placeKey(meetup.location)))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

// --- 3. Challenge goal projection --------------------------------

export type ChallengeProjectionStatus =
  | 'completed' | 'on-track' | 'at-risk' | 'no-pace'
  | 'upcoming' | 'ended';

export type ChallengeProjection = {
  status: ChallengeProjectionStatus;
  /** Days from start through today, capped to the period. */
  elapsedDays: number;
  /** Days left including today; 0 once ended. */
  remainingDays: number;
  totalDays: number;
  doneCount: number;
  /** Check-ins still needed for a perfect record. */
  neededCount: number;
  /** Current pace, check-ins per elapsed day. */
  pacePerDay: number | null;
  /** Projected final count at the current pace, capped. */
  projectedFinal: number | null;
  projectedPercent: number | null;
  /** Date the goal would be reached at this pace, if any. */
  projectedGoalDate: string | null;
  /** Extra check-ins per remaining day to still finish full. */
  neededPerDay: number | null;
};

export function projectChallengeGoal(input: {
  phase: 'upcoming' | 'active' | 'ended';
  startsOn: string;
  endsOn: string;
  totalDays: number;
  myCheckinCount: number;
  checkedInToday: boolean;
  /** Local today (YYYY-MM-DD). */
  today: string;
}): ChallengeProjection {
  const totalDays = Math.max(1, input.totalDays);
  const doneCount = Math.min(totalDays, Math.max(0, input.myCheckinCount));
  const neededCount = totalDays - doneCount;
  const todayMs = parseDay(input.today);
  const startMs = parseDay(input.startsOn);
  const endMs = parseDay(input.endsOn);

  if (input.phase === 'upcoming' || todayMs < startMs) {
    return {
      status: 'upcoming',
      elapsedDays: 0,
      remainingDays: totalDays,
      totalDays,
      doneCount,
      neededCount,
      pacePerDay: null,
      projectedFinal: null,
      projectedPercent: null,
      projectedGoalDate: null,
      neededPerDay: null,
    };
  }

  const elapsedDays = Math.min(
    totalDays,
    Math.max(1, Math.round((todayMs - startMs) / DAY_MS) + 1),
  );
  const remainingDays = input.phase === 'ended' || todayMs > endMs
    ? 0
    : Math.max(0, Math.round((endMs - todayMs) / DAY_MS) + 1);
  // Days I can still check in: today counts only if not done yet.
  const openDays = remainingDays === 0
    ? 0
    : remainingDays - (input.checkedInToday ? 1 : 0);

  if (neededCount === 0) {
    return {
      status: 'completed',
      elapsedDays,
      remainingDays,
      totalDays,
      doneCount,
      neededCount,
      pacePerDay: round1(doneCount / elapsedDays),
      projectedFinal: totalDays,
      projectedPercent: 100,
      projectedGoalDate: null,
      neededPerDay: 0,
    };
  }
  if (remainingDays === 0) {
    return {
      status: 'ended',
      elapsedDays,
      remainingDays,
      totalDays,
      doneCount,
      neededCount,
      pacePerDay: round1(doneCount / elapsedDays),
      projectedFinal: doneCount,
      projectedPercent: round1((doneCount / totalDays) * 100),
      projectedGoalDate: null,
      neededPerDay: null,
    };
  }
  if (doneCount === 0) {
    return {
      status: 'no-pace',
      elapsedDays,
      remainingDays,
      totalDays,
      doneCount,
      neededCount,
      pacePerDay: 0,
      projectedFinal: null,
      projectedPercent: null,
      projectedGoalDate: null,
      neededPerDay: openDays > 0 ? round1(neededCount / openDays) : null,
    };
  }

  const pace = doneCount / elapsedDays;
  const projectedFinal = Math.min(
    totalDays,
    Math.round(doneCount + pace * openDays),
  );
  // Days from today until the goal is reached at this pace.
  const daysToGoal = Math.ceil(neededCount / pace);
  const goalMs = todayMs + daysToGoal * DAY_MS;
  return {
    status: projectedFinal >= totalDays ? 'on-track' : 'at-risk',
    elapsedDays,
    remainingDays,
    totalDays,
    doneCount,
    neededCount,
    pacePerDay: round1(pace),
    projectedFinal,
    projectedPercent: round1((projectedFinal / totalDays) * 100),
    projectedGoalDate: goalMs <= endMs ? formatDay(goalMs) : null,
    neededPerDay: openDays > 0 ? round1(neededCount / openDays) : null,
  };
}

// --- Admin aggregates --------------------------------------------

export type Batch18AdminMetrics = {
  /** Posts in 7 days by authors who have at least one follower. */
  followerActivityPosts7d: number | null;
  /** Distinct such authors in 7 days. */
  followerActiveAuthors7d: number | null;
  /** Distinct members with at least one active follower. */
  membersWithFollowers: number | null;
  /** Upcoming real meetups that name a place. */
  meetupsWithPlaceUpcoming: number | null;
  /** Distinct places across upcoming real meetups. */
  meetupPlacesUpcoming: number | null;
  /** Active-challenge participants projected to finish full. */
  challengeOnTrackMembers: number | null;
  /** Active-challenge participants projected to fall short. */
  challengeAtRiskMembers: number | null;
  /** Active-challenge participants with no check-in yet. */
  challengeNoPaceMembers: number | null;
};

export const BATCH18_ADMIN_UNAVAILABLE: Batch18AdminMetrics = {
  followerActivityPosts7d: null,
  followerActiveAuthors7d: null,
  membersWithFollowers: null,
  meetupsWithPlaceUpcoming: null,
  meetupPlacesUpcoming: null,
  challengeOnTrackMembers: null,
  challengeAtRiskMembers: null,
  challengeNoPaceMembers: null,
};

export type Batch18AdminInput = {
  /** Active follow rows, or null. */
  follows: { followerId: string; followedId: string }[] | null;
  /** Posts from the last 7 days, or null. */
  posts7d: { authorId: string; createdAt: string }[] | null;
  /** Upcoming meetups, or null. */
  upcomingMeetups: {
    location: string | null;
    seed: boolean;
  }[] | null;
  /** Active challenges with per-participant check-in counts. */
  activeChallenges: {
    startsOn: string;
    endsOn: string;
    totalDays: number;
    seed: boolean;
    participants: { checkinCount: number; checkedInToday: boolean }[];
  }[] | null;
  /** Local today (YYYY-MM-DD). */
  today: string;
  now?: Date;
};

export function summarizeBatch18AdminMetrics(
  input: Batch18AdminInput,
): Batch18AdminMetrics {
  const nowMs = (input.now ?? new Date()).getTime();

  let followerActivityPosts7d: number | null = null;
  let followerActiveAuthors7d: number | null = null;
  let membersWithFollowers: number | null = null;
  if (input.follows) {
    const followed = new Set(
      input.follows.map((row) => row.followedId).filter(Boolean),
    );
    membersWithFollowers = followed.size;
    if (input.posts7d) {
      const matched = input.posts7d.filter((row) => {
        const at = Date.parse(row.createdAt);
        return followed.has(row.authorId)
          && !Number.isNaN(at)
          && at >= nowMs - 7 * DAY_MS && at <= nowMs;
      });
      followerActivityPosts7d = matched.length;
      followerActiveAuthors7d = new Set(
        matched.map((row) => row.authorId),
      ).size;
    }
  }

  let meetupsWithPlaceUpcoming: number | null = null;
  let meetupPlacesUpcoming: number | null = null;
  if (input.upcomingMeetups) {
    const located = input.upcomingMeetups.filter(
      (row) => !row.seed && placeKey(row.location),
    );
    meetupsWithPlaceUpcoming = located.length;
    meetupPlacesUpcoming = new Set(
      located.map((row) => placeKey(row.location)),
    ).size;
  }

  let challengeOnTrackMembers: number | null = null;
  let challengeAtRiskMembers: number | null = null;
  let challengeNoPaceMembers: number | null = null;
  if (input.activeChallenges) {
    challengeOnTrackMembers = 0;
    challengeAtRiskMembers = 0;
    challengeNoPaceMembers = 0;
    for (const challenge of input.activeChallenges) {
      if (challenge.seed) continue;
      for (const participant of challenge.participants) {
        const projection = projectChallengeGoal({
          phase: 'active',
          startsOn: challenge.startsOn,
          endsOn: challenge.endsOn,
          totalDays: challenge.totalDays,
          myCheckinCount: participant.checkinCount,
          checkedInToday: participant.checkedInToday,
          today: input.today,
        });
        if (projection.status === 'on-track'
          || projection.status === 'completed') {
          challengeOnTrackMembers += 1;
        } else if (projection.status === 'at-risk') {
          challengeAtRiskMembers += 1;
        } else if (projection.status === 'no-pace') {
          challengeNoPaceMembers += 1;
        }
      }
    }
  }

  return {
    followerActivityPosts7d,
    followerActiveAuthors7d,
    membersWithFollowers,
    meetupsWithPlaceUpcoming,
    meetupPlacesUpcoming,
    challengeOnTrackMembers,
    challengeAtRiskMembers,
    challengeNoPaceMembers,
  };
}
