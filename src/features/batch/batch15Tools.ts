/**
 * Batch unit 15 pure logic, no migration:
 * 1. My hosting stats: the meetups I created already carry
 *    going/waitlist counts, capacity, topic, and start time,
 *    so a host summary (fill rate, waitlist pressure, next
 *    meetup, busiest meetup, top topic) derives from the
 *    rows the list already loaded. Samples and seeds never
 *    count as my hosting.
 * 2. Group operations stats: members, board posts, and the
 *    group's meetups are already loaded on the group detail,
 *    so managers get growth (7/30 days), board activity,
 *    poster rate, meetup fill, and a 4-week post/join trend
 *    without any new table. Members who never posted are
 *    only counted in aggregate, never named as "quiet".
 * 3. Challenge operations stats: participant progress and
 *    check-in rows are already loaded on the challenge
 *    detail, so the creator gets started/not-started,
 *    today/7-day activity, behind-pace count, review queue,
 *    and a 7-day check-in trend. Rejected check-ins never
 *    count as activity.
 * Admin aggregates are counts/rates only; a null input
 * keeps its metrics null instead of a fake 0, and a rate
 * with no denominator stays null.
 */

const DAY_MS = 24 * 3600_000;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function percent(numerator: number, denominator: number): number | null {
  if (denominator <= 0) return null;
  return round1((numerator / denominator) * 100);
}

function withinDays(iso: string | null | undefined, days: number, nowMs: number): boolean {
  if (!iso) return false;
  const at = Date.parse(iso);
  return !Number.isNaN(at) && at >= nowMs - days * DAY_MS && at <= nowMs;
}

// --- 1. My hosting stats -----------------------------------------

export type HostingMeetupRow = {
  id: string;
  title: string;
  topic: string;
  startsAt: string;
  capacity: number | null;
  goingCount: number;
  waitlistCount: number;
  past: boolean;
  mine: boolean;
  sample?: boolean;
  seed?: boolean;
};

export type MyHostingStats = {
  total: number;
  upcoming: number;
  past: number;
  upcomingGoing: number;
  pastGoing: number;
  /** Average going per hosted meetup, one decimal. */
  averageGoing: number;
  /** Going / capacity over capacity-limited meetups, or null. */
  fillRatePercent: number | null;
  /** Upcoming meetups at capacity. */
  fullUpcoming: number;
  /** People waitlisted on my upcoming meetups. */
  waitlistUpcoming: number;
  nextMeetup: { id: string; title: string; startsAt: string } | null;
  busiest: { id: string; title: string; goingCount: number } | null;
  topTopic: { topic: string; count: number } | null;
};

export function summarizeMyHosting(
  meetups: HostingMeetupRow[],
): MyHostingStats {
  const mine = meetups.filter((row) => row.mine && !row.sample && !row.seed);
  const upcoming = mine.filter((row) => !row.past);
  const past = mine.filter((row) => row.past);
  const capped = mine.filter(
    (row) => row.capacity !== null && row.capacity > 0,
  );
  const topicCounts = new Map<string, number>();
  for (const row of mine) {
    if (row.topic) topicCounts.set(row.topic, (topicCounts.get(row.topic) ?? 0) + 1);
  }
  const topTopicEntry = [...topicCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const next = [...upcoming]
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
  const busiest = [...mine].sort(
    (a, b) => b.goingCount - a.goingCount
      || a.startsAt.localeCompare(b.startsAt),
  )[0];
  const totalGoing = mine.reduce((sum, row) => sum + row.goingCount, 0);
  return {
    total: mine.length,
    upcoming: upcoming.length,
    past: past.length,
    upcomingGoing: upcoming.reduce((sum, row) => sum + row.goingCount, 0),
    pastGoing: past.reduce((sum, row) => sum + row.goingCount, 0),
    averageGoing: mine.length === 0 ? 0 : round1(totalGoing / mine.length),
    fillRatePercent: percent(
      capped.reduce(
        (sum, row) => sum + Math.min(row.goingCount, row.capacity ?? 0), 0,
      ),
      capped.reduce((sum, row) => sum + (row.capacity ?? 0), 0),
    ),
    fullUpcoming: upcoming.filter(
      (row) => row.capacity !== null && row.capacity > 0
        && row.goingCount >= row.capacity,
    ).length,
    waitlistUpcoming: upcoming.reduce(
      (sum, row) => sum + row.waitlistCount, 0,
    ),
    nextMeetup: next
      ? { id: next.id, title: next.title, startsAt: next.startsAt }
      : null,
    busiest: busiest && busiest.goingCount > 0
      ? { id: busiest.id, title: busiest.title, goingCount: busiest.goingCount }
      : null,
    topTopic: topTopicEntry
      ? { topic: topTopicEntry[0], count: topTopicEntry[1] }
      : null,
  };
}

// --- 2. Group operations stats -----------------------------------

export type GroupOpsMemberRow = {
  userId: string;
  role: string;
  status: string;
  joinedAt?: string | null;
};

export type GroupOpsPostRow = {
  userId: string;
  kind: string;
  createdAt: string;
};

export type GroupOpsMeetupRow = {
  past: boolean;
  goingCount: number;
  capacity: number | null;
  startsAt: string;
};

export type GroupWeekTrend = {
  /** 0 = three weeks ago ... 3 = this week. */
  weekIndex: number;
  posts: number;
  joins: number;
};

export type GroupOpsStats = {
  activeMembers: number;
  pendingMembers: number;
  managers: number;
  newMembers7d: number;
  newMembers30d: number;
  posts7d: number;
  posts30d: number;
  announcements30d: number;
  /** Distinct active members who posted in the last 30 days. */
  activePosters30d: number;
  /** Active posters / active members, or null with no members. */
  posterRatePercent: number | null;
  /** Active members with no board post in the last 30 days. */
  membersWithoutPost30d: number;
  upcomingMeetups: number;
  pastMeetups: number;
  /** Average going on upcoming meetups, or null when none. */
  averageGoingUpcoming: number | null;
  /** Going / capacity over upcoming capped meetups, or null. */
  fillRateUpcomingPercent: number | null;
  /** Last 4 weeks of board posts and member joins, oldest first. */
  weeklyTrend: GroupWeekTrend[];
};

export function summarizeGroupOps(input: {
  members: GroupOpsMemberRow[];
  posts: GroupOpsPostRow[];
  meetups: GroupOpsMeetupRow[];
  now?: Date;
}): GroupOpsStats {
  const nowMs = (input.now ?? new Date()).getTime();
  const active = input.members.filter((row) => row.status === 'active');
  const activeIds = new Set(active.map((row) => row.userId));
  const posts30d = input.posts.filter(
    (row) => withinDays(row.createdAt, 30, nowMs),
  );
  const posters30d = new Set(
    posts30d.map((row) => row.userId).filter((id) => activeIds.has(id)),
  );
  const upcoming = input.meetups.filter((row) => !row.past);
  const cappedUpcoming = upcoming.filter(
    (row) => row.capacity !== null && row.capacity > 0,
  );
  const weeklyTrend: GroupWeekTrend[] = [0, 1, 2, 3].map((weekIndex) => {
    const endMs = nowMs - (3 - weekIndex) * 7 * DAY_MS;
    const startMs = endMs - 7 * DAY_MS;
    const inWeek = (iso: string | null | undefined) => {
      if (!iso) return false;
      const at = Date.parse(iso);
      return !Number.isNaN(at) && at > startMs && at <= endMs;
    };
    return {
      weekIndex,
      posts: input.posts.filter((row) => inWeek(row.createdAt)).length,
      joins: active.filter((row) => inWeek(row.joinedAt)).length,
    };
  });
  return {
    activeMembers: active.length,
    pendingMembers: input.members.filter(
      (row) => row.status === 'pending',
    ).length,
    managers: active.filter(
      (row) => row.role === 'host' || row.role === 'moderator',
    ).length,
    newMembers7d: active.filter(
      (row) => withinDays(row.joinedAt, 7, nowMs),
    ).length,
    newMembers30d: active.filter(
      (row) => withinDays(row.joinedAt, 30, nowMs),
    ).length,
    posts7d: input.posts.filter(
      (row) => withinDays(row.createdAt, 7, nowMs),
    ).length,
    posts30d: posts30d.length,
    announcements30d: posts30d.filter(
      (row) => row.kind === 'announcement',
    ).length,
    activePosters30d: posters30d.size,
    posterRatePercent: percent(posters30d.size, active.length),
    membersWithoutPost30d: active.length - posters30d.size,
    upcomingMeetups: upcoming.length,
    pastMeetups: input.meetups.length - upcoming.length,
    averageGoingUpcoming: upcoming.length === 0
      ? null
      : round1(
        upcoming.reduce((sum, row) => sum + row.goingCount, 0)
          / upcoming.length,
      ),
    fillRateUpcomingPercent: percent(
      cappedUpcoming.reduce(
        (sum, row) => sum + Math.min(row.goingCount, row.capacity ?? 0), 0,
      ),
      cappedUpcoming.reduce((sum, row) => sum + (row.capacity ?? 0), 0),
    ),
    weeklyTrend,
  };
}

// --- 3. Challenge operations stats -------------------------------

export type ChallengeOpsProgressRow = {
  userId: string;
  checkinCount: number;
  progress: number;
  streak: number;
  completed: boolean;
};

export type ChallengeOpsCheckinRow = {
  userId: string;
  checkinDate: string;
  reviewStatus?: string | null;
  photoUrl?: string | null;
};

export type ChallengeDayTrend = {
  date: string;
  checkins: number;
};

export type ChallengeOpsStats = {
  participants: number;
  started: number;
  notStarted: number;
  /** Distinct members with a counting check-in today. */
  activeToday: number;
  /** Distinct members with a counting check-in in the last 7 days. */
  active7d: number;
  checkinsToday: number;
  checkins7d: number;
  /** Average participant progress percent, one decimal. */
  averageProgress: number;
  completers: number;
  completionRatePercent: number | null;
  /**
   * Participants more than 20 points behind the elapsed share
   * of the challenge period (active challenges only; 0 before
   * the start and after the end, when pace no longer applies).
   */
  behindPace: number;
  /** Elapsed share of the period, 0-100. */
  elapsedPercent: number;
  streak3Plus: number;
  pendingReview: number;
  rejected: number;
  /** Photo share of counting check-ins, or null when none. */
  photoRatePercent: number | null;
  /** Counting check-ins per day, last 7 days, oldest first. */
  dailyTrend: ChallengeDayTrend[];
};

function dateMs(value: string): number {
  const [y, m, d] = value.split('-').map(Number);
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1);
}

export function summarizeChallengeOps(input: {
  startsOn: string;
  endsOn: string;
  totalDays: number;
  progress: ChallengeOpsProgressRow[];
  checkins: ChallengeOpsCheckinRow[];
  /** Local today (YYYY-MM-DD). */
  today: string;
}): ChallengeOpsStats {
  const counting = input.checkins.filter(
    (row) => row.reviewStatus !== 'rejected',
  );
  const since7d = new Date(dateMs(input.today) - 6 * DAY_MS)
    .toISOString().slice(0, 10);
  const recent = counting.filter(
    (row) => row.checkinDate >= since7d && row.checkinDate <= input.today,
  );
  const todayRows = counting.filter(
    (row) => row.checkinDate === input.today,
  );
  const participants = input.progress.length;
  const started = input.progress.filter(
    (row) => row.checkinCount > 0,
  ).length;
  const completers = input.progress.filter((row) => row.completed).length;

  const totalDays = Math.max(1, input.totalDays);
  const elapsedDays = input.today < input.startsOn
    ? 0
    : input.today > input.endsOn
      ? totalDays
      : Math.min(
        totalDays,
        Math.round((dateMs(input.today) - dateMs(input.startsOn)) / DAY_MS) + 1,
      );
  const elapsedPercent = round1((elapsedDays / totalDays) * 100);
  const isActive = input.today >= input.startsOn
    && input.today <= input.endsOn;
  const behindPace = isActive
    ? input.progress.filter(
      (row) => !row.completed && row.progress < elapsedPercent - 20,
    ).length
    : 0;

  const dailyTrend: ChallengeDayTrend[] = Array.from(
    { length: 7 },
    (_, index) => {
      const date = new Date(dateMs(since7d) + index * DAY_MS)
        .toISOString().slice(0, 10);
      return {
        date,
        checkins: counting.filter(
          (row) => row.checkinDate === date,
        ).length,
      };
    },
  );

  return {
    participants,
    started,
    notStarted: participants - started,
    activeToday: new Set(todayRows.map((row) => row.userId)).size,
    active7d: new Set(recent.map((row) => row.userId)).size,
    checkinsToday: todayRows.length,
    checkins7d: recent.length,
    averageProgress: participants === 0
      ? 0
      : round1(
        input.progress.reduce((sum, row) => sum + row.progress, 0)
          / participants,
      ),
    completers,
    completionRatePercent: percent(completers, participants),
    behindPace,
    elapsedPercent,
    streak3Plus: input.progress.filter((row) => row.streak >= 3).length,
    pendingReview: input.checkins.filter(
      (row) => (row.reviewStatus ?? 'pending') === 'pending',
    ).length,
    rejected: input.checkins.filter(
      (row) => row.reviewStatus === 'rejected',
    ).length,
    photoRatePercent: percent(
      counting.filter((row) => row.photoUrl).length,
      counting.length,
    ),
    dailyTrend,
  };
}

// --- Admin aggregates --------------------------------------------

export type Batch15AdminMetrics = {
  /** Distinct hosts with an upcoming meetup. */
  hostsWithUpcoming: number | null;
  /** Upcoming meetups with a capacity limit. */
  cappedUpcomingMeetups: number | null;
  /** Going / capacity over upcoming capped meetups, percent. */
  upcomingFillRatePercent: number | null;
  /** Groups with a board post in the last 30 days. */
  groupOpsActiveGroups30d: number | null;
  /** Distinct board authors in the last 30 days. */
  groupOpsAuthors30d: number | null;
  /** Groups with a pending join request waiting. */
  groupsWithPendingRequests: number | null;
  /** Active challenges with a check-in in the last 7 days. */
  challengeOpsActive7d: number | null;
  /** Distinct members who checked in in the last 7 days. */
  challengeOpsMembers7d: number | null;
  /** Check-ins still waiting for creator review. */
  challengePendingReviewTotal: number | null;
};

export const BATCH15_ADMIN_UNAVAILABLE: Batch15AdminMetrics = {
  hostsWithUpcoming: null,
  cappedUpcomingMeetups: null,
  upcomingFillRatePercent: null,
  groupOpsActiveGroups30d: null,
  groupOpsAuthors30d: null,
  groupsWithPendingRequests: null,
  challengeOpsActive7d: null,
  challengeOpsMembers7d: null,
  challengePendingReviewTotal: null,
};

export type Batch15AdminInput = {
  /** Upcoming meetups with host, capacity, and going count. */
  upcomingMeetups: {
    hostId: string;
    capacity: number | null;
    goingCount: number;
  }[] | null;
  /** Board posts from the last 30 days, or null. */
  recentBoardPosts: {
    communityId: string;
    userId: string;
    createdAt: string;
  }[] | null;
  /** Pending membership rows, or null. */
  pendingMemberships: { communityId: string }[] | null;
  /** Check-ins from the last 7 days, or null. */
  recentCheckins: {
    challengeId: string;
    userId: string;
    checkinDate: string;
    reviewStatus?: string | null;
  }[] | null;
  /** All pending-review check-ins, or null. */
  pendingCheckins: { id: string }[] | null;
  /** Local today (YYYY-MM-DD) for the 7-day check-in window. */
  today: string;
  now?: Date;
};

export function summarizeBatch15AdminMetrics(
  input: Batch15AdminInput,
): Batch15AdminMetrics {
  const nowMs = (input.now ?? new Date()).getTime();

  let hostsWithUpcoming: number | null = null;
  let cappedUpcomingMeetups: number | null = null;
  let upcomingFillRatePercent: number | null = null;
  if (input.upcomingMeetups) {
    hostsWithUpcoming = new Set(
      input.upcomingMeetups.map((row) => row.hostId).filter(Boolean),
    ).size;
    const capped = input.upcomingMeetups.filter(
      (row) => row.capacity !== null && row.capacity > 0,
    );
    cappedUpcomingMeetups = capped.length;
    upcomingFillRatePercent = percent(
      capped.reduce(
        (sum, row) => sum + Math.min(row.goingCount, row.capacity ?? 0), 0,
      ),
      capped.reduce((sum, row) => sum + (row.capacity ?? 0), 0),
    );
  }

  let groupOpsActiveGroups30d: number | null = null;
  let groupOpsAuthors30d: number | null = null;
  if (input.recentBoardPosts) {
    const recent = input.recentBoardPosts.filter(
      (row) => withinDays(row.createdAt, 30, nowMs),
    );
    groupOpsActiveGroups30d = new Set(
      recent.map((row) => row.communityId).filter(Boolean),
    ).size;
    groupOpsAuthors30d = new Set(
      recent.map((row) => row.userId).filter(Boolean),
    ).size;
  }

  const groupsWithPendingRequests = input.pendingMemberships
    ? new Set(
      input.pendingMemberships.map((row) => row.communityId).filter(Boolean),
    ).size
    : null;

  let challengeOpsActive7d: number | null = null;
  let challengeOpsMembers7d: number | null = null;
  if (input.recentCheckins) {
    const since7d = new Date(dateMs(input.today) - 6 * DAY_MS)
      .toISOString().slice(0, 10);
    const recent = input.recentCheckins.filter(
      (row) => row.reviewStatus !== 'rejected'
        && row.checkinDate >= since7d
        && row.checkinDate <= input.today,
    );
    challengeOpsActive7d = new Set(
      recent.map((row) => row.challengeId).filter(Boolean),
    ).size;
    challengeOpsMembers7d = new Set(
      recent.map((row) => row.userId).filter(Boolean),
    ).size;
  }

  return {
    hostsWithUpcoming,
    cappedUpcomingMeetups,
    upcomingFillRatePercent,
    groupOpsActiveGroups30d,
    groupOpsAuthors30d,
    groupsWithPendingRequests,
    challengeOpsActive7d,
    challengeOpsMembers7d,
    challengePendingReviewTotal: input.pendingCheckins
      ? input.pendingCheckins.length
      : null,
  };
}
