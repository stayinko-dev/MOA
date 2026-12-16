/**
 * Batch unit 42 pure logic, no migration:
 * 1. Meetup attendee common interests, strengthened: the
 *    batch-14 summary says which topics several attendees
 *    share; this adds the pairs who actually share them,
 *    ranked as conversation starters, from the interests
 *    already on public profiles. Nothing new is stored
 *    and no pair is invented — a pair needs a real shared
 *    topic, and duplicate attendee rows count once.
 * 2. Group operator handover guide: there is no host-role
 *    transfer in the app (only the host can appoint
 *    moderators), so the guide is an honest readiness
 *    checklist over rows the group detail already loaded
 *    — successor moderators, pending join requests,
 *    upcoming meetups, pinned/rules announcements — plus
 *    a copyable handover note built from those real
 *    counts. It never claims the role moved.
 * 3. Challenge retry / duplicate guide: an ended
 *    challenge shows my real result, the next edition
 *    when one already exists (same creator, title and
 *    topic starting after this one ends), and — for the
 *    creator only — the duplicate dates the existing
 *    duplicate action would use. Participants who are
 *    not the creator are told to ask the creator or start
 *    their own; seed challenges get no retry plan.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles, and
 * interest lists are never reported.
 */

const DAY_MS = 86_400_000;

// --- 1. Attendee interest pairs -----------------------------------

export type AttendeePairRow = {
  userId: string;
  displayName: string;
  username: string;
  interests: string[];
};

export type AttendeeInterestPair = {
  first: AttendeePairRow;
  second: AttendeePairRow;
  /** Topics both chose, in the first attendee's order. */
  sharedTopics: string[];
};

export type AttendeePairSummary = {
  pairs: AttendeeInterestPair[];
  /** Distinct attendees who share a topic with someone. */
  matchedAttendees: number;
  /** All attendee pairs sharing at least one topic. */
  totalPairs: number;
};

/**
 * Conversation-starter pairs: attendees sharing at least
 * one profile interest, most shared topics first. Ties
 * break on names so the list is stable between renders.
 */
export function buildAttendeeInterestPairs(
  attendees: AttendeePairRow[],
  limit = 3,
): AttendeePairSummary {
  const byUser = new Map<string, AttendeePairRow>();
  for (const attendee of attendees) {
    if (!attendee.userId || byUser.has(attendee.userId)) continue;
    byUser.set(attendee.userId, {
      ...attendee,
      interests: [...new Set((attendee.interests ?? []).filter(Boolean))],
    });
  }
  const people = [...byUser.values()]
    .filter((person) => person.interests.length > 0);
  const pairs: AttendeeInterestPair[] = [];
  const matched = new Set<string>();
  for (let i = 0; i < people.length; i += 1) {
    for (let j = i + 1; j < people.length; j += 1) {
      const theirs = new Set(people[j].interests);
      const sharedTopics = people[i].interests
        .filter((topic) => theirs.has(topic));
      if (sharedTopics.length === 0) continue;
      pairs.push({ first: people[i], second: people[j], sharedTopics });
      matched.add(people[i].userId);
      matched.add(people[j].userId);
    }
  }
  pairs.sort((a, b) => b.sharedTopics.length - a.sharedTopics.length
    || a.first.displayName.localeCompare(b.first.displayName)
    || a.second.displayName.localeCompare(b.second.displayName));
  return {
    pairs: pairs.slice(0, Math.max(0, limit)),
    matchedAttendees: matched.size,
    totalPairs: pairs.length,
  };
}

// --- 2. Group operator handover guide -----------------------------

export type HandoverMemberRow = {
  userId: string;
  displayName: string;
  role: string;
  status: string;
  mine?: boolean;
};

export type HandoverPostRow = {
  kind: string;
  body: string;
  pinnedAt: string | null;
  createdAt: string;
};

export type HandoverMeetupRow = {
  title: string;
  startsAt: string;
  past: boolean;
};

export type HandoverCheckKey =
  | 'successor' | 'pending' | 'upcoming' | 'pinned' | 'rules';

export type HandoverCheck = {
  key: HandoverCheckKey;
  done: boolean;
  count: number;
};

export type HandoverReadiness = {
  checks: HandoverCheck[];
  doneCount: number;
  totalCount: number;
  activeMembers: number;
  /** Active moderators other than me: the successor pool. */
  successorNames: string[];
  pendingRequests: number;
  upcomingMeetups: number;
  nextMeetupTitle: string | null;
  nextMeetupStartsAt: string | null;
  pinnedAnnouncements: number;
  hasRulesAnnouncement: boolean;
};

/** Marker the batch-31 rules panel writes into announcements. */
export const HANDOVER_RULES_MARKER = '#MOARules';

/**
 * Readiness from rows already loaded. Unknown data stays
 * unknown: callers pass null while loading and the panel
 * waits instead of showing a checklist built on nothing.
 */
export function summarizeHandoverReadiness(input: {
  members: HandoverMemberRow[];
  posts: HandoverPostRow[];
  meetups: HandoverMeetupRow[];
}): HandoverReadiness {
  const active = input.members.filter((member) => member.status === 'active');
  const successors = active.filter(
    (member) => member.role === 'moderator' && !member.mine);
  const pendingRequests = input.members
    .filter((member) => member.status === 'pending').length;
  const upcoming = input.meetups
    .filter((meetup) => !meetup.past)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const announcements = input.posts
    .filter((post) => post.kind === 'announcement');
  const pinnedAnnouncements = announcements
    .filter((post) => post.pinnedAt).length;
  const hasRulesAnnouncement = announcements
    .some((post) => post.body.includes(HANDOVER_RULES_MARKER));
  const checks: HandoverCheck[] = [
    { key: 'successor', done: successors.length > 0, count: successors.length },
    { key: 'pending', done: pendingRequests === 0, count: pendingRequests },
    { key: 'upcoming', done: upcoming.length > 0, count: upcoming.length },
    { key: 'pinned', done: pinnedAnnouncements > 0, count: pinnedAnnouncements },
    { key: 'rules', done: hasRulesAnnouncement, count: hasRulesAnnouncement ? 1 : 0 },
  ];
  return {
    checks,
    doneCount: checks.filter((check) => check.done).length,
    totalCount: checks.length,
    activeMembers: active.length,
    successorNames: successors.map((member) => member.displayName),
    pendingRequests,
    upcomingMeetups: upcoming.length,
    nextMeetupTitle: upcoming[0]?.title ?? null,
    nextMeetupStartsAt: upcoming[0]?.startsAt ?? null,
    pinnedAnnouncements,
    hasRulesAnnouncement,
  };
}

export type HandoverNoteLabels = {
  title: string;
  members: string;
  successors: string;
  noSuccessor: string;
  pending: string;
  upcoming: string;
  nextMeetup: string;
  pinned: string;
  rules: string;
  rulesMissing: string;
  hostNote: string;
};

/** Copyable handover note from real counts only. */
export function buildHandoverNote(input: {
  groupName: string;
  readiness: HandoverReadiness;
  labels: HandoverNoteLabels;
  nextMeetupWhenText?: string | null;
}): string {
  const { readiness, labels } = input;
  const fill = (template: string, count: number) => template
    .replace('{count}', String(count));
  const lines = [
    labels.title.replace('{group}', input.groupName),
    fill(labels.members, readiness.activeMembers),
    readiness.successorNames.length > 0
      ? labels.successors.replace(
        '{names}', readiness.successorNames.join(', '))
      : labels.noSuccessor,
    fill(labels.pending, readiness.pendingRequests),
    fill(labels.upcoming, readiness.upcomingMeetups),
  ];
  if (readiness.nextMeetupTitle) {
    lines.push(labels.nextMeetup
      .replace('{title}', readiness.nextMeetupTitle)
      .replace('{when}', input.nextMeetupWhenText ?? ''));
  }
  lines.push(fill(labels.pinned, readiness.pinnedAnnouncements));
  lines.push(readiness.hasRulesAnnouncement
    ? labels.rules : labels.rulesMissing);
  lines.push(labels.hostNote);
  return lines.join('\n');
}

// --- 3. Challenge retry / duplicate guide -------------------------

export type RetryChallengeRow = {
  id: string;
  createdBy: string;
  title: string;
  topic: string;
  startsOn: string;
  endsOn: string;
  totalDays: number;
  phase: string;
  joined: boolean;
  mine: boolean;
  myCheckinCount: number;
  completedByMe: boolean;
  seed?: boolean;
};

export type ChallengeRetryState =
  | 'not-ended' | 'seed' | 'completed' | 'missed' | 'not-joined';

export type ChallengeRetryPlan = {
  state: ChallengeRetryState;
  /** Same creator/title/topic starting after this one ends. */
  nextEdition: RetryChallengeRow | null;
  /** Creator-only duplicate action is available. */
  canDuplicate: boolean;
  /** Dates the duplicate action would create, when allowed. */
  duplicateDates: { startsOn: string; endsOn: string } | null;
  /** My counting check-ins, when I joined. */
  myCheckinCount: number;
  totalDays: number;
  /** Check-ins short of a full run; 0 when completed. */
  shortBy: number;
};

function addDays(dateString: string, days: number): string {
  const [y, m, d] = dateString.split('-').map(Number);
  const date = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function normalizeTitle(value: string): string {
  return value.normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ');
}

/**
 * Retry plan for one challenge. The duplicate dates mirror
 * challengeTools.duplicateChallengeDates (same length,
 * starting the day after the original ends or tomorrow,
 * whichever is later) so the guide never promises dates
 * the real action would not create.
 */
export function challengeRetryPlan(input: {
  challenge: RetryChallengeRow;
  challenges: RetryChallengeRow[];
  today: string;
}): ChallengeRetryPlan {
  const { challenge, today } = input;
  const totalDays = Math.max(1, challenge.totalDays);
  const base: ChallengeRetryPlan = {
    state: 'not-ended',
    nextEdition: null,
    canDuplicate: false,
    duplicateDates: null,
    myCheckinCount: challenge.myCheckinCount,
    totalDays,
    shortBy: Math.max(0, totalDays - challenge.myCheckinCount),
  };
  if (challenge.seed) return { ...base, state: 'seed' };
  if (challenge.phase !== 'ended') return base;
  const nextEdition = input.challenges
    .filter((row) => row.id !== challenge.id && !row.seed
      && row.createdBy === challenge.createdBy
      && row.topic === challenge.topic
      && normalizeTitle(row.title) === normalizeTitle(challenge.title)
      && row.startsOn > challenge.endsOn)
    .sort((a, b) => a.startsOn.localeCompare(b.startsOn))[0] ?? null;
  const canDuplicate = challenge.mine && !nextEdition;
  let duplicateDates: ChallengeRetryPlan['duplicateDates'] = null;
  if (canDuplicate) {
    const dayAfterEnd = addDays(challenge.endsOn, 1);
    const start = dayAfterEnd > today ? dayAfterEnd : addDays(today, 1);
    duplicateDates = {
      startsOn: start,
      endsOn: addDays(start, totalDays - 1),
    };
  }
  return {
    ...base,
    state: !challenge.joined
      ? 'not-joined'
      : challenge.completedByMe ? 'completed' : 'missed',
    nextEdition,
    canDuplicate,
    duplicateDates,
    shortBy: challenge.completedByMe ? 0 : base.shortBy,
  };
}

// --- Admin aggregates ---------------------------------------------

export type Batch42AdminMetrics = {
  /** Upcoming meetups with at least one shared-interest pair. */
  pairMeetupsUpcoming: number | null;
  /** Shared-interest attendee pairs across upcoming meetups. */
  pairSharedPairsUpcoming: number | null;
  /** Distinct attendees in a shared pair (upcoming). */
  pairAttendeesUpcoming: number | null;
  /** Active groups with at least one moderator (successor). */
  handoverGroupsWithSuccessor: number | null;
  /** Active groups whose only manager is the host. */
  handoverGroupsHostOnly: number | null;
  /** Active groups with no manager row readable. */
  handoverGroupsNoManager: number | null;
  /** Real challenges that ended in the last 90 days. */
  retryEnded90d: number | null;
  /** Of those, ones with a next edition already created. */
  retryWithNextEdition90d: number | null;
  /** Distinct creators of those ended challenges. */
  retryCreators90d: number | null;
};

export const BATCH42_ADMIN_UNAVAILABLE: Batch42AdminMetrics = {
  pairMeetupsUpcoming: null,
  pairSharedPairsUpcoming: null,
  pairAttendeesUpcoming: null,
  handoverGroupsWithSuccessor: null,
  handoverGroupsHostOnly: null,
  handoverGroupsNoManager: null,
  retryEnded90d: null,
  retryWithNextEdition90d: null,
  retryCreators90d: null,
};

export type Batch42AdminInput = {
  /** Going RSVPs for upcoming real meetups, with interests. */
  goingAttendees: {
    eventId: string; userId: string; interests: string[];
  }[] | null;
  /** Active groups with their manager roles. */
  groups: {
    id: string; roles: string[];
  }[] | null;
  /** Real challenges (seed already filtered by the caller). */
  challenges: {
    id: string; createdBy: string; title: string; topic: string;
    startsOn: string; endsOn: string;
  }[] | null;
  now?: Date;
};

export function summarizeBatch42AdminMetrics(
  input: Batch42AdminInput,
): Batch42AdminMetrics {
  const now = input.now ?? new Date();
  const today = now.toISOString().slice(0, 10);

  let pairMeetupsUpcoming: number | null = null;
  let pairSharedPairsUpcoming: number | null = null;
  let pairAttendeesUpcoming: number | null = null;
  if (input.goingAttendees) {
    const byEvent = new Map<string, AttendeePairRow[]>();
    for (const row of input.goingAttendees) {
      if (!row.eventId || !row.userId) continue;
      const list = byEvent.get(row.eventId) ?? [];
      list.push({
        userId: row.userId, displayName: '', username: '',
        interests: row.interests,
      });
      byEvent.set(row.eventId, list);
    }
    let meetups = 0;
    let pairs = 0;
    const matched = new Set<string>();
    for (const [eventId, attendees] of byEvent) {
      const summary = buildAttendeeInterestPairs(
        attendees, Number.MAX_SAFE_INTEGER);
      if (summary.totalPairs === 0) continue;
      meetups += 1;
      pairs += summary.totalPairs;
      for (const pair of summary.pairs) {
        matched.add(`${eventId}:${pair.first.userId}`);
        matched.add(`${eventId}:${pair.second.userId}`);
      }
    }
    pairMeetupsUpcoming = meetups;
    pairSharedPairsUpcoming = pairs;
    pairAttendeesUpcoming = matched.size;
  }

  let handoverGroupsWithSuccessor: number | null = null;
  let handoverGroupsHostOnly: number | null = null;
  let handoverGroupsNoManager: number | null = null;
  if (input.groups) {
    handoverGroupsWithSuccessor = input.groups
      .filter((group) => group.roles.includes('moderator')).length;
    handoverGroupsHostOnly = input.groups
      .filter((group) => group.roles.includes('host')
        && !group.roles.includes('moderator')).length;
    handoverGroupsNoManager = input.groups
      .filter((group) => !group.roles.includes('host')
        && !group.roles.includes('moderator')).length;
  }

  let retryEnded90d: number | null = null;
  let retryWithNextEdition90d: number | null = null;
  let retryCreators90d: number | null = null;
  if (input.challenges) {
    const since = new Date(now.getTime() - 90 * DAY_MS)
      .toISOString().slice(0, 10);
    const ended = input.challenges.filter(
      (row) => row.endsOn < today && row.endsOn >= since);
    retryEnded90d = ended.length;
    retryCreators90d = new Set(
      ended.map((row) => row.createdBy).filter(Boolean)).size;
    retryWithNextEdition90d = ended.filter((row) => input.challenges!
      .some((other) => other.id !== row.id
        && other.createdBy === row.createdBy
        && other.topic === row.topic
        && normalizeTitle(other.title) === normalizeTitle(row.title)
        && other.startsOn > row.endsOn)).length;
  }

  return {
    pairMeetupsUpcoming,
    pairSharedPairsUpcoming,
    pairAttendeesUpcoming,
    handoverGroupsWithSuccessor,
    handoverGroupsHostOnly,
    handoverGroupsNoManager,
    retryEnded90d,
    retryWithNextEdition90d,
    retryCreators90d,
  };
}
