/**
 * Batch unit 41 pure logic, no migration:
 * 1. Home new-member welcome card: members who joined in
 *    the last 14 days and keep a public profile, ranked by
 *    shared interests, same city, then recency, so existing
 *    members can greet them. This is not a welcome banner
 *    for the viewer (that was removed as unnecessary at
 *    first startup); the card only appears when real new
 *    members exist, never lists private/followers-only
 *    profiles, blocked members, or the viewer, and can be
 *    dismissed on this device.
 * 2. Explore empty-result recommendations: when a search
 *    or filter finds nothing, real upcoming meetups, open
 *    challenges, and active groups are suggested with the
 *    reason each one is close (same topic, same region,
 *    starting soon, popular). Sample/seed rows, past
 *    meetups, and ended challenges never appear, and the
 *    failed query is matched against titles/topics only —
 *    it is never stored or reported.
 * 3. My schedule conflict notice: meetups store a start
 *    time but no end time, so conflicts are judged on
 *    start times only and the panel says so. Two confirmed
 *    meetups starting within two hours are flagged (same
 *    start = overlap, otherwise tight); waitlisted meetups
 *    and challenge deadlines are not treated as confirmed
 *    clashes.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Member names, search
 * text, and meetup titles are never reported.
 */

const DAY_MS = 86_400_000;

// --- 1. New-member welcome card -----------------------------------

export const NEW_MEMBER_WINDOW_DAYS = 14;
export const NEW_MEMBER_DISMISS_KEY = 'moa-new-members-dismissed-at';
export const NEW_MEMBER_DISMISS_DAYS = 7;

export type NewMemberRow = {
  id: string;
  username: string;
  displayName: string;
  city: string;
  interests: string[];
  visibility: string;
  createdAt: string;
};

export type NewMemberPick = NewMemberRow & {
  /** Whole days since joining, 0 = today. */
  daysAgo: number;
  sharedInterests: string[];
  sameCity: boolean;
  score: number;
};

/**
 * Rank genuinely new public members for a greeting card.
 * Shared interests first, then same city, then newest;
 * members with no signal still appear (a greeting needs
 * no reason), just after signalled ones.
 */
export function rankNewMembers(input: {
  members: NewMemberRow[];
  myId: string | null;
  myInterests: string[];
  myCity: string;
  blockedIds?: ReadonlySet<string>;
  now?: Date;
  limit?: number;
}): NewMemberPick[] {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const sinceMs = nowMs - NEW_MEMBER_WINDOW_DAYS * DAY_MS;
  const interests = new Set(input.myInterests.filter(Boolean));
  const myCity = input.myCity.trim().toLowerCase();
  const seen = new Set<string>();
  const picks: NewMemberPick[] = [];
  for (const member of input.members) {
    if (!member.id || seen.has(member.id)) continue;
    seen.add(member.id);
    if (member.id === input.myId) continue;
    if (member.visibility !== 'public') continue;
    if (input.blockedIds?.has(member.id)) continue;
    const joinedMs = new Date(member.createdAt).getTime();
    if (Number.isNaN(joinedMs) || joinedMs < sinceMs || joinedMs > nowMs) {
      continue;
    }
    const sharedInterests = [...new Set(
      member.interests.filter((topic) => interests.has(topic)))];
    const sameCity = myCity !== ''
      && member.city.trim().toLowerCase() === myCity;
    const daysAgo = Math.floor((nowMs - joinedMs) / DAY_MS);
    const score = sharedInterests.length * 10
      + (sameCity ? 6 : 0)
      + Math.max(0, NEW_MEMBER_WINDOW_DAYS - daysAgo);
    picks.push({ ...member, daysAgo, sharedInterests, sameCity, score });
  }
  return picks
    .sort((a, b) => b.score - a.score
      || b.createdAt.localeCompare(a.createdAt))
    .slice(0, Math.max(0, input.limit ?? 3));
}

/** True while a device dismissal is still inside its window. */
export function newMemberCardDismissed(
  dismissedAt: string | null,
  now: Date = new Date(),
): boolean {
  if (!dismissedAt) return false;
  const at = new Date(dismissedAt).getTime();
  if (Number.isNaN(at)) return false;
  return now.getTime() - at < NEW_MEMBER_DISMISS_DAYS * DAY_MS;
}

// --- 2. Explore empty-result recommendations ----------------------

export type EmptyRecKind = 'meetup' | 'challenge' | 'group';

export type EmptyRecCandidate = {
  kind: EmptyRecKind;
  id: string;
  title: string;
  topic: string;
  /** Meetup location / group area text, when known. */
  region: string;
  /** ISO start (meetup/challenge) or next meetup (group). */
  startsAt: string | null;
  /** Going / participants / members, when readable. */
  popularity: number | null;
  sample?: boolean;
  seed?: boolean;
  /** Challenge already ended, group archived, meetup past. */
  closed?: boolean;
};

export type EmptyRecReason = 'topic' | 'region' | 'soon' | 'popular';

export type EmptyRecPick = EmptyRecCandidate & {
  score: number;
  reasons: EmptyRecReason[];
};

function normalize(value: string): string {
  return value.normalize('NFKC').toLowerCase().trim();
}

/**
 * Closest real alternatives for an empty explore result.
 * The selected topic/category topics and the query tokens
 * count as the topic signal; the region filter counts as
 * the region signal. Anything with no signal can still
 * appear as a soon/popular fallback, labelled as such.
 */
export function emptyResultRecommendations(input: {
  candidates: EmptyRecCandidate[];
  query: string;
  topics: string[];
  region: string;
  now?: Date;
  limit?: number;
}): EmptyRecPick[] {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const topicSet = new Set(input.topics.filter(Boolean));
  const queryTokens = normalize(input.query).split(/\s+/).filter(Boolean);
  const region = normalize(input.region);
  const seen = new Set<string>();
  const picks: EmptyRecPick[] = [];
  for (const candidate of input.candidates) {
    const key = `${candidate.kind}:${candidate.id}`;
    if (!candidate.id || seen.has(key)) continue;
    seen.add(key);
    if (candidate.sample || candidate.seed || candidate.closed) continue;
    const startsMs = candidate.startsAt
      ? new Date(candidate.startsAt).getTime() : NaN;
    if (candidate.kind === 'meetup'
      && (Number.isNaN(startsMs) || startsMs < nowMs)) continue;
    const reasons: EmptyRecReason[] = [];
    let score = 0;
    const title = normalize(candidate.title);
    const topicHit = topicSet.has(candidate.topic)
      || queryTokens.some((token) => token.length >= 2
        && (title.includes(token) || normalize(candidate.topic) === token));
    if (topicHit) {
      score += 30;
      reasons.push('topic');
    }
    if (region && normalize(candidate.region).includes(region)) {
      score += 20;
      reasons.push('region');
    }
    if (!Number.isNaN(startsMs) && startsMs >= nowMs
      && startsMs - nowMs <= 7 * DAY_MS) {
      score += 12;
      reasons.push('soon');
    }
    const popularity = Math.max(0, candidate.popularity ?? 0);
    if (popularity >= 5) reasons.push('popular');
    score += Math.min(10, Math.floor(Math.log1p(popularity) * 3));
    // A fallback with no reason at all is noise, not help.
    if (reasons.length === 0) continue;
    picks.push({ ...candidate, score, reasons });
  }
  return picks
    .sort((a, b) => b.score - a.score
      || (a.startsAt ?? '').localeCompare(b.startsAt ?? ''))
    .slice(0, Math.max(0, input.limit ?? 3));
}

// --- 3. My schedule conflicts -------------------------------------

export const CONFLICT_WINDOW_MINUTES = 120;

export type ScheduleConflictItem = {
  kind: 'meetup' | 'challenge';
  id: string;
  title: string;
  at: string;
  detail: string;
};

export type ScheduleConflict = {
  first: ScheduleConflictItem;
  second: ScheduleConflictItem;
  /** Minutes between the two start times. */
  gapMinutes: number;
  severity: 'overlap' | 'tight';
};

/**
 * Confirmed meetups whose start times sit within the
 * window. No end time is stored, so this is a start-time
 * warning, not proof the member cannot do both; the panel
 * wording keeps that honest. Waitlisted meetups (detail
 * 'waitlisted') and challenge deadlines never clash here.
 */
export function detectScheduleConflicts(
  items: ScheduleConflictItem[],
  windowMinutes: number = CONFLICT_WINDOW_MINUTES,
): ScheduleConflict[] {
  const meetups = items
    .filter((item) => item.kind === 'meetup' && item.detail !== 'waitlisted')
    .map((item) => ({ item, atMs: new Date(item.at).getTime() }))
    .filter((entry) => !Number.isNaN(entry.atMs))
    .sort((a, b) => a.atMs - b.atMs);
  const conflicts: ScheduleConflict[] = [];
  for (let i = 0; i < meetups.length; i += 1) {
    for (let j = i + 1; j < meetups.length; j += 1) {
      const gapMs = meetups[j].atMs - meetups[i].atMs;
      if (gapMs > windowMinutes * 60_000) break;
      if (meetups[j].item.id === meetups[i].item.id) continue;
      const gapMinutes = Math.round(gapMs / 60_000);
      conflicts.push({
        first: meetups[i].item,
        second: meetups[j].item,
        gapMinutes,
        severity: gapMinutes === 0 ? 'overlap' : 'tight',
      });
    }
  }
  return conflicts;
}

// --- Admin aggregates ---------------------------------------------

export type Batch41AdminMetrics = {
  /** Members who joined in the last 14 days. */
  newMembers14d: number | null;
  /** Of those, public profiles the welcome card can show. */
  newPublicMembers14d: number | null;
  /** Of those, members who already picked interests. */
  newMembersWithInterests14d: number | null;
  /** Upcoming real meetups empty-result picks can draw on. */
  emptyRecMeetupsUpcoming: number | null;
  /** Open challenges empty-result picks can draw on. */
  emptyRecChallengesOpen: number | null;
  /** Active groups empty-result picks can draw on. */
  emptyRecGroupsActive: number | null;
  /** Members with two confirmed meetups starting within 2h. */
  scheduleConflictMembers: number | null;
  /** Conflicting confirmed-meetup pairs (upcoming). */
  scheduleConflictPairs: number | null;
  /** Conflict pairs whose first meetup starts within 7 days. */
  scheduleConflicts7d: number | null;
};

export const BATCH41_ADMIN_UNAVAILABLE: Batch41AdminMetrics = {
  newMembers14d: null,
  newPublicMembers14d: null,
  newMembersWithInterests14d: null,
  emptyRecMeetupsUpcoming: null,
  emptyRecChallengesOpen: null,
  emptyRecGroupsActive: null,
  scheduleConflictMembers: null,
  scheduleConflictPairs: null,
  scheduleConflicts7d: null,
};

export type Batch41AdminInput = {
  /** Recent profiles (created_at inside the window or not). */
  profiles: {
    createdAt: string; visibility: string; interestCount: number;
  }[] | null;
  /** Recommendation supply counts, already seed-filtered. */
  supply: {
    meetupsUpcoming: number | null;
    challengesOpen: number | null;
    groupsActive: number | null;
  } | null;
  /** Confirmed RSVPs with their meetup start times. */
  goingRsvps: { userId: string; startsAt: string }[] | null;
  now?: Date;
};

export function summarizeBatch41AdminMetrics(
  input: Batch41AdminInput,
): Batch41AdminMetrics {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();

  let newMembers14d: number | null = null;
  let newPublicMembers14d: number | null = null;
  let newMembersWithInterests14d: number | null = null;
  if (input.profiles) {
    const recent = input.profiles.filter((profile) => {
      const at = new Date(profile.createdAt).getTime();
      return !Number.isNaN(at)
        && at >= nowMs - NEW_MEMBER_WINDOW_DAYS * DAY_MS && at <= nowMs;
    });
    newMembers14d = recent.length;
    newPublicMembers14d = recent.filter(
      (profile) => profile.visibility === 'public').length;
    newMembersWithInterests14d = recent.filter(
      (profile) => profile.interestCount > 0).length;
  }

  let scheduleConflictMembers: number | null = null;
  let scheduleConflictPairs: number | null = null;
  let scheduleConflicts7d: number | null = null;
  if (input.goingRsvps) {
    const byMember = new Map<string, number[]>();
    for (const rsvp of input.goingRsvps) {
      if (!rsvp.userId) continue;
      const at = new Date(rsvp.startsAt).getTime();
      if (Number.isNaN(at) || at < nowMs) continue;
      const list = byMember.get(rsvp.userId) ?? [];
      list.push(at);
      byMember.set(rsvp.userId, list);
    }
    const windowMs = CONFLICT_WINDOW_MINUTES * 60_000;
    let members = 0;
    let pairs = 0;
    let pairs7d = 0;
    for (const starts of byMember.values()) {
      starts.sort((a, b) => a - b);
      let memberPairs = 0;
      for (let i = 0; i < starts.length; i += 1) {
        for (let j = i + 1; j < starts.length; j += 1) {
          if (starts[j] - starts[i] > windowMs) break;
          memberPairs += 1;
          if (starts[i] - nowMs <= 7 * DAY_MS) pairs7d += 1;
        }
      }
      if (memberPairs > 0) members += 1;
      pairs += memberPairs;
    }
    scheduleConflictMembers = members;
    scheduleConflictPairs = pairs;
    scheduleConflicts7d = pairs7d;
  }

  return {
    newMembers14d,
    newPublicMembers14d,
    newMembersWithInterests14d,
    emptyRecMeetupsUpcoming: input.supply?.meetupsUpcoming ?? null,
    emptyRecChallengesOpen: input.supply?.challengesOpen ?? null,
    emptyRecGroupsActive: input.supply?.groupsActive ?? null,
    scheduleConflictMembers,
    scheduleConflictPairs,
    scheduleConflicts7d,
  };
}

