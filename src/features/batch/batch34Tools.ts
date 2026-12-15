/**
 * Batch unit 34 pure logic, no migration:
 * 1. Meetup review collection enhancement: the MY review
 *    collection (written / received) gains search, rating
 *    filters, sorting, and honest insights (positive rate,
 *    this-month count) from rows already loaded.
 * 2. Group monthly recap: this month vs last month from the
 *    board posts, meetups, and member join dates the group
 *    detail already loaded. Nothing is invented; a quiet
 *    month says so.
 * 3. Challenge season / cohort guide: a challenge's season is
 *    derived from its start month, its cohort number from
 *    same-topic challenges ordered by start date, and the
 *    next cohort is the next same-topic challenge that has
 *    not started yet. No season table exists, so the guide
 *    says the label is derived, not stored.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Review text, group names,
 * and challenge titles are never reported.
 */

// --- shared -------------------------------------------------------

function monthKeyOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

function monthKeyOfIso(iso: string): string | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : monthKeyOf(date);
}

function shiftMonth(year: number, monthIndex: number, delta: number): Date {
  return new Date(year, monthIndex + delta, 1);
}

// --- 1. Review collection enhancement -----------------------------

export type ReviewItem = {
  id: string;
  eventTitle: string;
  rating: number;
  body: string;
  createdAt: string;
  authorName?: string;
};

export type ReviewFilter = 'all' | 'five' | 'positive' | 'withText';
export type ReviewSort = 'recent' | 'highest' | 'lowest';

/**
 * Search matches the meetup title, review text, and author
 * name (case-insensitive). Filters and sorting never mutate
 * the input list.
 */
export function filterReviews<T extends ReviewItem>(
  items: T[],
  options: { query?: string; filter?: ReviewFilter; sort?: ReviewSort },
): T[] {
  const query = (options.query ?? '').trim().toLowerCase();
  const filter = options.filter ?? 'all';
  const sort = options.sort ?? 'recent';
  const matched = items.filter((item) => {
    if (filter === 'five' && item.rating !== 5) return false;
    if (filter === 'positive' && item.rating < 4) return false;
    if (filter === 'withText' && !item.body.trim()) return false;
    if (!query) return true;
    return [item.eventTitle, item.body, item.authorName ?? '']
      .some((field) => field.toLowerCase().includes(query));
  });
  return [...matched].sort((a, b) => {
    if (sort === 'highest') {
      return b.rating - a.rating
        || b.createdAt.localeCompare(a.createdAt);
    }
    if (sort === 'lowest') {
      return a.rating - b.rating
        || b.createdAt.localeCompare(a.createdAt);
    }
    return b.createdAt.localeCompare(a.createdAt)
      || b.rating - a.rating;
  });
}

export type ReviewInsights = {
  total: number;
  /** Share of 4–5 star reviews, 0–100; null when empty. */
  positiveRate: number | null;
  withText: number;
  /** Reviews written in the current local month. */
  thisMonth: number;
  /** Most-reviewed meetup title and its review count. */
  topMeetup: { title: string; count: number } | null;
};

export function summarizeReviewInsights(
  items: ReviewItem[],
  now = new Date(),
): ReviewInsights {
  const thisMonthKey = monthKeyOf(now);
  const byTitle = new Map<string, number>();
  for (const item of items) {
    if (item.eventTitle) {
      byTitle.set(item.eventTitle, (byTitle.get(item.eventTitle) ?? 0) + 1);
    }
  }
  const top = [...byTitle.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return {
    total: items.length,
    positiveRate: items.length === 0 ? null
      : Math.round(
        (items.filter((item) => item.rating >= 4).length / items.length)
        * 100),
    withText: items.filter((item) => item.body.trim()).length,
    thisMonth: items.filter(
      (item) => monthKeyOfIso(item.createdAt) === thisMonthKey).length,
    topMeetup: top ? { title: top[0], count: top[1] } : null,
  };
}

// --- 2. Group monthly recap ---------------------------------------

export type RecapPost = {
  userId: string;
  createdAt: string;
  kind: string;
  category?: string;
  photoUrl?: string | null;
};

export type RecapMeetup = {
  startsAt: string;
  goingCount: number;
  sample?: boolean;
  seed?: boolean;
};

export type RecapMember = {
  status: string;
  joinedAt?: string | null;
};

export type MonthRecap = {
  /** YYYY-MM of the recapped month. */
  monthKey: string;
  posts: number;
  announcements: number;
  photoPosts: number;
  /** Distinct members who posted that month. */
  authors: number;
  meetups: number;
  goingTotal: number;
  newMembers: number;
  topCategory: { category: string; count: number } | null;
  quiet: boolean;
};

export type GroupMonthlyRecap = {
  current: MonthRecap;
  previous: MonthRecap;
  /** Current minus previous board posts. */
  postsDelta: number;
  meetupsDelta: number;
};

function recapMonth(
  monthKey: string,
  posts: RecapPost[],
  meetups: RecapMeetup[],
  members: RecapMember[],
): MonthRecap {
  const monthPosts = posts.filter(
    (post) => monthKeyOfIso(post.createdAt) === monthKey);
  const boardPosts = monthPosts.filter((post) => post.kind !== 'announcement');
  const monthMeetups = meetups.filter((meetup) =>
    !meetup.sample && !meetup.seed
    && monthKeyOfIso(meetup.startsAt) === monthKey);
  const categoryCounts = new Map<string, number>();
  for (const post of boardPosts) {
    const category = post.category || 'general';
    categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1);
  }
  const top = [...categoryCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const recap: MonthRecap = {
    monthKey,
    posts: boardPosts.length,
    announcements: monthPosts.length - boardPosts.length,
    photoPosts: boardPosts.filter((post) => post.photoUrl).length,
    authors: new Set(boardPosts.map((post) => post.userId)).size,
    meetups: monthMeetups.length,
    goingTotal: monthMeetups.reduce(
      (sum, meetup) => sum + Math.max(0, meetup.goingCount), 0),
    newMembers: members.filter((member) =>
      member.status === 'active' && member.joinedAt
      && monthKeyOfIso(member.joinedAt) === monthKey).length,
    topCategory: top ? { category: top[0], count: top[1] } : null,
    quiet: false,
  };
  recap.quiet = recap.posts === 0 && recap.meetups === 0
    && recap.newMembers === 0 && recap.announcements === 0;
  return recap;
}

/**
 * This month vs last month for one group, from rows the group
 * detail already loaded. Sample/seed meetups never count.
 */
export function buildGroupMonthlyRecap(input: {
  posts: RecapPost[] | null;
  meetups: RecapMeetup[] | null;
  members: RecapMember[] | null;
  now?: Date;
}): GroupMonthlyRecap {
  const now = input.now ?? new Date();
  const currentKey = monthKeyOf(now);
  const previousKey = monthKeyOf(
    shiftMonth(now.getFullYear(), now.getMonth(), -1));
  const posts = input.posts ?? [];
  const meetups = input.meetups ?? [];
  const members = input.members ?? [];
  const current = recapMonth(currentKey, posts, meetups, members);
  const previous = recapMonth(previousKey, posts, meetups, members);
  return {
    current,
    previous,
    postsDelta: current.posts - previous.posts,
    meetupsDelta: current.meetups - previous.meetups,
  };
}

// --- 3. Challenge season / cohort guide ---------------------------

export type SeasonChallenge = {
  id: string;
  title: string;
  topic: string;
  startsOn: string;
  endsOn: string;
  participantCount: number;
  seed?: boolean;
};

export type ChallengeSeason = {
  /** Start month, YYYY-MM; the derived season label key. */
  seasonKey: string;
  year: number;
  month: number;
  /** 1-based cohort among same-topic challenges by start date. */
  cohort: number;
  /** Same-topic challenges known, this one included. */
  cohortTotal: number;
  phase: 'upcoming' | 'active' | 'ended';
  /** Days until start (upcoming) or since end (ended); 0 active. */
  daysAway: number;
  /** Day X of the run while active; null otherwise. */
  dayOfRun: number | null;
  totalDays: number;
  /** Next same-topic challenge that has not started yet. */
  nextCohort: {
    id: string;
    title: string;
    startsOn: string;
    participantCount: number;
  } | null;
};

function dateKeyToUtc(key: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function todayKeyOf(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Season = start month, cohort = order among same-topic
 * challenges. Seed challenges never take a cohort number and
 * are never offered as the next cohort.
 */
export function buildChallengeSeason(input: {
  challenge: SeasonChallenge;
  challenges: SeasonChallenge[] | null;
  now?: Date;
}): ChallengeSeason | null {
  const { challenge } = input;
  const startUtc = dateKeyToUtc(challenge.startsOn);
  const endUtc = dateKeyToUtc(challenge.endsOn);
  if (startUtc === null || endUtc === null) return null;
  const now = input.now ?? new Date();
  const todayUtc = dateKeyToUtc(todayKeyOf(now)) ?? startUtc;
  const dayMs = 86_400_000;
  const totalDays = Math.max(1, Math.round((endUtc - startUtc) / dayMs) + 1);
  const phase = todayUtc < startUtc ? 'upcoming'
    : todayUtc > endUtc ? 'ended' : 'active';
  const sameTopic = (input.challenges ?? [])
    .filter((item) => !item.seed && item.topic === challenge.topic
      && dateKeyToUtc(item.startsOn) !== null)
    .sort((a, b) => a.startsOn.localeCompare(b.startsOn)
      || a.id.localeCompare(b.id));
  const index = sameTopic.findIndex((item) => item.id === challenge.id);
  const next = sameTopic.find((item) =>
    item.id !== challenge.id
    && (dateKeyToUtc(item.startsOn) ?? 0) > todayUtc
    && item.startsOn > challenge.startsOn);
  return {
    seasonKey: challenge.startsOn.slice(0, 7),
    year: Number(challenge.startsOn.slice(0, 4)),
    month: Number(challenge.startsOn.slice(5, 7)),
    cohort: index >= 0 ? index + 1 : sameTopic.length + 1,
    cohortTotal: Math.max(sameTopic.length, index >= 0 ? index + 1 : 1),
    phase,
    daysAway: phase === 'upcoming'
      ? Math.round((startUtc - todayUtc) / dayMs)
      : phase === 'ended'
        ? Math.round((todayUtc - endUtc) / dayMs)
        : 0,
    dayOfRun: phase === 'active'
      ? Math.round((todayUtc - startUtc) / dayMs) + 1
      : null,
    totalDays,
    nextCohort: next ? {
      id: next.id,
      title: next.title,
      startsOn: next.startsOn,
      participantCount: Math.max(0, next.participantCount),
    } : null,
  };
}

// --- Admin aggregates ---------------------------------------------

export type Batch34AdminMetrics = {
  /** Meetup reviews written in the last 90 days. */
  reviewInsights90d: number | null;
  /** Of those, 4–5 star reviews. */
  reviewPositive90d: number | null;
  /** Of those, reviews with written text. */
  reviewWithText90d: number | null;
  /** Groups with board posts this month. */
  recapActiveGroupsMonth: number | null;
  /** Board posts this month across groups. */
  recapBoardPostsMonth: number | null;
  /** Members who joined a group this month. */
  recapNewGroupMembersMonth: number | null;
  /** Challenges starting this month (this season). */
  seasonChallengesMonth: number | null;
  /** Challenges starting next month (next season). */
  seasonChallengesNextMonth: number | null;
  /** Topics with two or more cohorts on record. */
  seasonTopicsWithCohorts: number | null;
};

export const BATCH34_ADMIN_UNAVAILABLE: Batch34AdminMetrics = {
  reviewInsights90d: null,
  reviewPositive90d: null,
  reviewWithText90d: null,
  recapActiveGroupsMonth: null,
  recapBoardPostsMonth: null,
  recapNewGroupMembersMonth: null,
  seasonChallengesMonth: null,
  seasonChallengesNextMonth: null,
  seasonTopicsWithCohorts: null,
};

export type Batch34AdminInput = {
  reviews90d: { rating: number; hasText: boolean }[] | null;
  boardPostsMonth: { communityId: string }[] | null;
  newGroupMembersMonth: number | null;
  challenges: { topic: string; startsOn: string }[] | null;
  now?: Date;
};

export function summarizeBatch34AdminMetrics(
  input: Batch34AdminInput,
): Batch34AdminMetrics {
  const now = input.now ?? new Date();
  const currentKey = monthKeyOf(now);
  const nextKey = monthKeyOf(
    shiftMonth(now.getFullYear(), now.getMonth(), 1));

  let reviewInsights90d: number | null = null;
  let reviewPositive90d: number | null = null;
  let reviewWithText90d: number | null = null;
  if (input.reviews90d) {
    reviewInsights90d = input.reviews90d.length;
    reviewPositive90d = input.reviews90d
      .filter((review) => review.rating >= 4).length;
    reviewWithText90d = input.reviews90d
      .filter((review) => review.hasText).length;
  }

  let recapActiveGroupsMonth: number | null = null;
  let recapBoardPostsMonth: number | null = null;
  if (input.boardPostsMonth) {
    recapBoardPostsMonth = input.boardPostsMonth.length;
    recapActiveGroupsMonth = new Set(
      input.boardPostsMonth.map((post) => post.communityId)).size;
  }

  let seasonChallengesMonth: number | null = null;
  let seasonChallengesNextMonth: number | null = null;
  let seasonTopicsWithCohorts: number | null = null;
  if (input.challenges) {
    seasonChallengesMonth = input.challenges
      .filter((item) => item.startsOn.slice(0, 7) === currentKey).length;
    seasonChallengesNextMonth = input.challenges
      .filter((item) => item.startsOn.slice(0, 7) === nextKey).length;
    const byTopic = new Map<string, number>();
    for (const item of input.challenges) {
      if (item.topic) {
        byTopic.set(item.topic, (byTopic.get(item.topic) ?? 0) + 1);
      }
    }
    seasonTopicsWithCohorts = [...byTopic.values()]
      .filter((count) => count >= 2).length;
  }

  return {
    reviewInsights90d,
    reviewPositive90d,
    reviewWithText90d,
    recapActiveGroupsMonth,
    recapBoardPostsMonth,
    recapNewGroupMembersMonth: input.newGroupMembersMonth,
    seasonChallengesMonth,
    seasonChallengesNextMonth,
    seasonTopicsWithCohorts,
  };
}
