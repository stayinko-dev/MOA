/**
 * Batch unit 37 pure logic, no migration:
 * 1. Meetup cancel/postpone notice flow: community_events
 *    has no status column, so a change rides the existing
 *    announcement flow with a marker and structured footer
 *    (kind, original time, new time). Members see the latest
 *    change as a banner in the meetup detail. A postpone by
 *    the host also moves the real start time through the
 *    existing reschedule path; a cancel notice does not
 *    pretend RSVPs were auto-cancelled, and the panel says
 *    so plainly.
 * 2. Group welcome message templates: four editable
 *    templates (warm, brief, first-meetup guide, rules
 *    reminder) filled with the group name and the real new
 *    members of the last seven days, posted through the
 *    same welcome announcement marker as before so the
 *    already-welcomed check keeps working. Nothing is sent
 *    automatically.
 * 3. Challenge completion celebration share card: shown
 *    only when my real check-ins complete the challenge,
 *    with my days, streak, participants, and rank when
 *    readable. Seed challenges never get a celebration
 *    card. Sharing is the member's own action.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Notice text, member
 * names, and challenge titles are never reported.
 */

import { WELCOME_MARKER } from './batch14Tools';

// --- 1. Meetup cancel/postpone notice -----------------------------

export const CHANGE_MARKER = '#MOAMeetupChange';

export type MeetupChangeKind = 'cancel' | 'postpone';

export type MeetupChangeReason =
  | 'weather' | 'host' | 'venue' | 'lowTurnout' | 'other';

export const MEETUP_CHANGE_REASONS: readonly MeetupChangeReason[] = [
  'weather', 'host', 'venue', 'lowTurnout', 'other',
];

export type MeetupChangeNotice = {
  kind: MeetupChangeKind;
  reason: MeetupChangeReason;
  /** ISO start the notice was written against. */
  originalStartsAt: string;
  /** ISO new start for a postpone, null for a cancel. */
  newStartsAt: string | null;
  createdAt: string;
  body: string;
};

/**
 * Validate a change before anything is posted or moved.
 * A postpone needs a real future time different from the
 * current start; a cancel needs no new time. Returns a
 * stable error key, or null when the change can proceed.
 */
export function meetupChangeError(input: {
  kind: MeetupChangeKind;
  startsAt: string;
  newStartsAt?: string | null;
  now?: Date;
}): 'past-meetup' | 'new-time-required' | 'new-time-past'
  | 'new-time-same' | null {
  const nowMs = (input.now ?? new Date()).getTime();
  const starts = new Date(input.startsAt).getTime();
  if (Number.isNaN(starts) || starts <= nowMs) return 'past-meetup';
  if (input.kind === 'cancel') return null;
  if (!input.newStartsAt) return 'new-time-required';
  const next = new Date(input.newStartsAt).getTime();
  if (Number.isNaN(next) || next <= nowMs) return 'new-time-past';
  if (next === starts) return 'new-time-same';
  return null;
}

/**
 * Build the announcement body: the localized human text
 * first, then the marker and a structured footer the
 * banner and admin counts can parse in either locale.
 */
export function buildMeetupChangeNotice(input: {
  kind: MeetupChangeKind;
  reason: MeetupChangeReason;
  headline: string;
  detail: string;
  originalStartsAt: string;
  newStartsAt?: string | null;
}): string {
  const lines = [input.headline.trim()];
  if (input.detail.trim()) lines.push('', input.detail.trim());
  lines.push(
    '',
    CHANGE_MARKER,
    `kind=${input.kind}`,
    `reason=${input.reason}`,
    `from=${input.originalStartsAt}`,
  );
  if (input.kind === 'postpone' && input.newStartsAt) {
    lines.push(`to=${input.newStartsAt}`);
  }
  return lines.join('\n').slice(0, 5000);
}

/** Parse one announcement body, or null when not a change. */
export function parseMeetupChangeNotice(
  body: string,
  createdAt: string,
): MeetupChangeNotice | null {
  if (!(body ?? '').includes(CHANGE_MARKER)) return null;
  const field = (name: string): string | null => {
    const match = body.match(new RegExp(`^${name}=(.+)$`, 'm'));
    return match ? match[1].trim() : null;
  };
  const kind = field('kind');
  if (kind !== 'cancel' && kind !== 'postpone') return null;
  const reasonRaw = field('reason');
  const reason = (MEETUP_CHANGE_REASONS as readonly string[])
    .includes(reasonRaw ?? '')
    ? reasonRaw as MeetupChangeReason : 'other';
  const from = field('from');
  if (!from || Number.isNaN(new Date(from).getTime())) return null;
  const to = field('to');
  return {
    kind,
    reason,
    originalStartsAt: from,
    newStartsAt: kind === 'postpone' && to
      && !Number.isNaN(new Date(to).getTime()) ? to : null,
    createdAt,
    body,
  };
}

/**
 * The latest change notice that still describes this
 * meetup. A postpone notice is stale once the meetup's
 * start no longer matches either side of it (it was moved
 * again), and any notice written against a different
 * original time is not shown as current.
 */
export function latestMeetupChange(
  posts: { body: string; createdAt: string }[],
  startsAt: string,
): MeetupChangeNotice | null {
  const notices = posts
    .map((post) => parseMeetupChangeNotice(post.body, post.createdAt))
    .filter((notice): notice is MeetupChangeNotice => notice !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const latest = notices[0] ?? null;
  if (!latest) return null;
  const current = new Date(startsAt).getTime();
  const from = new Date(latest.originalStartsAt).getTime();
  const to = latest.newStartsAt
    ? new Date(latest.newStartsAt).getTime() : null;
  if (latest.kind === 'cancel') {
    return current === from ? latest : null;
  }
  return current === from || current === to ? latest : null;
}

// --- 2. Group welcome message templates ---------------------------

export type WelcomeTemplateId =
  | 'warm' | 'brief' | 'firstMeetup' | 'rules';

export const WELCOME_TEMPLATE_IDS: readonly WelcomeTemplateId[] = [
  'warm', 'brief', 'firstMeetup', 'rules',
];

/**
 * Fill a welcome template with the group name and member
 * names and append the existing welcome marker, so the
 * already-welcomed coverage check keeps working. Edited
 * text is respected; the marker is added only when absent.
 */
export function buildWelcomeTemplateMessage(
  template: string,
  groupName: string,
  names: string,
): string {
  const body = template
    .replaceAll('{group}', groupName)
    .replaceAll('{names}', names)
    .trim()
    .slice(0, 5000);
  if (!body) return '';
  return body.includes(WELCOME_MARKER)
    ? body : `${body}\n\n${WELCOME_MARKER}`.slice(0, 5000);
}

/** True when a board post is a welcome announcement. */
export function isWelcomeAnnouncement(body: string): boolean {
  return (body ?? '').includes(WELCOME_MARKER);
}

// --- 3. Challenge completion celebration card ---------------------

export type CelebrationCard = {
  eligible: boolean;
  /** Real check-in days, capped at the challenge length. */
  days: number;
  totalDays: number;
  streak: number;
  participantCount: number;
  /** My rank when participant progress is readable. */
  rank: number | null;
};

/**
 * Celebration eligibility from real rows only: my check-ins
 * complete the challenge and it is not a seed. Progress is
 * recomputed from counts, never trusted from a badge flag
 * alone when the counts disagree.
 */
export function celebrationCard(input: {
  seed?: boolean;
  completedByMe: boolean;
  myCheckinCount: number;
  totalDays: number;
  myStreak: number;
  participantCount: number;
  rank?: number | null;
}): CelebrationCard {
  const totalDays = Math.max(0, input.totalDays);
  const days = Math.min(
    Math.max(0, input.myCheckinCount), totalDays || Infinity);
  return {
    eligible: !input.seed && input.completedByMe
      && totalDays > 0 && input.myCheckinCount >= totalDays,
    days: Number.isFinite(days) ? days : input.myCheckinCount,
    totalDays,
    streak: Math.max(0, input.myStreak),
    participantCount: Math.max(0, input.participantCount),
    rank: input.rank && input.rank > 0 ? input.rank : null,
  };
}

/** Fill the localized celebration share text. */
export function buildCelebrationShareText(
  template: string,
  input: { title: string; card: CelebrationCard },
): string {
  return template
    .replaceAll('{title}', input.title)
    .replaceAll('{days}', String(input.card.days))
    .replaceAll('{total}', String(input.card.totalDays))
    .replaceAll('{streak}', String(input.card.streak))
    .replaceAll('{participants}', String(input.card.participantCount))
    .trim();
}

// --- Admin aggregates ---------------------------------------------

export type Batch37AdminMetrics = {
  /** Change notices posted in the last 90 days. */
  changeNotices90d: number | null;
  /** Of those, cancels. */
  changeCancels90d: number | null;
  /** Of those, postpones. */
  changePostpones90d: number | null;
  /** Welcome announcements in the last 90 days. */
  welcomeAnnouncements90d: number | null;
  /** Groups that posted a welcome in 90 days. */
  welcomeGroups90d: number | null;
  /** Active members who joined a group in 7 days. */
  welcomeNewMembers7d: number | null;
  /** Challenges whose period has ended. */
  celebrationEndedChallenges: number | null;
  /** Members who completed any ended challenge. */
  celebrationCompleters: number | null;
  /** Check-ins across ended challenges. */
  celebrationCheckins: number | null;
};

export const BATCH37_ADMIN_UNAVAILABLE: Batch37AdminMetrics = {
  changeNotices90d: null,
  changeCancels90d: null,
  changePostpones90d: null,
  welcomeAnnouncements90d: null,
  welcomeGroups90d: null,
  welcomeNewMembers7d: null,
  celebrationEndedChallenges: null,
  celebrationCompleters: null,
  celebrationCheckins: null,
};

export type Batch37AdminInput = {
  /** Community board posts, bodies used only for markers. */
  boardPosts: {
    body: string; createdAt: string; communityId: string;
  }[] | null;
  /** Active group memberships with join time. */
  memberships: { joinedAt: string; role: string }[] | null;
  /** Challenges with per-member check-in counts. */
  challenges: {
    endsOn: string; totalDays: number;
    checkinsByMember: number[];
  }[] | null;
  now?: Date;
};

const DAY_MS = 86_400_000;

export function summarizeBatch37AdminMetrics(
  input: Batch37AdminInput,
): Batch37AdminMetrics {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const since90d = nowMs - 90 * DAY_MS;
  const since7d = nowMs - 7 * DAY_MS;

  let changeNotices90d: number | null = null;
  let changeCancels90d: number | null = null;
  let changePostpones90d: number | null = null;
  let welcomeAnnouncements90d: number | null = null;
  let welcomeGroups90d: number | null = null;
  if (input.boardPosts) {
    const recent = input.boardPosts.filter((post) => {
      const at = new Date(post.createdAt).getTime();
      return !Number.isNaN(at) && at >= since90d && at <= nowMs;
    });
    const changes = recent
      .map((post) => parseMeetupChangeNotice(post.body, post.createdAt))
      .filter((notice): notice is MeetupChangeNotice => notice !== null);
    changeNotices90d = changes.length;
    changeCancels90d = changes
      .filter((notice) => notice.kind === 'cancel').length;
    changePostpones90d = changes
      .filter((notice) => notice.kind === 'postpone').length;
    const welcomes = recent.filter(
      (post) => isWelcomeAnnouncement(post.body));
    welcomeAnnouncements90d = welcomes.length;
    welcomeGroups90d = new Set(
      welcomes.map((post) => post.communityId).filter(Boolean)).size;
  }

  let welcomeNewMembers7d: number | null = null;
  if (input.memberships) {
    welcomeNewMembers7d = input.memberships.filter((member) => {
      const at = new Date(member.joinedAt).getTime();
      return member.role !== 'host' && !Number.isNaN(at)
        && at >= since7d && at <= nowMs;
    }).length;
  }

  let celebrationEndedChallenges: number | null = null;
  let celebrationCompleters: number | null = null;
  let celebrationCheckins: number | null = null;
  if (input.challenges) {
    const today = `${now.getFullYear()}-${
      String(now.getMonth() + 1).padStart(2, '0')}-${
      String(now.getDate()).padStart(2, '0')}`;
    const ended = input.challenges.filter(
      (challenge) => challenge.endsOn < today
        && challenge.totalDays > 0);
    celebrationEndedChallenges = ended.length;
    celebrationCompleters = ended.reduce(
      (sum, challenge) => sum + challenge.checkinsByMember
        .filter((count) => count >= challenge.totalDays).length, 0);
    celebrationCheckins = ended.reduce(
      (sum, challenge) => sum + challenge.checkinsByMember
        .reduce((inner, count) => inner + Math.max(0, count), 0), 0);
  }

  return {
    changeNotices90d,
    changeCancels90d,
    changePostpones90d,
    welcomeAnnouncements90d,
    welcomeGroups90d,
    welcomeNewMembers7d,
    celebrationEndedChallenges,
    celebrationCompleters,
    celebrationCheckins,
  };
}
