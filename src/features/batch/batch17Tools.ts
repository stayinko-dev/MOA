/**
 * Batch unit 17 pure logic, no migration:
 * 1. Post-meetup review prompt: a past meetup already loads its
 *    going attendees and event_reviews, so who reviewed, who is
 *    still pending, and the review coverage derive from those
 *    rows. Only a going attendee of a real past meetup is
 *    prompted (the same rule the review RLS enforces); samples
 *    and seeds never prompt.
 * 2. Group popular posts: the group board stores no likes or
 *    comments, so popularity is scored only from stored
 *    signals — manager pin, announcement, photo, review/photo/
 *    question category, substantive body, recency — and the
 *    copy discloses that basis. A post with no signal is not
 *    called popular.
 * 3. Challenge together-invite: participant count, period, my
 *    streak/progress already load on the detail, so the next
 *    participant milestone, invite urgency, and which share
 *    templates are honest (streak only when I have one,
 *    together only when people already joined) derive without
 *    new schema. Ended and seed challenges cannot be invited.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0.
 */

const DAY_MS = 24 * 3600_000;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function parseDay(isoDay: string): number {
  const [y, m, d] = isoDay.split('-').map(Number);
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1);
}

// --- 1. Post-meetup review prompt --------------------------------

export type ReviewPromptAttendee = {
  userId: string;
  displayName: string;
};

export type ReviewPromptReview = {
  userId: string;
  rating: number;
};

export type ReviewPromptSummary = {
  /** Past, real meetup and I was going: the review RLS rule. */
  eligible: boolean;
  /** Whole days since the meetup started; null when unknown. */
  daysSince: number | null;
  /** Within the first week, when a review is still fresh. */
  fresh: boolean;
  attendeeCount: number;
  /** Going attendees who left a review (deduped). */
  reviewedCount: number;
  pendingCount: number;
  /** reviewedCount / attendeeCount, or null with no attendees. */
  coveragePercent: number | null;
  myReviewDone: boolean;
  allReviewed: boolean;
  averageRating: number | null;
  /** Attendees other than me who have not reviewed yet. */
  pendingAttendees: ReviewPromptAttendee[];
  reviewedAttendees: ReviewPromptAttendee[];
};

export function summarizeReviewPrompt(input: {
  past: boolean;
  sample?: boolean;
  seed?: boolean;
  startsAt: string;
  iAmGoing: boolean;
  myUserId: string | null;
  attendees: ReviewPromptAttendee[];
  reviews: ReviewPromptReview[];
  now?: Date;
}): ReviewPromptSummary {
  const nowMs = (input.now ?? new Date()).getTime();
  const startsMs = Date.parse(input.startsAt);
  const daysSince = Number.isNaN(startsMs)
    ? null
    : Math.max(0, Math.floor((nowMs - startsMs) / DAY_MS));

  const attendeeIds = new Set(input.attendees.map((row) => row.userId));
  const reviewedIds = new Set(
    input.reviews
      .map((row) => row.userId)
      .filter((userId) => attendeeIds.has(userId)),
  );
  const ratings = input.reviews
    .filter((row) => attendeeIds.has(row.userId))
    .map((row) => row.rating)
    .filter((rating) => rating >= 1 && rating <= 5);

  const reviewedAttendees = input.attendees
    .filter((row) => reviewedIds.has(row.userId));
  const pendingAttendees = input.attendees
    .filter((row) => !reviewedIds.has(row.userId)
      && row.userId !== input.myUserId);
  const attendeeCount = input.attendees.length;
  const reviewedCount = reviewedAttendees.length;

  return {
    eligible: input.past && !input.sample && !input.seed
      && input.iAmGoing,
    daysSince,
    fresh: daysSince !== null && daysSince <= 7,
    attendeeCount,
    reviewedCount,
    pendingCount: attendeeCount - reviewedCount,
    coveragePercent: attendeeCount === 0
      ? null
      : round1((reviewedCount / attendeeCount) * 100),
    myReviewDone: Boolean(
      input.myUserId && reviewedIds.has(input.myUserId),
    ),
    allReviewed: attendeeCount > 0 && reviewedCount === attendeeCount,
    averageRating: ratings.length === 0
      ? null
      : round1(ratings.reduce((sum, rating) => sum + rating, 0)
        / ratings.length),
    pendingAttendees,
    reviewedAttendees,
  };
}

/** Append a quick phrase to the review draft once, capped. */
export function appendReviewPhrase(
  current: string,
  phrase: string,
  maxLength = 1000,
): string {
  const cleaned = phrase.trim();
  if (!cleaned) return current;
  if (current.includes(cleaned)) return current;
  const joined = current.trim()
    ? `${current.trim()} ${cleaned}`
    : cleaned;
  return joined.slice(0, maxLength);
}

// --- 2. Group popular posts --------------------------------------

export type GroupPopularReason =
  | 'pinned' | 'announcement' | 'photo' | 'review' | 'question'
  | 'recent';

export type GroupBoardPostRow = {
  id: string;
  body: string;
  displayName: string;
  createdAt: string;
  kind: 'post' | 'announcement';
  pinnedAt: string | null;
  category: string;
  hasPhoto: boolean;
};

export type GroupPopularPost = GroupBoardPostRow & {
  score: number;
  reasons: GroupPopularReason[];
};

export type GroupPopularSummary = {
  posts: GroupPopularPost[];
  totalPosts: number;
  /** Posts carrying at least one popularity signal. */
  signalPosts: number;
  photoPosts: number;
  pinnedPosts: number;
  reviewPosts: number;
};

/** Minimum score for a board post to be called popular. */
export const GROUP_POPULAR_MIN_SCORE = 20;

export function groupBoardPostScore(
  post: GroupBoardPostRow,
  now: Date = new Date(),
): { score: number; reasons: GroupPopularReason[] } {
  const reasons: GroupPopularReason[] = [];
  let score = 0;
  if (post.pinnedAt) {
    score += 40;
    reasons.push('pinned');
  }
  if (post.kind === 'announcement') {
    score += 25;
    reasons.push('announcement');
  }
  if (post.hasPhoto) {
    score += 20;
    reasons.push('photo');
  }
  if (post.category === 'review') {
    score += 15;
    reasons.push('review');
  } else if (post.category === 'photo') {
    score += 10;
  } else if (post.category === 'question') {
    score += 8;
    reasons.push('question');
  }
  // A substantive post, capped so length alone never headlines.
  score += Math.min(15, Math.floor(post.body.trim().length / 40));
  const createdMs = Date.parse(post.createdAt);
  if (!Number.isNaN(createdMs)) {
    const ageDays = (now.getTime() - createdMs) / DAY_MS;
    if (ageDays >= 0 && ageDays <= 1) score += 20;
    else if (ageDays <= 3) score += 15;
    else if (ageDays <= 7) score += 10;
    else if (ageDays <= 30) score += 5;
    if (ageDays >= 0 && ageDays <= 7) reasons.push('recent');
  }
  return { score, reasons };
}

export function groupPopularPosts(
  posts: GroupBoardPostRow[],
  now: Date = new Date(),
  limit = 3,
): GroupPopularSummary {
  const scored = posts
    .map((post) => ({ ...post, ...groupBoardPostScore(post, now) }))
    .filter((post) => post.score >= GROUP_POPULAR_MIN_SCORE)
    .sort((a, b) => b.score - a.score
      || b.createdAt.localeCompare(a.createdAt));
  return {
    posts: scored.slice(0, Math.max(0, limit)),
    totalPosts: posts.length,
    signalPosts: scored.length,
    photoPosts: posts.filter((post) => post.hasPhoto).length,
    pinnedPosts: posts.filter((post) => post.pinnedAt).length,
    reviewPosts: posts.filter(
      (post) => post.category === 'review',
    ).length,
  };
}

// --- 3. Challenge together-invite --------------------------------

export const CHALLENGE_MILESTONES = [
  5, 10, 20, 30, 50, 100, 200, 500,
] as const;

export type ChallengeInviteTemplateKind =
  | 'friendly' | 'goal' | 'streak' | 'together';

export type ChallengeInvitePlan = {
  canInvite: boolean;
  ended: boolean;
  seed: boolean;
  /** Next participant milestone, null past the last one. */
  nextMilestone: number | null;
  remainingToMilestone: number | null;
  /** Progress from the previous milestone to the next, percent. */
  milestoneProgressPercent: number | null;
  /** Days until start (upcoming), null otherwise. */
  daysToStart: number | null;
  /** Days left including today (active), null otherwise. */
  daysLeft: number | null;
  urgency: 'starts-soon' | 'last-days' | 'ended' | 'open';
  /** Share templates that are honest for this challenge. */
  templates: ChallengeInviteTemplateKind[];
};

export function challengeInvitePlan(input: {
  phase: 'upcoming' | 'active' | 'ended';
  seed?: boolean;
  participantCount: number;
  startsOn: string;
  endsOn: string;
  joined: boolean;
  myStreak: number;
  /** Local today (YYYY-MM-DD). */
  today: string;
}): ChallengeInvitePlan {
  const todayMs = parseDay(input.today);
  const daysToStart = input.phase === 'upcoming'
    ? Math.max(0, Math.round((parseDay(input.startsOn) - todayMs) / DAY_MS))
    : null;
  const daysLeft = input.phase === 'active'
    ? Math.max(1, Math.round((parseDay(input.endsOn) - todayMs) / DAY_MS) + 1)
    : null;

  const nextMilestone = CHALLENGE_MILESTONES
    .find((milestone) => milestone > input.participantCount) ?? null;
  const previousMilestone = [...CHALLENGE_MILESTONES]
    .reverse()
    .find((milestone) => milestone <= input.participantCount) ?? 0;

  const templates: ChallengeInviteTemplateKind[] = ['friendly', 'goal'];
  if (input.joined && input.myStreak > 0) templates.push('streak');
  if (input.participantCount >= 3) templates.push('together');

  return {
    canInvite: input.phase !== 'ended' && !input.seed,
    ended: input.phase === 'ended',
    seed: Boolean(input.seed),
    nextMilestone,
    remainingToMilestone: nextMilestone === null
      ? null
      : nextMilestone - input.participantCount,
    milestoneProgressPercent: nextMilestone === null
      ? null
      : round1(
        ((input.participantCount - previousMilestone)
          / (nextMilestone - previousMilestone)) * 100,
      ),
    daysToStart,
    daysLeft,
    urgency: input.phase === 'ended'
      ? 'ended'
      : daysToStart !== null && daysToStart <= 3
        ? 'starts-soon'
        : daysLeft !== null && daysLeft <= 3
          ? 'last-days'
          : 'open',
    templates,
  };
}

/**
 * Fill a challenge invite template; a line whose placeholder has
 * no value is dropped instead of sharing an empty label.
 */
export function fillChallengeInviteText(
  template: string,
  values: Record<string, string | number | null | undefined>,
): string {
  return template
    .split('\n')
    .map((line) => {
      const placeholders = [...line.matchAll(/\{(\w+)\}/g)];
      if (placeholders.some((match) => {
        const value = values[match[1]];
        return value === null || value === undefined
          || String(value).trim() === '';
      })) {
        return null;
      }
      return placeholders.reduce(
        (text, match) => text.replaceAll(
          match[0], String(values[match[1]]),
        ),
        line,
      );
    })
    .filter((line): line is string => line !== null)
    .join('\n')
    .trim();
}

// --- Admin aggregates --------------------------------------------

export type Batch17AdminMetrics = {
  /** Meetup reviews written in the last 7 days. */
  reviewPromptReviews7d: number | null;
  /** Distinct meetups reviewed in the last 30 days. */
  reviewPromptMeetups30d: number | null;
  /** Distinct members who reviewed in the last 30 days. */
  reviewPromptAuthors30d: number | null;
  /** Board posts with a popularity signal, last 30 days. */
  groupPopularSignalPosts30d: number | null;
  /** Groups with such a post, last 30 days. */
  groupPopularGroups30d: number | null;
  /** Upcoming/active real challenges open to invites. */
  challengeInviteable: number | null;
  /** Participants across those inviteable challenges. */
  challengeInviteParticipants: number | null;
  /** Inviteable challenges 1-2 people from a milestone. */
  challengeNearMilestone: number | null;
};

export const BATCH17_ADMIN_UNAVAILABLE: Batch17AdminMetrics = {
  reviewPromptReviews7d: null,
  reviewPromptMeetups30d: null,
  reviewPromptAuthors30d: null,
  groupPopularSignalPosts30d: null,
  groupPopularGroups30d: null,
  challengeInviteable: null,
  challengeInviteParticipants: null,
  challengeNearMilestone: null,
};

export type Batch17AdminInput = {
  /** Reviews from the last 30 days, or null. */
  reviews30d: {
    eventId: string;
    userId: string;
    createdAt: string;
  }[] | null;
  /** Group board posts from the last 30 days, or null. */
  boardPosts30d: {
    communityId: string;
    createdAt: string;
    kind: string;
    category: string;
    hasPhoto: boolean;
    pinned: boolean;
  }[] | null;
  /** Challenges with participant counts, or null. */
  challenges: {
    startsOn: string;
    endsOn: string;
    seed: boolean;
    participantCount: number;
  }[] | null;
  /** Local today (YYYY-MM-DD). */
  today: string;
  now?: Date;
};

export function summarizeBatch17AdminMetrics(
  input: Batch17AdminInput,
): Batch17AdminMetrics {
  const nowMs = (input.now ?? new Date()).getTime();

  let reviewPromptReviews7d: number | null = null;
  let reviewPromptMeetups30d: number | null = null;
  let reviewPromptAuthors30d: number | null = null;
  if (input.reviews30d) {
    reviewPromptReviews7d = input.reviews30d.filter((row) => {
      const at = Date.parse(row.createdAt);
      return !Number.isNaN(at) && at >= nowMs - 7 * DAY_MS && at <= nowMs;
    }).length;
    reviewPromptMeetups30d = new Set(
      input.reviews30d.map((row) => row.eventId).filter(Boolean),
    ).size;
    reviewPromptAuthors30d = new Set(
      input.reviews30d.map((row) => row.userId).filter(Boolean),
    ).size;
  }

  let groupPopularSignalPosts30d: number | null = null;
  let groupPopularGroups30d: number | null = null;
  if (input.boardPosts30d) {
    const signal = input.boardPosts30d.filter((row) => (
      row.pinned || row.kind === 'announcement' || row.hasPhoto
      || row.category === 'review' || row.category === 'photo'
    ));
    groupPopularSignalPosts30d = signal.length;
    groupPopularGroups30d = new Set(
      signal.map((row) => row.communityId).filter(Boolean),
    ).size;
  }

  let challengeInviteable: number | null = null;
  let challengeInviteParticipants: number | null = null;
  let challengeNearMilestone: number | null = null;
  if (input.challenges) {
    const inviteable = input.challenges.filter(
      (row) => !row.seed && row.endsOn >= input.today,
    );
    challengeInviteable = inviteable.length;
    challengeInviteParticipants = inviteable.reduce(
      (sum, row) => sum + row.participantCount, 0,
    );
    challengeNearMilestone = inviteable.filter((row) => {
      const next = CHALLENGE_MILESTONES
        .find((milestone) => milestone > row.participantCount);
      return next !== undefined && next - row.participantCount <= 2;
    }).length;
  }

  return {
    reviewPromptReviews7d,
    reviewPromptMeetups30d,
    reviewPromptAuthors30d,
    groupPopularSignalPosts30d,
    groupPopularGroups30d,
    challengeInviteable,
    challengeInviteParticipants,
    challengeNearMilestone,
  };
}
