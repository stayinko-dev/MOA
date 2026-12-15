/**
 * Batch unit 3 pure helpers: meetup review collection (reviews I
 * wrote / reviews my meetups received), group activity signals
 * (busy groups, groups with fresh board posts), and challenge
 * recommendation signals (most joined, closing soon). No new
 * schema and no migration: everything derives from existing
 * event_reviews, community_posts, community_events, challenges,
 * and challenge_participants rows the member can already read.
 */

// --------------------------------------------------- review collection

export type ReviewCollectionItem = {
  id: string;
  eventId: string;
  eventTitle: string;
  eventStartsAt: string;
  rating: number;
  body: string;
  createdAt: string;
  /** Reviewer, for reviews received on meetups I hosted. */
  authorName: string;
  authorUsername: string;
};

export type ReviewCollectionSummary = {
  count: number;
  /** One-decimal average; null with no reviews (never a fake 0.0). */
  average: number | null;
  fiveStar: number;
  withBody: number;
  /** Distinct meetups covered by the collection. */
  meetups: number;
};

function validReviews(
  items: ReviewCollectionItem[],
): ReviewCollectionItem[] {
  return items.filter(
    (item) => item.id && item.eventId
      && Number.isInteger(item.rating)
      && item.rating >= 1 && item.rating <= 5,
  );
}

/** Newest first; rows without a real timestamp sink to the end. */
export function sortReviewCollection(
  items: ReviewCollectionItem[],
): ReviewCollectionItem[] {
  return validReviews(items).sort((a, b) => {
    const at = Date.parse(a.createdAt);
    const bt = Date.parse(b.createdAt);
    if (Number.isNaN(at) && Number.isNaN(bt)) return 0;
    if (Number.isNaN(at)) return 1;
    if (Number.isNaN(bt)) return -1;
    return bt - at;
  });
}

export function summarizeReviewCollection(
  items: ReviewCollectionItem[],
): ReviewCollectionSummary {
  const valid = validReviews(items);
  return {
    count: valid.length,
    average: valid.length === 0
      ? null
      : Math.round(
        (valid.reduce((sum, item) => sum + item.rating, 0) / valid.length) * 10,
      ) / 10,
    fiveStar: valid.filter((item) => item.rating === 5).length,
    withBody: valid.filter((item) => item.body.trim().length > 0).length,
    meetups: new Set(valid.map((item) => item.eventId)).size,
  };
}

// ------------------------------------------------------ group activity

export type GroupActivitySignal = {
  /** Board posts seen in the last 7 days (readable rows only). */
  posts7d: number;
  /** Newest board post seen, or null when none was readable. */
  latestPostAt: string | null;
};

export type GroupActivityLike = {
  id: string;
  memberCount: number | null;
  upcomingCount: number;
  pastCount: number;
  nextStartsAt: string | null;
  member: boolean;
  sample: boolean;
  seed?: boolean;
  status?: 'active' | 'archived';
};

export type GroupSortMode = 'default' | 'active' | 'fresh';

/**
 * Activity score from real, readable signals only: upcoming
 * meetups weigh most (a reason to join now), then fresh board
 * posts, past meetups, and readable member count. A group with
 * no signal scores 0 and is never called busy.
 */
export function groupActivityScore(
  group: GroupActivityLike,
  signal: GroupActivitySignal | undefined,
): number {
  return group.upcomingCount * 4
    + (signal?.posts7d ?? 0) * 3
    + Math.min(group.pastCount, 10)
    + Math.min(group.memberCount ?? 0, 50) / 10;
}

function recommendableGroup(group: GroupActivityLike): boolean {
  return !group.sample && !group.seed && group.status !== 'archived';
}

/**
 * Busy groups worth recommending: real, active groups with an
 * actual activity signal, busiest first. Groups I already joined
 * are left out of recommendations; sample/seed/archived too.
 */
export function rankActiveGroups<T extends GroupActivityLike>(
  groups: T[],
  signals: Record<string, GroupActivitySignal>,
  limit = 3,
): { group: T; score: number; posts7d: number }[] {
  return groups
    .filter((group) => recommendableGroup(group) && !group.member)
    .map((group) => ({
      group,
      score: groupActivityScore(group, signals[group.id]),
      posts7d: signals[group.id]?.posts7d ?? 0,
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score
      || (a.group.nextStartsAt ?? '9999').localeCompare(b.group.nextStartsAt ?? '9999'))
    .slice(0, Math.max(0, limit));
}

/**
 * Groups with fresh board posts (last 7 days), newest post first.
 * Board rows are member-readable, so in practice these are groups
 * I belong to; a post is only ever shown when a real row was read.
 */
export function groupsWithFreshPosts<T extends GroupActivityLike>(
  groups: T[],
  signals: Record<string, GroupActivitySignal>,
  limit = 5,
): { group: T; posts7d: number; latestPostAt: string }[] {
  return groups
    .filter((group) => recommendableGroup(group))
    .flatMap((group) => {
      const signal = signals[group.id];
      if (!signal || signal.posts7d <= 0 || !signal.latestPostAt) return [];
      return [{ group, posts7d: signal.posts7d, latestPostAt: signal.latestPostAt }];
    })
    .sort((a, b) => Date.parse(b.latestPostAt) - Date.parse(a.latestPostAt))
    .slice(0, Math.max(0, limit));
}

/** List ordering for the groups screen; default keeps server order. */
export function sortGroupsByActivity<T extends GroupActivityLike>(
  groups: T[],
  signals: Record<string, GroupActivitySignal>,
  mode: GroupSortMode,
): T[] {
  if (mode === 'default') return groups;
  const ranked = [...groups];
  if (mode === 'active') {
    ranked.sort((a, b) =>
      groupActivityScore(b, signals[b.id]) - groupActivityScore(a, signals[a.id]));
  } else {
    ranked.sort((a, b) => {
      const at = signals[a.id]?.latestPostAt;
      const bt = signals[b.id]?.latestPostAt;
      if (!at && !bt) {
        return groupActivityScore(b, signals[b.id])
          - groupActivityScore(a, signals[a.id]);
      }
      if (!at) return 1;
      if (!bt) return -1;
      return Date.parse(bt) - Date.parse(at);
    });
  }
  return ranked;
}

/** Build per-group signals from readable board rows. */
export function buildGroupActivitySignals(
  posts: { communityId: string; createdAt: string }[],
  now = new Date(),
): Record<string, GroupActivitySignal> {
  const weekAgo = now.getTime() - 7 * 24 * 3600_000;
  const signals: Record<string, GroupActivitySignal> = {};
  for (const post of posts) {
    const at = Date.parse(post.createdAt);
    if (!post.communityId || Number.isNaN(at)) continue;
    const entry = signals[post.communityId]
      ?? { posts7d: 0, latestPostAt: null };
    if (at >= weekAgo) entry.posts7d += 1;
    if (!entry.latestPostAt || at > Date.parse(entry.latestPostAt)) {
      entry.latestPostAt = post.createdAt;
    }
    signals[post.communityId] = entry;
  }
  return signals;
}

// ------------------------------------------------- challenge recommend

export type ChallengeSignalLike = {
  id: string;
  startsOn: string;
  endsOn: string;
  phase: 'upcoming' | 'active' | 'ended';
  participantCount: number;
  joined: boolean;
  seed?: boolean;
};

export type ChallengeSortMode = 'default' | 'popular' | 'closing';

/** Whole days from today until the end date; null on bad input. */
export function challengeDaysLeft(
  endsOn: string,
  today: string,
): number | null {
  const end = Date.parse(`${endsOn}T00:00:00Z`);
  const start = Date.parse(`${today}T00:00:00Z`);
  if (Number.isNaN(end) || Number.isNaN(start)) return null;
  return Math.round((end - start) / 86_400_000);
}

/** Closing soon: not ended and the end date is within 3 days. */
export function isChallengeClosingSoon(
  challenge: ChallengeSignalLike,
  today: string,
): boolean {
  if (challenge.phase === 'ended') return false;
  const left = challengeDaysLeft(challenge.endsOn, today);
  return left !== null && left >= 0 && left <= 3;
}

function recommendableChallenge(challenge: ChallengeSignalLike): boolean {
  return !challenge.seed && challenge.phase !== 'ended';
}

/**
 * Most-joined challenges worth recommending: real, still open,
 * not already joined, with at least one participant. Ties break
 * toward the sooner end date.
 */
export function rankPopularChallenges<T extends ChallengeSignalLike>(
  challenges: T[],
  limit = 3,
): T[] {
  return challenges
    .filter((challenge) => recommendableChallenge(challenge)
      && !challenge.joined && challenge.participantCount > 0)
    .sort((a, b) => b.participantCount - a.participantCount
      || a.endsOn.localeCompare(b.endsOn))
    .slice(0, Math.max(0, limit));
}

/** Open challenges ending within 3 days, soonest end first. */
export function closingSoonChallenges<T extends ChallengeSignalLike>(
  challenges: T[],
  today: string,
  limit = 5,
): { challenge: T; daysLeft: number }[] {
  return challenges
    .filter((challenge) => recommendableChallenge(challenge))
    .flatMap((challenge) => {
      const daysLeft = challengeDaysLeft(challenge.endsOn, today);
      if (daysLeft === null || daysLeft < 0 || daysLeft > 3) return [];
      return [{ challenge, daysLeft }];
    })
    .sort((a, b) => a.daysLeft - b.daysLeft
      || b.challenge.participantCount - a.challenge.participantCount)
    .slice(0, Math.max(0, limit));
}

/** List ordering for the challenges screen; default keeps order. */
export function sortChallengesBySignal<T extends ChallengeSignalLike>(
  challenges: T[],
  mode: ChallengeSortMode,
  today: string,
): T[] {
  if (mode === 'default') return challenges;
  const ranked = [...challenges];
  const phaseRank = { active: 0, upcoming: 1, ended: 2 } as const;
  if (mode === 'popular') {
    ranked.sort((a, b) => phaseRank[a.phase] - phaseRank[b.phase]
      || b.participantCount - a.participantCount
      || a.endsOn.localeCompare(b.endsOn));
  } else {
    ranked.sort((a, b) => {
      const aLeft = challengeDaysLeft(a.endsOn, today);
      const bLeft = challengeDaysLeft(b.endsOn, today);
      const aOpen = a.phase !== 'ended' && aLeft !== null && aLeft >= 0;
      const bOpen = b.phase !== 'ended' && bLeft !== null && bLeft >= 0;
      if (aOpen && bOpen) return (aLeft ?? 0) - (bLeft ?? 0);
      if (aOpen) return -1;
      if (bOpen) return 1;
      return phaseRank[a.phase] - phaseRank[b.phase];
    });
  }
  return ranked;
}

// ------------------------------------------------------------ admin side

export type Batch3AdminMetrics = {
  reviews7d: number | null;
  reviewEvents: number | null;
  groupFreshGroups7d: number | null;
  groupUpcomingGroups: number | null;
  challengeClosingSoon: number | null;
  challengeActiveParticipants: number | null;
};

export const BATCH3_ADMIN_UNAVAILABLE: Batch3AdminMetrics = {
  reviews7d: null,
  reviewEvents: null,
  groupFreshGroups7d: null,
  groupUpcomingGroups: null,
  challengeClosingSoon: null,
  challengeActiveParticipants: null,
};

/**
 * Aggregate counts only for the review collection, group activity,
 * and challenge recommendation signals. Review bodies and who
 * reviewed whom are never exposed; a null input (rows unreadable)
 * stays null instead of becoming a fake zero.
 */
export function summarizeBatch3AdminMetrics(input: {
  reviews: { createdAt: string; eventId: string }[] | null;
  boardPosts: { createdAt: string; communityId: string }[] | null;
  events: { communityId: string; startsAt: string }[] | null;
  challenges: { id: string; startsOn: string; endsOn: string; status: string }[] | null;
  participants: { challengeId: string; userId: string }[] | null;
  today: string;
  now?: Date;
}): Batch3AdminMetrics {
  const now = input.now ?? new Date();
  const weekAgo = now.getTime() - 7 * 24 * 3600_000;
  const recent = (value: string) => Date.parse(value) >= weekAgo;

  const openChallenges = input.challenges === null
    ? null
    : input.challenges.filter(
      (row) => row.status !== 'archived' && row.endsOn >= input.today,
    );
  const activeChallengeIds = openChallenges === null
    ? null
    : new Set(
      openChallenges
        .filter((row) => row.startsOn <= input.today)
        .map((row) => row.id),
    );

  return {
    reviews7d: input.reviews === null
      ? null
      : input.reviews.filter((row) => recent(row.createdAt)).length,
    reviewEvents: input.reviews === null
      ? null
      : new Set(input.reviews.map((row) => row.eventId)).size,
    groupFreshGroups7d: input.boardPosts === null
      ? null
      : new Set(
        input.boardPosts.filter((row) => recent(row.createdAt))
          .map((row) => row.communityId),
      ).size,
    groupUpcomingGroups: input.events === null
      ? null
      : new Set(
        input.events
          .filter((row) => Date.parse(row.startsAt) >= now.getTime())
          .map((row) => row.communityId),
      ).size,
    challengeClosingSoon: openChallenges === null
      ? null
      : openChallenges.filter((row) => {
        const left = challengeDaysLeft(row.endsOn, input.today);
        return left !== null && left >= 0 && left <= 3;
      }).length,
    challengeActiveParticipants: activeChallengeIds === null
      || input.participants === null
      ? null
      : new Set(
        input.participants
          .filter((row) => activeChallengeIds.has(row.challengeId))
          .map((row) => row.userId),
      ).size,
  };
}
