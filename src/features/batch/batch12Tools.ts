/**
 * Batch unit 12 pure logic, no migration:
 * 1. Meetup waitlist: my own queue position. The queue is
 *    first-come-first-served by RSVP time (the same order the
 *    host roster and automatic promotion use); only my position
 *    and the queue size are shown, never who is ahead of me.
 * 2. Group member activity ranking: board posts (30 days) plus
 *    going RSVPs on the group's past meetups (90 days), from
 *    rows the group detail already reads. Active members only;
 *    a member with no activity is not ranked, and ties share a
 *    rank. Counts are shown next to the rank so the basis is
 *    visible instead of an opaque score.
 * 3. Challenge streak calendar: my counted check-in days laid
 *    over the challenge period, week by week, with the current
 *    and longest streak. Rejected check-ins never mark a day.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0.
 */

// --- 1. Meetup waitlist queue position ---------------------------

export type WaitlistRsvpRow = {
  userId: string;
  status: string;
  /** RSVP created_at; queue order is first-come-first-served. */
  createdAt: string;
};

export type MyWaitlistQueue = {
  /** 1-based position in the waitlist queue. */
  position: number;
  /** Members queued ahead of me (position - 1). */
  ahead: number;
  /** Total members on the waitlist, including me. */
  total: number;
};

/**
 * My waitlist position for one meetup, or null when I am not
 * waitlisted (going, absent, or signed out). Rows without a
 * usable timestamp sort last, matching the host roster order
 * for the rows that do have one; the user id breaks exact ties
 * so the position is stable between renders.
 */
export function myWaitlistQueue(
  rsvps: WaitlistRsvpRow[],
  myId: string | null,
): MyWaitlistQueue | null {
  if (!myId) return null;
  const queue = rsvps
    .filter((row) => row.status === 'waitlisted' && row.userId)
    .sort((a, b) => {
      const aAt = Date.parse(a.createdAt);
      const bAt = Date.parse(b.createdAt);
      const aKey = Number.isNaN(aAt) ? Number.POSITIVE_INFINITY : aAt;
      const bKey = Number.isNaN(bAt) ? Number.POSITIVE_INFINITY : bAt;
      return aKey - bKey || a.userId.localeCompare(b.userId);
    });
  const index = queue.findIndex((row) => row.userId === myId);
  if (index === -1) return null;
  return { position: index + 1, ahead: index, total: queue.length };
}

// --- 2. Group member activity ranking ----------------------------

export type RankableMember = {
  userId: string;
  displayName: string;
  username: string;
  status: string;
  mine?: boolean;
};

export type GroupActivityPostRow = {
  userId: string;
  createdAt: string;
};

export type GroupMemberActivity = {
  userId: string;
  displayName: string;
  username: string;
  mine: boolean;
  /** Board posts in the last 30 days (loaded rows). */
  posts30d: number;
  /** Going RSVPs on the group's past meetups in the last 90
   *  days; null when attendance rows could not be read, so the
   *  ranking rests on posts alone and says so. */
  meetups90d: number | null;
  /** posts30d + (meetups90d ?? 0). */
  total: number;
  /** Competition rank: equal totals share a rank (1, 1, 3). */
  rank: number;
};

const DAY_MS = 24 * 3600_000;

/**
 * Rank active group members by recent activity. Only members
 * with at least one counted activity appear — an empty ranking
 * is shown as empty, not padded with inactive members. Posts
 * by people who left the group (or are still pending) do not
 * count. Ties break by most recent post, then name, so the
 * order is deterministic.
 */
export function rankGroupMembers(input: {
  members: RankableMember[];
  posts: GroupActivityPostRow[];
  /** Going counts per user id, or null when unreadable. */
  meetupGoingByUser: Record<string, number> | null;
  now?: Date;
}): GroupMemberActivity[] {
  const now = (input.now ?? new Date()).getTime();
  const since = now - 30 * DAY_MS;
  const postsByUser = new Map<string, { count: number; latest: number }>();
  for (const post of input.posts) {
    const at = Date.parse(post.createdAt);
    if (Number.isNaN(at) || at < since || at > now) continue;
    const entry = postsByUser.get(post.userId) ?? { count: 0, latest: 0 };
    entry.count += 1;
    entry.latest = Math.max(entry.latest, at);
    postsByUser.set(post.userId, entry);
  }

  const rows = input.members
    .filter((member) => member.status === 'active')
    .map((member) => {
      const posts30d = postsByUser.get(member.userId)?.count ?? 0;
      const meetups90d = input.meetupGoingByUser === null
        ? null
        : input.meetupGoingByUser[member.userId] ?? 0;
      return {
        userId: member.userId,
        displayName: member.displayName,
        username: member.username,
        mine: Boolean(member.mine),
        posts30d,
        meetups90d,
        total: posts30d + (meetups90d ?? 0),
        latestPostAt: postsByUser.get(member.userId)?.latest ?? 0,
      };
    })
    .filter((row) => row.total > 0)
    .sort((a, b) =>
      b.total - a.total
      || b.latestPostAt - a.latestPostAt
      || (a.displayName || a.username).localeCompare(b.displayName || b.username));

  let rank = 0;
  let previousTotal = -1;
  return rows.map((row, index) => {
    if (row.total !== previousTotal) {
      rank = index + 1;
      previousTotal = row.total;
    }
    const { latestPostAt, ...rest } = row;
    void latestPostAt;
    return { ...rest, rank };
  });
}

// --- 3. Challenge streak calendar --------------------------------

export type StreakDay = {
  /** YYYY-MM-DD, or null for padding cells outside the grid. */
  date: string | null;
  dayOfMonth: number | null;
  inPeriod: boolean;
  checked: boolean;
  isToday: boolean;
  /** After today: the day cannot be checked in yet. */
  future: boolean;
};

export type StreakCalendar = {
  /** Sunday-first weeks covering the challenge period. */
  weeks: StreakDay[][];
  checkedDays: number;
  /** Period days up to today (or the end) without a check-in. */
  missedDays: number;
  currentStreak: number;
  longestStreak: number;
  /** True when a very long challenge was trimmed to recent weeks. */
  trimmed: boolean;
};

/** At most a year of weeks is rendered; older weeks are trimmed. */
export const MAX_CALENDAR_WEEKS = 53;

function parseDay(value: string): number {
  const [y, m, d] = value.split('-').map(Number);
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1);
}

function dayString(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

/**
 * Lay my counted check-in dates over the challenge period.
 * Dates outside the period never mark a cell. The current
 * streak follows the habit-app rule already used by the
 * challenge progress: it ends today, or yesterday when today
 * is not checked in yet; after the challenge ends it is the
 * run that ends on the last day.
 */
export function buildStreakCalendar(input: {
  startsOn: string;
  endsOn: string;
  checkedDates: string[];
  today: string;
}): StreakCalendar {
  const start = parseDay(input.startsOn);
  const end = parseDay(input.endsOn);
  const today = parseDay(input.today);
  const checked = new Set(
    input.checkedDates.filter((date) => {
      const at = parseDay(date);
      return at >= start && at <= end;
    }),
  );

  // Streaks over the period, in order.
  let longestStreak = 0;
  let run = 0;
  let checkedDays = 0;
  let missedDays = 0;
  for (let at = start; at <= end; at += DAY_MS) {
    if (checked.has(dayString(at))) {
      checkedDays += 1;
      run += 1;
      longestStreak = Math.max(longestStreak, run);
    } else {
      run = 0;
      // Today not checked in yet is not a miss; past days are.
      if (at < today) missedDays += 1;
    }
  }

  let currentStreak = 0;
  let cursor = Math.min(end, today);
  if (!checked.has(dayString(cursor)) && cursor === today && today <= end) {
    cursor -= DAY_MS;
  }
  while (cursor >= start && checked.has(dayString(cursor))) {
    currentStreak += 1;
    cursor -= DAY_MS;
  }

  // Sunday-first grid from the week containing the start to the
  // week containing the end.
  const gridStart = start - new Date(start).getUTCDay() * DAY_MS;
  const gridEnd = end + (6 - new Date(end).getUTCDay()) * DAY_MS;
  const weeks: StreakDay[][] = [];
  for (let weekStart = gridStart; weekStart <= gridEnd; weekStart += 7 * DAY_MS) {
    const week: StreakDay[] = [];
    for (let offset = 0; offset < 7; offset += 1) {
      const at = weekStart + offset * DAY_MS;
      const date = dayString(at);
      const inPeriod = at >= start && at <= end;
      week.push({
        date,
        dayOfMonth: new Date(at).getUTCDate(),
        inPeriod,
        checked: inPeriod && checked.has(date),
        isToday: at === today,
        future: at > today,
      });
    }
    weeks.push(week);
  }
  const trimmed = weeks.length > MAX_CALENDAR_WEEKS;
  return {
    weeks: trimmed ? weeks.slice(-MAX_CALENDAR_WEEKS) : weeks,
    checkedDays,
    missedDays,
    currentStreak,
    longestStreak,
    trimmed,
  };
}

// --- Admin aggregates --------------------------------------------

export type Batch12AdminMetrics = {
  /** Upcoming meetups with at least one waitlisted member. */
  waitlistMeetupsUpcoming: number | null;
  /** Members waitlisted on upcoming meetups. */
  waitlistedUpcoming: number | null;
  /** Deepest single waitlist queue among upcoming meetups. */
  waitlistDeepestQueue: number | null;
  /** Groups with a board post in the last 30 days. */
  groupBoardActiveGroups30d: number | null;
  /** Members who wrote a group board post in the last 30 days. */
  groupBoardAuthors30d: number | null;
  /** Members with a counted check-in in the last 7 days. */
  streakMembers7d: number | null;
  /** Members whose current streak (any challenge) is 3+ days. */
  streakMembers3Plus: number | null;
};

export const BATCH12_ADMIN_UNAVAILABLE: Batch12AdminMetrics = {
  waitlistMeetupsUpcoming: null,
  waitlistedUpcoming: null,
  waitlistDeepestQueue: null,
  groupBoardActiveGroups30d: null,
  groupBoardAuthors30d: null,
  streakMembers7d: null,
  streakMembers3Plus: null,
};

export type Batch12AdminInput = {
  /** Waitlisted RSVPs with their meetup start, or null. */
  waitlist: { eventId: string; startsAt: string }[] | null;
  /** Group board posts from the last 30 days, or null. */
  boardPosts30d: { communityId: string; userId: string }[] | null;
  /** Counted check-ins from the last 60 days, or null. */
  checkins60d: {
    userId: string;
    challengeId: string;
    checkinDate: string;
    reviewStatus: string | null;
  }[] | null;
  /** Local today (YYYY-MM-DD) for streak math. */
  today: string;
  now?: Date;
};

export function summarizeBatch12AdminMetrics(
  input: Batch12AdminInput,
): Batch12AdminMetrics {
  const now = (input.now ?? new Date()).getTime();

  let waitlistMeetupsUpcoming: number | null = null;
  let waitlistedUpcoming: number | null = null;
  let waitlistDeepestQueue: number | null = null;
  if (input.waitlist) {
    const queueByEvent = new Map<string, number>();
    for (const row of input.waitlist) {
      const startsAt = Date.parse(row.startsAt);
      if (Number.isNaN(startsAt) || startsAt < now) continue;
      queueByEvent.set(row.eventId, (queueByEvent.get(row.eventId) ?? 0) + 1);
    }
    waitlistMeetupsUpcoming = queueByEvent.size;
    waitlistedUpcoming = [...queueByEvent.values()]
      .reduce((sum, count) => sum + count, 0);
    waitlistDeepestQueue = queueByEvent.size === 0
      ? 0
      : Math.max(...queueByEvent.values());
  }

  let groupBoardActiveGroups30d: number | null = null;
  let groupBoardAuthors30d: number | null = null;
  if (input.boardPosts30d) {
    groupBoardActiveGroups30d = new Set(
      input.boardPosts30d.map((row) => row.communityId).filter(Boolean),
    ).size;
    groupBoardAuthors30d = new Set(
      input.boardPosts30d.map((row) => row.userId).filter(Boolean),
    ).size;
  }

  let streakMembers7d: number | null = null;
  let streakMembers3Plus: number | null = null;
  if (input.checkins60d) {
    const today = parseDay(input.today);
    const counted = input.checkins60d
      .filter((row) => row.reviewStatus !== 'rejected' && row.userId);
    streakMembers7d = new Set(
      counted
        .filter((row) => {
          const at = parseDay(row.checkinDate);
          return at > today - 7 * DAY_MS && at <= today;
        })
        .map((row) => row.userId),
    ).size;

    // Current streak per member+challenge, same rule as the
    // member calendar: ends today or yesterday.
    const datesByKey = new Map<string, { userId: string; dates: Set<string> }>();
    for (const row of counted) {
      const key = `${row.userId}:${row.challengeId}`;
      const entry = datesByKey.get(key) ?? { userId: row.userId, dates: new Set() };
      entry.dates.add(row.checkinDate);
      datesByKey.set(key, entry);
    }
    const streaking = new Set<string>();
    for (const { userId, dates } of datesByKey.values()) {
      let cursor = today;
      if (!dates.has(dayString(cursor))) cursor -= DAY_MS;
      let streak = 0;
      while (dates.has(dayString(cursor))) {
        streak += 1;
        cursor -= DAY_MS;
      }
      if (streak >= 3) streaking.add(userId);
    }
    streakMembers3Plus = streaking.size;
  }

  return {
    waitlistMeetupsUpcoming,
    waitlistedUpcoming,
    waitlistDeepestQueue,
    groupBoardActiveGroups30d,
    groupBoardAuthors30d,
    streakMembers7d,
    streakMembers3Plus,
  };
}
