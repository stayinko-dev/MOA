/**
 * Batch unit 53 pure logic, six units in one PR, no migration:
 * 1. Home new-post card: posts newer than the last home visit
 *    recorded on this device (first visit only sets the
 *    baseline, so old posts never arrive as a pile of "new").
 *    Loaded feed rows only, mine/sample/scheduled excluded,
 *    window capped at 14 days and labeled when capped.
 * 2. Explore popular search topics boost: topics ranked from
 *    the explore home sets already loaded (upcoming meetups,
 *    groups, active challenges) beside the post-count popular
 *    order. No search log exists, so this never claims to be
 *    what members searched; it is what there is to find.
 * 3. Meetup prep checklist boost: auto facts from the meetup
 *    row (time left, location, seats, price) plus four manual
 *    device checks (route, supplies, calendar, weather).
 *    Manual checks live on this device only.
 * 4. Group announcement collection boost: pinned / unread /
 *    recent / author counts and marker kinds (rules, supplies,
 *    change, welcome) over the announcements already loaded.
 *    Read state stays the device record from batch 29.
 * 5. Participant cheer boost: per-participant cheers received
 *    and given from the loaded check-ins and cheer comments,
 *    who still has check-ins with no cheer, and coverage.
 *    Rejected check-ins do not count.
 * 6. Unread message cleanup: unread conversations by age
 *    bucket, direct vs group, pinned unread, the oldest and
 *    the biggest unread conversation. Opening a conversation
 *    is still what marks it read; nothing is auto-read.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Post/message/cheer bodies
 * and device records are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function within(value: string, since: number, now: Date): boolean {
  const time = timeOf(value);
  return Number.isFinite(time) && time >= since && time <= now.getTime();
}

// --- 1. Home new-post card -------------------------------------------

export const HOME_LAST_VISIT_KEY = 'moa-home-last-visit';
export const NEW_POST_WINDOW_DAYS = 14;

export type NewPostRow = {
  id: string;
  authorId: string;
  displayName: string;
  username: string;
  body: string;
  createdAt: string;
  topics: string[];
  photoCount: number;
  mine: boolean;
  sample?: boolean;
  scheduledAt?: string | null;
};

export type NewPostsSummary = {
  /** True when there was no device baseline yet. */
  firstVisit: boolean;
  /** True when the last visit is older than the window cap. */
  capped: boolean;
  newCount: number;
  authorCount: number;
  interestCount: number;
  photoCount: number;
  /** Newest first, at most 3. */
  latest: { id: string; authorName: string; snippet: string }[];
  quiet: boolean;
};

export function summarizeNewPosts(input: {
  posts: NewPostRow[];
  lastVisitAt: string | null;
  myInterests: string[];
  now?: Date;
}): NewPostsSummary {
  const now = input.now ?? new Date();
  const lastVisit = input.lastVisitAt ? timeOf(input.lastVisitAt) : NaN;
  if (!Number.isFinite(lastVisit)) {
    return {
      firstVisit: true, capped: false, newCount: 0, authorCount: 0,
      interestCount: 0, photoCount: 0, latest: [], quiet: true,
    };
  }
  const windowStart = now.getTime() - NEW_POST_WINDOW_DAYS * DAY_MS;
  const since = Math.max(lastVisit, windowStart);
  const interests = new Set(input.myInterests);
  const fresh = input.posts
    .filter((post) => !post.mine && !post.sample && !post.scheduledAt
      && within(post.createdAt, since, now)
      && timeOf(post.createdAt) > lastVisit)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    firstVisit: false,
    capped: lastVisit < windowStart,
    newCount: fresh.length,
    authorCount: new Set(fresh.map((post) => post.authorId)
      .filter(Boolean)).size,
    interestCount: fresh.filter(
      (post) => post.topics.some((topic) => interests.has(topic))).length,
    photoCount: fresh.filter((post) => post.photoCount > 0).length,
    latest: fresh.slice(0, 3).map((post) => ({
      id: post.id,
      authorName: post.displayName || post.username,
      snippet: post.body.trim().split('\n')[0].slice(0, 60),
    })),
    quiet: fresh.length === 0,
  };
}

// --- 2. Explore popular search topics boost --------------------------

export type SearchTopicRow = {
  topic: string;
  meetupsUpcoming: number;
  meetupsSoon7d: number;
  groups: number;
  challengesActive: number;
  /** Rank in the post-count popular order, null when unranked. */
  popularRank: number | null;
  score: number;
};

export function rankSearchTopics(input: {
  meetups: {
    topic: string; startsAt: string; sample?: boolean; seed?: boolean;
  }[];
  groups: { topic: string; sample?: boolean; seed?: boolean }[];
  challenges: { topic: string; phase: string; seed?: boolean }[];
  popularOrder: string[];
  limit?: number;
  now?: Date;
}): SearchTopicRow[] {
  const now = input.now ?? new Date();
  const soonEnd = now.getTime() + 7 * DAY_MS;
  const rows = new Map<string, SearchTopicRow>();
  const rowFor = (topic: string): SearchTopicRow => {
    let row = rows.get(topic);
    if (!row) {
      const rank = input.popularOrder.indexOf(topic);
      row = {
        topic, meetupsUpcoming: 0, meetupsSoon7d: 0, groups: 0,
        challengesActive: 0,
        popularRank: rank === -1 ? null : rank + 1, score: 0,
      };
      rows.set(topic, row);
    }
    return row;
  };
  for (const meetup of input.meetups) {
    const time = timeOf(meetup.startsAt);
    if (!meetup.topic || meetup.sample || meetup.seed
      || !Number.isFinite(time) || time < now.getTime()) continue;
    const row = rowFor(meetup.topic);
    row.meetupsUpcoming += 1;
    if (time <= soonEnd) row.meetupsSoon7d += 1;
  }
  for (const group of input.groups) {
    if (!group.topic || group.sample || group.seed) continue;
    rowFor(group.topic).groups += 1;
  }
  for (const challenge of input.challenges) {
    if (!challenge.topic || challenge.seed
      || challenge.phase !== 'active') continue;
    rowFor(challenge.topic).challengesActive += 1;
  }
  for (const row of rows.values()) {
    row.score = row.meetupsSoon7d * 3 + row.meetupsUpcoming
      + row.challengesActive * 2 + row.groups;
  }
  return [...rows.values()]
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score
      || (a.popularRank ?? 99) - (b.popularRank ?? 99)
      || a.topic.localeCompare(b.topic))
    .slice(0, input.limit ?? 5);
}

// --- 3. Meetup prep checklist boost ----------------------------------

export const PREP_CHECKS_KEY = 'moa-meetup-prep-checks';
export const PREP_CHECK_IDS = [
  'route', 'supplies', 'calendar', 'weather',
] as const;
export type PrepCheckId = (typeof PREP_CHECK_IDS)[number];

export type PrepChecks = Record<string, PrepCheckId[]>;

const PREP_MEETUP_CAP = 30;

export function parsePrepChecks(raw: string | null): PrepChecks {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const result: PrepChecks = {};
    for (const [meetupId, checks] of Object.entries(
      parsed as Record<string, unknown>)) {
      if (!Array.isArray(checks)) continue;
      const cleaned = [...new Set(checks.filter(
        (check): check is PrepCheckId =>
          (PREP_CHECK_IDS as readonly string[]).includes(check as string),
      ))];
      if (cleaned.length > 0) result[meetupId] = cleaned;
    }
    return result;
  } catch {
    return {};
  }
}

export function togglePrepCheck(
  current: PrepChecks, meetupId: string, check: PrepCheckId,
): PrepChecks {
  const existing = current[meetupId] ?? [];
  const nextChecks = existing.includes(check)
    ? existing.filter((item) => item !== check)
    : [...existing, check];
  const next: PrepChecks = { ...current };
  if (nextChecks.length === 0) delete next[meetupId];
  else next[meetupId] = nextChecks;
  const keys = Object.keys(next);
  while (keys.length > PREP_MEETUP_CAP) {
    const oldest = keys.find((key) => key !== meetupId);
    if (!oldest) break;
    delete next[oldest];
    keys.splice(keys.indexOf(oldest), 1);
  }
  return next;
}

export type MeetupPrep = {
  /** Whole hours until start, null when past or unknown. */
  hoursUntil: number | null;
  startsSoon24h: boolean;
  locationKnown: boolean;
  seatConfirmed: boolean;
  seatsLeft: number | null;
  goingCount: number;
  waitlistCount: number;
  free: boolean;
  doneChecks: PrepCheckId[];
  /** Manual checks done, 0-100. */
  percent: number;
  ready: boolean;
};

export function summarizeMeetupPrep(input: {
  startsAt: string;
  location: string | null;
  capacity: number | null;
  goingCount: number;
  waitlistCount: number;
  priceKrw: number;
  rsvpedByMe: boolean;
  mine: boolean;
  checked: PrepCheckId[];
  now?: Date;
}): MeetupPrep {
  const now = input.now ?? new Date();
  const start = timeOf(input.startsAt);
  const hoursUntil = Number.isFinite(start) && start >= now.getTime()
    ? Math.floor((start - now.getTime()) / 3_600_000)
    : null;
  const doneChecks = PREP_CHECK_IDS.filter(
    (check) => input.checked.includes(check));
  return {
    hoursUntil,
    startsSoon24h: hoursUntil !== null && hoursUntil < 24,
    locationKnown: Boolean(input.location?.trim()),
    seatConfirmed: input.rsvpedByMe || input.mine,
    seatsLeft: input.capacity !== null && input.capacity > 0
      ? Math.max(0, input.capacity - input.goingCount)
      : null,
    goingCount: Math.max(0, input.goingCount),
    waitlistCount: Math.max(0, input.waitlistCount),
    free: input.priceKrw <= 0,
    doneChecks,
    percent: Math.round((doneChecks.length / PREP_CHECK_IDS.length) * 100),
    ready: doneChecks.length === PREP_CHECK_IDS.length,
  };
}

// --- 4. Group announcement collection boost --------------------------

export type AnnouncementKind =
  | 'rules' | 'supplies' | 'change' | 'welcome' | 'other';

const ANNOUNCEMENT_MARKERS: [string, AnnouncementKind][] = [
  ['#MOARules', 'rules'],
  ['#MOASupplies', 'supplies'],
  ['#MOAMeetupChange', 'change'],
  ['#MOAWelcome', 'welcome'],
];

export function announcementKind(body: string): AnnouncementKind {
  for (const [marker, kind] of ANNOUNCEMENT_MARKERS) {
    if (body.includes(marker)) return kind;
  }
  return 'other';
}

export type AnnouncementCollection = {
  total: number;
  pinned: number;
  unread: number;
  recent30d: number;
  authors: number;
  photoCount: number;
  latestAt: string | null;
  oldestUnreadAt: string | null;
  byKind: Record<AnnouncementKind, number>;
  quiet: boolean;
};

export function summarizeAnnouncementCollection(input: {
  announcements: {
    id: string; userId: string; body: string; createdAt: string;
    pinnedAt: string | null; photoUrl: string | null;
  }[];
  unreadIds: string[];
  now?: Date;
}): AnnouncementCollection {
  const now = input.now ?? new Date();
  const since30d = now.getTime() - 30 * DAY_MS;
  const unread = new Set(input.unreadIds);
  const byKind: Record<AnnouncementKind, number> = {
    rules: 0, supplies: 0, change: 0, welcome: 0, other: 0,
  };
  for (const post of input.announcements) {
    byKind[announcementKind(post.body)] += 1;
  }
  const times = input.announcements
    .map((post) => post.createdAt)
    .filter((value) => Number.isFinite(timeOf(value)))
    .sort();
  const unreadTimes = input.announcements
    .filter((post) => unread.has(post.id))
    .map((post) => post.createdAt)
    .filter((value) => Number.isFinite(timeOf(value)))
    .sort();
  return {
    total: input.announcements.length,
    pinned: input.announcements.filter((post) => post.pinnedAt).length,
    unread: input.announcements.filter(
      (post) => unread.has(post.id)).length,
    recent30d: input.announcements.filter(
      (post) => within(post.createdAt, since30d, now)).length,
    authors: new Set(input.announcements.map((post) => post.userId)
      .filter(Boolean)).size,
    photoCount: input.announcements.filter((post) => post.photoUrl).length,
    latestAt: times[times.length - 1] ?? null,
    oldestUnreadAt: unreadTimes[0] ?? null,
    byKind,
    quiet: input.announcements.length === 0,
  };
}

// --- 5. Participant cheer boost --------------------------------------

export type ParticipantCheerRow = {
  userId: string;
  displayName: string;
  mine: boolean;
  checkins: number;
  cheersReceived: number;
  cheersGiven: number;
  uncheeredCheckins: number;
};

export type ParticipantCheers = {
  participants: number;
  totalCheers: number;
  /** Participants with check-ins who got at least one cheer. */
  coveredParticipants: number;
  coveragePercent: number;
  myCheersGiven: number;
  /** Check-ins with no cheer yet, newest first, at most 3 names. */
  needsCheer: ParticipantCheerRow[];
  /** Most cheers given, null when nobody cheered. */
  topGiver: { displayName: string; count: number } | null;
  quiet: boolean;
};

export function summarizeParticipantCheers(input: {
  checkins: {
    id: string; userId: string; displayName: string;
    mine: boolean; reviewStatus: string;
  }[];
  cheers: Record<string, {
    userId: string; displayName: string; mine: boolean;
  }[]>;
}): ParticipantCheers {
  const counting = input.checkins.filter(
    (checkin) => checkin.reviewStatus !== 'rejected');
  const rows = new Map<string, ParticipantCheerRow>();
  const rowFor = (userId: string, displayName: string, mine: boolean) => {
    let row = rows.get(userId);
    if (!row) {
      row = {
        userId, displayName, mine, checkins: 0,
        cheersReceived: 0, cheersGiven: 0, uncheeredCheckins: 0,
      };
      rows.set(userId, row);
    }
    if (mine) row.mine = true;
    if (!row.displayName && displayName) row.displayName = displayName;
    return row;
  };
  let totalCheers = 0;
  for (const checkin of counting) {
    if (!checkin.userId) continue;
    const row = rowFor(checkin.userId, checkin.displayName, checkin.mine);
    row.checkins += 1;
    const cheers = input.cheers[checkin.id] ?? [];
    row.cheersReceived += cheers.length;
    if (cheers.length === 0) row.uncheeredCheckins += 1;
    totalCheers += cheers.length;
    for (const cheer of cheers) {
      if (!cheer.userId) continue;
      rowFor(cheer.userId, cheer.displayName, cheer.mine)
        .cheersGiven += 1;
    }
  }
  const withCheckins = [...rows.values()]
    .filter((row) => row.checkins > 0);
  const covered = withCheckins.filter((row) => row.cheersReceived > 0);
  const givers = [...rows.values()]
    .filter((row) => row.cheersGiven > 0)
    .sort((a, b) => b.cheersGiven - a.cheersGiven
      || a.displayName.localeCompare(b.displayName));
  return {
    participants: withCheckins.length,
    totalCheers,
    coveredParticipants: covered.length,
    coveragePercent: withCheckins.length === 0
      ? 0
      : Math.round((covered.length / withCheckins.length) * 100),
    myCheersGiven: [...rows.values()].find((row) => row.mine)
      ?.cheersGiven ?? 0,
    needsCheer: withCheckins
      .filter((row) => !row.mine && row.uncheeredCheckins > 0)
      .sort((a, b) => a.cheersReceived - b.cheersReceived
        || b.uncheeredCheckins - a.uncheeredCheckins
        || a.displayName.localeCompare(b.displayName))
      .slice(0, 3),
    topGiver: givers.length === 0
      ? null
      : { displayName: givers[0].displayName, count: givers[0].cheersGiven },
    quiet: counting.length === 0,
  };
}

// --- 6. Unread message cleanup ---------------------------------------

export type UnreadCleanup = {
  unreadConversations: number;
  unreadMessages: number;
  directUnread: number;
  groupUnread: number;
  pinnedUnread: number;
  /** By last-message age: under a day / under a week / older. */
  freshCount: number;
  weekCount: number;
  olderCount: number;
  unknownAgeCount: number;
  oldest: { id: string; title: string; days: number } | null;
  biggest: { id: string; title: string; count: number } | null;
  quiet: boolean;
};

export function summarizeUnreadCleanup(input: {
  conversations: {
    id: string; kind: string; title: string;
    unreadCount: number; lastMessageAt: string | null;
  }[];
  pinnedIds: string[];
  now?: Date;
}): UnreadCleanup {
  const now = input.now ?? new Date();
  const pinned = new Set(input.pinnedIds);
  const unread = input.conversations.filter(
    (conversation) => conversation.unreadCount > 0);
  let freshCount = 0;
  let weekCount = 0;
  let olderCount = 0;
  let unknownAgeCount = 0;
  for (const conversation of unread) {
    const time = conversation.lastMessageAt
      ? timeOf(conversation.lastMessageAt)
      : NaN;
    if (!Number.isFinite(time)) unknownAgeCount += 1;
    else if (now.getTime() - time < DAY_MS) freshCount += 1;
    else if (now.getTime() - time < 7 * DAY_MS) weekCount += 1;
    else olderCount += 1;
  }
  const dated = unread
    .filter((conversation) => conversation.lastMessageAt
      && Number.isFinite(timeOf(conversation.lastMessageAt)))
    .sort((a, b) => (a.lastMessageAt ?? '')
      .localeCompare(b.lastMessageAt ?? ''));
  const biggest = [...unread].sort(
    (a, b) => b.unreadCount - a.unreadCount)[0];
  return {
    unreadConversations: unread.length,
    unreadMessages: unread.reduce(
      (sum, conversation) => sum + conversation.unreadCount, 0),
    directUnread: unread.filter(
      (conversation) => conversation.kind === 'direct').length,
    groupUnread: unread.filter(
      (conversation) => conversation.kind === 'community').length,
    pinnedUnread: unread.filter(
      (conversation) => pinned.has(conversation.id)).length,
    freshCount,
    weekCount,
    olderCount,
    unknownAgeCount,
    oldest: dated.length === 0
      ? null
      : {
        id: dated[0].id,
        title: dated[0].title,
        days: Math.max(0, Math.floor(
          (now.getTime() - timeOf(dated[0].lastMessageAt ?? ''))
          / DAY_MS)),
      },
    biggest: biggest
      ? { id: biggest.id, title: biggest.title, count: biggest.unreadCount }
      : null,
    quiet: unread.length === 0,
  };
}

/** Oldest-unread-first order for the cleanup toggle. */
export function sortUnreadOldestFirst<T extends {
  unreadCount: number; lastMessageAt: string | null;
}>(conversations: T[]): T[] {
  return [...conversations].sort((a, b) => {
    const aTime = a.lastMessageAt ? timeOf(a.lastMessageAt) : NaN;
    const bTime = b.lastMessageAt ? timeOf(b.lastMessageAt) : NaN;
    if (Number.isFinite(aTime) && Number.isFinite(bTime)) {
      return aTime - bTime;
    }
    if (Number.isFinite(aTime)) return -1;
    if (Number.isFinite(bTime)) return 1;
    return b.unreadCount - a.unreadCount;
  });
}

// --- Admin aggregates ------------------------------------------------

export type Batch53AdminMetrics = {
  newPosts24h: number | null;
  newPostAuthors24h: number | null;
  newPhotoPosts24h: number | null;
  searchMeetupsSoon7d: number | null;
  searchGroupsReal: number | null;
  searchChallengesActive: number | null;
  prepMeetupsSoon7d: number | null;
  prepGoingMembersSoon7d: number | null;
  prepMeetupsWithLocationSoon7d: number | null;
  announcementPosts30d: number | null;
  announcementGroups30d: number | null;
  announcementPinned: number | null;
  participantCheerComments7d: number | null;
  participantCheerMembers7d: number | null;
  participantCheerCheckins7d: number | null;
  cleanupMessages7d: number | null;
  cleanupMessageSenders7d: number | null;
  cleanupMessageConversations7d: number | null;
};

export const BATCH53_ADMIN_UNAVAILABLE: Batch53AdminMetrics = {
  newPosts24h: null,
  newPostAuthors24h: null,
  newPhotoPosts24h: null,
  searchMeetupsSoon7d: null,
  searchGroupsReal: null,
  searchChallengesActive: null,
  prepMeetupsSoon7d: null,
  prepGoingMembersSoon7d: null,
  prepMeetupsWithLocationSoon7d: null,
  announcementPosts30d: null,
  announcementGroups30d: null,
  announcementPinned: null,
  participantCheerComments7d: null,
  participantCheerMembers7d: null,
  participantCheerCheckins7d: null,
  cleanupMessages7d: null,
  cleanupMessageSenders7d: null,
  cleanupMessageConversations7d: null,
};

export function summarizeBatch53AdminMetrics(input: {
  posts: {
    authorId: string; createdAt: string;
    /** Photo count, null when the media join was unavailable. */
    photoCount: number | null;
  }[] | null;
  events: {
    id: string; startsAt: string; location: string | null;
    seed?: boolean;
  }[] | null;
  groups: { seed?: boolean }[] | null;
  challenges: {
    startsOn: string; endsOn: string; seed?: boolean;
  }[] | null;
  rsvps: { eventId: string; userId: string; status: string }[] | null;
  announcements: {
    communityId: string; createdAt: string;
    /** Null when the pinned column was unavailable. */
    pinnedAt: string | null | undefined;
  }[] | null;
  cheers: {
    userId: string; checkinId: string; createdAt: string;
  }[] | null;
  messages: {
    senderId: string | null; conversationId: string | null;
    createdAt: string;
  }[] | null;
  now?: Date;
}): Batch53AdminMetrics {
  const now = input.now ?? new Date();
  const since24h = now.getTime() - DAY_MS;
  const since7d = now.getTime() - 7 * DAY_MS;
  const since30d = now.getTime() - 30 * DAY_MS;

  let newPosts24h: number | null = null;
  let newPostAuthors24h: number | null = null;
  let newPhotoPosts24h: number | null = null;
  if (input.posts) {
    const recent = input.posts.filter(
      (post) => within(post.createdAt, since24h, now));
    newPosts24h = recent.length;
    newPostAuthors24h = new Set(
      recent.map((post) => post.authorId).filter(Boolean)).size;
    newPhotoPosts24h = recent.some((post) => post.photoCount === null)
      ? null
      : recent.filter((post) => (post.photoCount ?? 0) > 0).length;
  }

  let searchMeetupsSoon7d: number | null = null;
  let prepMeetupsSoon7d: number | null = null;
  let prepGoingMembersSoon7d: number | null = null;
  let prepMeetupsWithLocationSoon7d: number | null = null;
  if (input.events) {
    const soon = input.events.filter((event) => {
      const time = timeOf(event.startsAt);
      return !event.seed && Number.isFinite(time)
        && time >= now.getTime() && time <= now.getTime() + 7 * DAY_MS;
    });
    searchMeetupsSoon7d = soon.length;
    prepMeetupsSoon7d = soon.length;
    prepMeetupsWithLocationSoon7d = soon.filter(
      (event) => event.location?.trim()).length;
    if (input.rsvps) {
      const soonIds = new Set(soon.map((event) => event.id));
      prepGoingMembersSoon7d = new Set(input.rsvps
        .filter((rsvp) => rsvp.status === 'going'
          && soonIds.has(rsvp.eventId))
        .map((rsvp) => rsvp.userId).filter(Boolean)).size;
    }
  }

  let searchGroupsReal: number | null = null;
  if (input.groups) {
    searchGroupsReal = input.groups.filter((group) => !group.seed).length;
  }

  let searchChallengesActive: number | null = null;
  if (input.challenges) {
    const pad = (value: number) => String(value).padStart(2, '0');
    const todayKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    searchChallengesActive = input.challenges.filter(
      (challenge) => !challenge.seed
        && challenge.startsOn <= todayKey
        && challenge.endsOn >= todayKey).length;
  }

  let announcementPosts30d: number | null = null;
  let announcementGroups30d: number | null = null;
  let announcementPinned: number | null = null;
  if (input.announcements) {
    const recent = input.announcements.filter(
      (post) => within(post.createdAt, since30d, now));
    announcementPosts30d = recent.length;
    announcementGroups30d = new Set(
      recent.map((post) => post.communityId).filter(Boolean)).size;
    announcementPinned = input.announcements.some(
      (post) => post.pinnedAt === undefined)
      ? null
      : input.announcements.filter((post) => post.pinnedAt).length;
  }

  let participantCheerComments7d: number | null = null;
  let participantCheerMembers7d: number | null = null;
  let participantCheerCheckins7d: number | null = null;
  if (input.cheers) {
    const recent = input.cheers.filter(
      (cheer) => within(cheer.createdAt, since7d, now));
    participantCheerComments7d = recent.length;
    participantCheerMembers7d = new Set(
      recent.map((cheer) => cheer.userId).filter(Boolean)).size;
    participantCheerCheckins7d = new Set(
      recent.map((cheer) => cheer.checkinId).filter(Boolean)).size;
  }

  let cleanupMessages7d: number | null = null;
  let cleanupMessageSenders7d: number | null = null;
  let cleanupMessageConversations7d: number | null = null;
  if (input.messages) {
    const recent = input.messages.filter(
      (message) => within(message.createdAt, since7d, now));
    cleanupMessages7d = recent.length;
    cleanupMessageSenders7d = recent.some((message) => message.senderId === null)
      ? null
      : new Set(recent.map((message) => message.senderId)
        .filter(Boolean)).size;
    cleanupMessageConversations7d = recent.some(
      (message) => message.conversationId === null)
      ? null
      : new Set(recent.map((message) => message.conversationId)
        .filter(Boolean)).size;
  }

  return {
    newPosts24h,
    newPostAuthors24h,
    newPhotoPosts24h,
    searchMeetupsSoon7d,
    searchGroupsReal,
    searchChallengesActive,
    prepMeetupsSoon7d,
    prepGoingMembersSoon7d,
    prepMeetupsWithLocationSoon7d,
    announcementPosts30d,
    announcementGroups30d,
    announcementPinned,
    participantCheerComments7d,
    participantCheerMembers7d,
    participantCheerCheckins7d,
    cleanupMessages7d,
    cleanupMessageSenders7d,
    cleanupMessageConversations7d,
  };
}
