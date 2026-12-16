/**
 * Batch unit 56 pure logic, six units in one PR, no migration:
 * 1. Home recommended groups: groups I have not joined yet,
 *    ranked only by declared interests, upcoming meetups,
 *    open joining and newness from rows already loaded.
 *    Samples, seeds, archived and joined groups never count.
 * 2. Explore closing-soon meetups: real meetups starting
 *    within seven days that are nearly full, waitlisted or
 *    starting within two days. No fake urgency: every row
 *    carries the real seat/time fact behind it.
 * 3. Meetup attendee common regions: the cities attendees
 *    declared on their profiles (readable rows only), the
 *    biggest shared region and who shares my region.
 *    Unknown cities stay unknown, never guessed.
 * 4. Group new-meetup alert card: upcoming group meetups
 *    this device has not seen yet. The first visit only
 *    sets the baseline, so old meetups never pile up as
 *    "new". Device-only; no server notification is sent.
 * 5. Challenge participant ranking boost: competition
 *    ranks with ties, the gap to the next rank, completed
 *    and not-started counts over the loaded progress rows.
 * 6. My comment activity summary: my loaded comments by
 *    week, replies versus top-level, posts touched, active
 *    days and streak. The loaded window is stated honestly.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, cities, bodies
 * and device seen-state are never reported.
 */

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function within(value: string, since: number, now: Date): boolean {
  const time = timeOf(value);
  return Number.isFinite(time) && time >= since && time <= now.getTime();
}

function dayNumber(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const time = Date.UTC(
    Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isFinite(time) ? Math.floor(time / DAY_MS) : null;
}

function todayKeyOf(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// --- 1. Home recommended groups --------------------------------------

export type GroupRecommendReason =
  'interest' | 'upcoming' | 'open' | 'new' | 'active';

export type RecommendedGroupRow = {
  id: string;
  name: string;
  topic: string;
  memberCount: number | null;
  upcomingCount: number;
  nextStartsAt: string | null;
  joinPolicy: string;
  reasons: GroupRecommendReason[];
  score: number;
};

export type RecommendedGroups = {
  candidates: number;
  interestMatches: number;
  withUpcoming: number;
  openJoin: number;
  newGroups30d: number;
  topics: number;
  /** Best score first, at most 4. */
  rows: RecommendedGroupRow[];
  quiet: boolean;
};

export function summarizeRecommendedGroups(input: {
  groups: {
    id: string; name: string; topic: string;
    memberCount: number | null; upcomingCount: number;
    nextStartsAt: string | null; joinPolicy: string;
    member: boolean; mine: boolean;
    sample?: boolean; seed?: boolean;
    status?: string; createdAt?: string;
  }[];
  interests: string[];
  now?: Date;
}): RecommendedGroups {
  const now = input.now ?? new Date();
  const since30d = now.getTime() - 30 * DAY_MS;
  const interests = new Set(input.interests.filter(Boolean));
  const candidates = input.groups.filter((group) => !group.sample
    && !group.seed && !group.member && !group.mine
    && group.status !== 'archived');
  const rows: RecommendedGroupRow[] = candidates.map((group) => {
    const reasons: GroupRecommendReason[] = [];
    let score = 0;
    if (interests.has(group.topic)) { reasons.push('interest'); score += 40; }
    if (group.upcomingCount > 0) {
      reasons.push('upcoming');
      score += Math.min(24, group.upcomingCount * 8);
    }
    if (group.joinPolicy === 'open') { reasons.push('open'); score += 10; }
    if (group.createdAt && within(group.createdAt, since30d, now)) {
      reasons.push('new'); score += 12;
    }
    if ((group.memberCount ?? 0) >= 10) {
      reasons.push('active'); score += 8;
    }
    return {
      id: group.id,
      name: group.name,
      topic: group.topic,
      memberCount: group.memberCount,
      upcomingCount: Math.max(0, group.upcomingCount),
      nextStartsAt: group.nextStartsAt,
      joinPolicy: group.joinPolicy,
      reasons,
      score,
    };
  }).filter((row) => row.reasons.length > 0);
  rows.sort((a, b) => b.score - a.score
    || b.upcomingCount - a.upcomingCount
    || (b.memberCount ?? -1) - (a.memberCount ?? -1)
    || a.name.localeCompare(b.name));
  return {
    candidates: candidates.length,
    interestMatches: rows.filter(
      (row) => row.reasons.includes('interest')).length,
    withUpcoming: rows.filter((row) => row.upcomingCount > 0).length,
    openJoin: rows.filter((row) => row.joinPolicy === 'open').length,
    newGroups30d: rows.filter(
      (row) => row.reasons.includes('new')).length,
    topics: new Set(rows.map((row) => row.topic).filter(Boolean)).size,
    rows: rows.slice(0, 4),
    quiet: rows.length === 0,
  };
}

// --- 2. Explore closing-soon meetups ---------------------------------

export type ClosingReason = 'seats' | 'waitlist' | 'startsSoon';

export type ClosingSoonRow = {
  id: string;
  title: string;
  topic: string;
  communityName: string;
  startsAt: string;
  hoursLeft: number;
  capacity: number | null;
  goingCount: number;
  waitlistCount: number;
  /** Null when capacity is unknown or unlimited. */
  seatsLeft: number | null;
  fillPercent: number | null;
  free: boolean;
  rsvpedByMe: boolean;
  reasons: ClosingReason[];
};

export type ClosingSoonMeetups = {
  closing: number;
  nearFull: number;
  waitlisted: number;
  starting48h: number;
  free: number;
  seatsLeftTotal: number;
  /** Most urgent first, at most 4. */
  rows: ClosingSoonRow[];
  quiet: boolean;
};

export function summarizeClosingSoonMeetups(input: {
  meetups: {
    id: string; title: string; topic: string;
    communityName: string; startsAt: string;
    capacity: number | null; goingCount: number;
    waitlistCount: number; priceKrw: number;
    rsvpedByMe: boolean; mine: boolean; past: boolean;
    sample?: boolean; seed?: boolean;
  }[];
  now?: Date;
}): ClosingSoonMeetups {
  const now = input.now ?? new Date();
  const horizon = now.getTime() + 7 * DAY_MS;
  const rows: ClosingSoonRow[] = [];
  for (const meetup of input.meetups) {
    if (meetup.sample || meetup.seed || meetup.past) continue;
    const starts = timeOf(meetup.startsAt);
    if (!Number.isFinite(starts) || starts < now.getTime()
      || starts > horizon) continue;
    const hoursLeft = Math.max(
      0, Math.round((starts - now.getTime()) / HOUR_MS));
    const seatsLeft = meetup.capacity === null
      ? null
      : Math.max(0, meetup.capacity - meetup.goingCount);
    const fillPercent = meetup.capacity === null || meetup.capacity <= 0
      ? null
      : Math.min(100, Math.round(
        (meetup.goingCount / meetup.capacity) * 100));
    const reasons: ClosingReason[] = [];
    if (seatsLeft !== null && seatsLeft <= 2) reasons.push('seats');
    else if (fillPercent !== null && fillPercent >= 80) {
      reasons.push('seats');
    }
    if (meetup.waitlistCount > 0) reasons.push('waitlist');
    if (hoursLeft <= 48) reasons.push('startsSoon');
    if (reasons.length === 0) continue;
    rows.push({
      id: meetup.id,
      title: meetup.title,
      topic: meetup.topic,
      communityName: meetup.communityName,
      startsAt: meetup.startsAt,
      hoursLeft,
      capacity: meetup.capacity,
      goingCount: Math.max(0, meetup.goingCount),
      waitlistCount: Math.max(0, meetup.waitlistCount),
      seatsLeft,
      fillPercent,
      free: meetup.priceKrw <= 0,
      rsvpedByMe: meetup.rsvpedByMe || meetup.mine,
      reasons,
    });
  }
  rows.sort((a, b) => {
    const aSeats = a.seatsLeft ?? Number.MAX_SAFE_INTEGER;
    const bSeats = b.seatsLeft ?? Number.MAX_SAFE_INTEGER;
    return aSeats - bSeats
      || a.hoursLeft - b.hoursLeft
      || b.goingCount - a.goingCount
      || a.title.localeCompare(b.title);
  });
  return {
    closing: rows.length,
    nearFull: rows.filter(
      (row) => row.reasons.includes('seats')).length,
    waitlisted: rows.filter((row) => row.waitlistCount > 0).length,
    starting48h: rows.filter((row) => row.hoursLeft <= 48).length,
    free: rows.filter((row) => row.free).length,
    seatsLeftTotal: rows.reduce(
      (sum, row) => sum + (row.seatsLeft ?? 0), 0),
    rows: rows.slice(0, 4),
    quiet: rows.length === 0,
  };
}

// --- 3. Meetup attendee common regions -------------------------------

export type AttendeeRegionRow = {
  city: string;
  count: number;
  /** Share of attendees with a known city, 0-100. */
  sharePercent: number;
  names: string[];
  mine: boolean;
};

export type AttendeeCommonRegions = {
  attendees: number;
  knownCity: number;
  unknownCity: number;
  regions: number;
  /** Attendees sharing a region with at least one other. */
  sharedRegionMembers: number;
  /** Pairs of attendees from the same region. */
  sharedPairs: number;
  sameAsMe: number;
  topCity: string | null;
  /** Biggest region first, at most 4. */
  rows: AttendeeRegionRow[];
  quiet: boolean;
};

export function summarizeAttendeeCommonRegions(input: {
  attendees: { userId: string; displayName: string; city: string }[];
  myCity: string;
}): AttendeeCommonRegions {
  const seen = new Set<string>();
  const attendees = input.attendees.filter((attendee) => {
    if (!attendee.userId || seen.has(attendee.userId)) return false;
    seen.add(attendee.userId);
    return true;
  });
  const byCity = new Map<string, { count: number; names: string[] }>();
  for (const attendee of attendees) {
    const city = attendee.city.trim();
    if (!city) continue;
    const entry = byCity.get(city) ?? { count: 0, names: [] };
    entry.count += 1;
    if (attendee.displayName) entry.names.push(attendee.displayName);
    byCity.set(city, entry);
  }
  const knownCity = [...byCity.values()]
    .reduce((sum, entry) => sum + entry.count, 0);
  const myCity = input.myCity.trim();
  const rows: AttendeeRegionRow[] = [...byCity.entries()]
    .map(([city, entry]) => ({
      city,
      count: entry.count,
      sharePercent: knownCity === 0
        ? 0
        : Math.round((entry.count / knownCity) * 100),
      names: entry.names.slice(0, 3),
      mine: myCity !== '' && city === myCity,
    }))
    .sort((a, b) => b.count - a.count
      || a.city.localeCompare(b.city));
  return {
    attendees: attendees.length,
    knownCity,
    unknownCity: attendees.length - knownCity,
    regions: byCity.size,
    sharedRegionMembers: rows
      .filter((row) => row.count > 1)
      .reduce((sum, row) => sum + row.count, 0),
    sharedPairs: rows.reduce(
      (sum, row) => sum + (row.count * (row.count - 1)) / 2, 0),
    sameAsMe: myCity ? (byCity.get(myCity)?.count ?? 0) : 0,
    topCity: rows[0]?.city ?? null,
    rows: rows.slice(0, 4),
    quiet: knownCity === 0,
  };
}

// --- 4. Group new-meetup alert card ----------------------------------

export type GroupNewMeetupRow = {
  id: string;
  title: string;
  startsAt: string;
  location: string | null;
  goingCount: number;
  capacity: number | null;
  rsvpedByMe: boolean;
  isNew: boolean;
};

export type GroupNewMeetups = {
  /** False on the first visit: baseline only, nothing is "new". */
  baselineReady: boolean;
  upcoming: number;
  newCount: number;
  thisWeek: number;
  rsvped: number;
  /** New first, then soonest; at most 3. */
  rows: GroupNewMeetupRow[];
  quiet: boolean;
};

export function groupMeetupsSeenKey(groupId: string): string {
  return `moa:group-meetups-seen:${groupId}`;
}

export function parseSeenMeetupIds(raw: string | null): string[] | null {
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    return parsed.filter(
      (value): value is string => typeof value === 'string')
      .slice(0, 100);
  } catch {
    return null;
  }
}

export function serializeSeenMeetupIds(ids: string[]): string {
  return JSON.stringify([...new Set(ids.filter(Boolean))].slice(0, 100));
}

export function summarizeGroupNewMeetups(input: {
  meetups: {
    id: string; title: string; startsAt: string;
    location: string | null; goingCount: number;
    capacity: number | null; rsvpedByMe: boolean;
    mine: boolean; past: boolean;
    sample?: boolean; seed?: boolean;
  }[];
  /** Null on the first visit to this group on this device. */
  seenIds: string[] | null;
  now?: Date;
}): GroupNewMeetups {
  const now = input.now ?? new Date();
  const weekHorizon = now.getTime() + 7 * DAY_MS;
  const upcoming = input.meetups.filter((meetup) => !meetup.sample
    && !meetup.seed && !meetup.past
    && Number.isFinite(timeOf(meetup.startsAt))
    && timeOf(meetup.startsAt) >= now.getTime());
  const seen = input.seenIds === null ? null : new Set(input.seenIds);
  const rows: GroupNewMeetupRow[] = upcoming.map((meetup) => ({
    id: meetup.id,
    title: meetup.title,
    startsAt: meetup.startsAt,
    location: meetup.location,
    goingCount: Math.max(0, meetup.goingCount),
    capacity: meetup.capacity,
    rsvpedByMe: meetup.rsvpedByMe || meetup.mine,
    isNew: seen !== null && !seen.has(meetup.id),
  }));
  rows.sort((a, b) => Number(b.isNew) - Number(a.isNew)
    || a.startsAt.localeCompare(b.startsAt));
  return {
    baselineReady: seen !== null,
    upcoming: upcoming.length,
    newCount: rows.filter((row) => row.isNew).length,
    thisWeek: upcoming.filter(
      (meetup) => timeOf(meetup.startsAt) <= weekHorizon).length,
    rsvped: rows.filter((row) => row.rsvpedByMe).length,
    rows: rows.slice(0, 3),
    quiet: upcoming.length === 0,
  };
}

// --- 5. Challenge participant ranking boost --------------------------

export type RankingBoostRow = {
  userId: string;
  displayName: string;
  rank: number;
  checkinCount: number;
  progress: number;
  streak: number;
  completed: boolean;
  mine: boolean;
  tied: boolean;
};

export type ChallengeRankingBoost = {
  participants: number;
  completed: number;
  notStarted: number;
  active: number;
  averageProgress: number;
  topCheckins: number;
  tiedAtTop: number;
  myRank: number | null;
  myCheckins: number | null;
  /** Check-ins to catch the rank above me; null when first/absent. */
  gapToNextRank: number | null;
  longestStreak: number;
  /** Competition ranks, at most 5 rows. */
  rows: RankingBoostRow[];
  quiet: boolean;
};

export function summarizeChallengeRankingBoost(input: {
  participants: {
    userId: string; displayName: string; checkinCount: number;
    progress: number; streak: number; completed: boolean;
    mine: boolean;
  }[];
}): ChallengeRankingBoost {
  const sorted = [...input.participants].sort(
    (a, b) => b.checkinCount - a.checkinCount
      || b.streak - a.streak
      || a.displayName.localeCompare(b.displayName));
  const rows: RankingBoostRow[] = [];
  sorted.forEach((participant, index) => {
    const previous = sorted[index - 1];
    const rank = previous
      && previous.checkinCount === participant.checkinCount
      ? rows[index - 1].rank
      : index + 1;
    rows.push({
      userId: participant.userId,
      displayName: participant.displayName,
      rank,
      checkinCount: Math.max(0, participant.checkinCount),
      progress: Math.max(0, Math.min(100, participant.progress)),
      streak: Math.max(0, participant.streak),
      completed: participant.completed,
      mine: participant.mine,
      tied: sorted.some((other) => other.userId !== participant.userId
        && other.checkinCount === participant.checkinCount),
    });
  });
  const mine = rows.find((row) => row.mine) ?? null;
  const above = mine
    ? rows.filter((row) => row.checkinCount > mine.checkinCount)
      .sort((a, b) => a.checkinCount - b.checkinCount)[0] ?? null
    : null;
  const topCheckins = rows[0]?.checkinCount ?? 0;
  return {
    participants: rows.length,
    completed: rows.filter((row) => row.completed).length,
    notStarted: rows.filter((row) => row.checkinCount === 0).length,
    active: rows.filter((row) => row.checkinCount > 0).length,
    averageProgress: rows.length === 0
      ? 0
      : Math.round(rows.reduce(
        (sum, row) => sum + row.progress, 0) / rows.length),
    topCheckins,
    tiedAtTop: rows.filter(
      (row) => row.checkinCount === topCheckins && topCheckins > 0).length,
    myRank: mine?.rank ?? null,
    myCheckins: mine?.checkinCount ?? null,
    gapToNextRank: mine && above
      ? above.checkinCount - mine.checkinCount
      : null,
    longestStreak: rows.reduce(
      (max, row) => Math.max(max, row.streak), 0),
    rows: rows.slice(0, 5),
    quiet: rows.length === 0,
  };
}

// --- 6. My comment activity summary ----------------------------------

export type MyCommentActivity = {
  total: number;
  comments7d: number;
  commentsPrev7d: number;
  comments30d: number;
  replies: number;
  topLevel: number;
  replyPercent: number;
  postsTouched: number;
  activeDays30d: number;
  longestStreakDays: number;
  averageLength: number;
  mostOnOnePost: number;
  lastCommentAt: string | null;
  quiet: boolean;
};

export function summarizeMyCommentActivity(input: {
  comments: {
    postId: string; parentId: string | null;
    body: string; createdAt: string;
  }[];
  now?: Date;
}): MyCommentActivity {
  const now = input.now ?? new Date();
  const since7d = now.getTime() - 7 * DAY_MS;
  const since14d = now.getTime() - 14 * DAY_MS;
  const since30d = now.getTime() - 30 * DAY_MS;
  const comments = input.comments.filter(
    (comment) => Number.isFinite(timeOf(comment.createdAt))
      && timeOf(comment.createdAt) <= now.getTime());
  const replies = comments.filter((comment) => comment.parentId).length;
  const perPost = new Map<string, number>();
  const activeDayNumbers = new Set<number>();
  for (const comment of comments) {
    if (comment.postId) {
      perPost.set(comment.postId, (perPost.get(comment.postId) ?? 0) + 1);
    }
    if (timeOf(comment.createdAt) >= since30d) {
      const day = dayNumber(todayKeyOf(new Date(comment.createdAt)));
      if (day !== null) activeDayNumbers.add(day);
    }
  }
  const sortedDays = [...activeDayNumbers].sort((a, b) => a - b);
  let longestStreakDays = 0;
  let streak = 0;
  let previousDay: number | null = null;
  for (const day of sortedDays) {
    streak = previousDay !== null && day === previousDay + 1
      ? streak + 1
      : 1;
    longestStreakDays = Math.max(longestStreakDays, streak);
    previousDay = day;
  }
  const sortedByTime = [...comments].sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    total: comments.length,
    comments7d: comments.filter(
      (comment) => within(comment.createdAt, since7d, now)).length,
    commentsPrev7d: comments.filter((comment) => {
      const time = timeOf(comment.createdAt);
      return time >= since14d && time < since7d;
    }).length,
    comments30d: comments.filter(
      (comment) => within(comment.createdAt, since30d, now)).length,
    replies,
    topLevel: comments.length - replies,
    replyPercent: comments.length === 0
      ? 0
      : Math.round((replies / comments.length) * 100),
    postsTouched: perPost.size,
    activeDays30d: activeDayNumbers.size,
    longestStreakDays,
    averageLength: comments.length === 0
      ? 0
      : Math.round(comments.reduce(
        (sum, comment) => sum + comment.body.trim().length, 0)
        / comments.length),
    mostOnOnePost: perPost.size === 0
      ? 0
      : Math.max(...perPost.values()),
    lastCommentAt: sortedByTime[0]?.createdAt ?? null,
    quiet: comments.length === 0,
  };
}

// --- Admin aggregates ------------------------------------------------

export type Batch56AdminMetrics = {
  recGroupsActive: number | null;
  recGroupsWithUpcoming: number | null;
  recGroupsOpenJoin: number | null;
  closingMeetups7d: number | null;
  closingMeetupsNearFull: number | null;
  closingMeetupsWaitlisted: number | null;
  regionMeetupsUpcoming: number | null;
  regionAttendeesUpcoming: number | null;
  regionCitiesKnown: number | null;
  groupNewMeetups7d: number | null;
  groupNewMeetupGroups7d: number | null;
  groupNewMeetupGoing: number | null;
  rankingChallengesActive: number | null;
  rankingParticipantsActive: number | null;
  rankingCheckins7d: number | null;
  commentActivity7d: number | null;
  commentAuthors7d: number | null;
  commentReplies7d: number | null;
};

export const BATCH56_ADMIN_UNAVAILABLE: Batch56AdminMetrics = {
  recGroupsActive: null,
  recGroupsWithUpcoming: null,
  recGroupsOpenJoin: null,
  closingMeetups7d: null,
  closingMeetupsNearFull: null,
  closingMeetupsWaitlisted: null,
  regionMeetupsUpcoming: null,
  regionAttendeesUpcoming: null,
  regionCitiesKnown: null,
  groupNewMeetups7d: null,
  groupNewMeetupGroups7d: null,
  groupNewMeetupGoing: null,
  rankingChallengesActive: null,
  rankingParticipantsActive: null,
  rankingCheckins7d: null,
  commentActivity7d: null,
  commentAuthors7d: null,
  commentReplies7d: null,
};

export function summarizeBatch56AdminMetrics(input: {
  communities: {
    id: string; status: string; joinPolicy: string | null;
    seed?: boolean;
  }[] | null;
  events: {
    id: string; communityId: string; startsAt: string;
    /** Null when the capacity column was unavailable. */
    capacity: number | null;
    location: string | null;
    createdAt: string | null;
    seed?: boolean;
  }[] | null;
  /** False when capacity/location/created_at could not be read;
   *  metrics depending on them stay null instead of fake 0. */
  eventDetailKnown: boolean;
  rsvps: { eventId: string; userId: string; status: string }[] | null;
  profiles: { id: string; city: string }[] | null;
  challenges: {
    id: string; startsOn: string; endsOn: string; seed?: boolean;
  }[] | null;
  participants: { challengeId: string; userId: string }[] | null;
  checkins: {
    challengeId: string; userId: string; createdAt: string;
  }[] | null;
  comments: {
    userId: string; parentId: string | null; createdAt: string;
  }[] | null;
  now?: Date;
}): Batch56AdminMetrics {
  const now = input.now ?? new Date();
  const since7d = now.getTime() - 7 * DAY_MS;
  const horizon7d = now.getTime() + 7 * DAY_MS;

  const upcomingEvents = input.events === null ? null
    : input.events.filter((event) => !event.seed
      && Number.isFinite(timeOf(event.startsAt))
      && timeOf(event.startsAt) >= now.getTime());
  const goingByEvent = new Map<string, number>();
  const waitlistByEvent = new Map<string, number>();
  if (input.rsvps) {
    for (const rsvp of input.rsvps) {
      if (rsvp.status === 'going') {
        goingByEvent.set(
          rsvp.eventId, (goingByEvent.get(rsvp.eventId) ?? 0) + 1);
      } else if (rsvp.status === 'waitlisted') {
        waitlistByEvent.set(
          rsvp.eventId, (waitlistByEvent.get(rsvp.eventId) ?? 0) + 1);
      }
    }
  }

  let recGroupsActive: number | null = null;
  let recGroupsWithUpcoming: number | null = null;
  let recGroupsOpenJoin: number | null = null;
  if (input.communities) {
    const active = input.communities.filter(
      (community) => !community.seed && community.status !== 'archived');
    recGroupsActive = active.length;
    if (!active.some((community) => community.joinPolicy === null)) {
      recGroupsOpenJoin = active.filter(
        (community) => community.joinPolicy === 'open').length;
    }
    if (upcomingEvents) {
      const withUpcoming = new Set(
        upcomingEvents.map((event) => event.communityId));
      recGroupsWithUpcoming = active.filter(
        (community) => withUpcoming.has(community.id)).length;
    }
  }

  let closingMeetups7d: number | null = null;
  let closingMeetupsNearFull: number | null = null;
  let closingMeetupsWaitlisted: number | null = null;
  let regionMeetupsUpcoming: number | null = null;
  let regionAttendeesUpcoming: number | null = null;
  let groupNewMeetups7d: number | null = null;
  let groupNewMeetupGroups7d: number | null = null;
  let groupNewMeetupGoing: number | null = null;
  if (upcomingEvents) {
    const soon = upcomingEvents.filter(
      (event) => timeOf(event.startsAt) <= horizon7d);
    if (input.rsvps) {
      const closing = soon.filter((event) => {
        const going = goingByEvent.get(event.id) ?? 0;
        const seatsLeft = event.capacity === null
          ? null
          : Math.max(0, event.capacity - going);
        const nearFull = seatsLeft !== null && (seatsLeft <= 2
          || (event.capacity !== null && event.capacity > 0
            && going / event.capacity >= 0.8));
        return nearFull
          || (waitlistByEvent.get(event.id) ?? 0) > 0
          || timeOf(event.startsAt) <= now.getTime() + 2 * DAY_MS;
      });
      closingMeetups7d = closing.length;
      closingMeetupsWaitlisted = soon.filter(
        (event) => (waitlistByEvent.get(event.id) ?? 0) > 0).length;
      if (input.eventDetailKnown) {
        closingMeetupsNearFull = soon.filter((event) => {
          if (event.capacity === null || event.capacity <= 0) return false;
          const going = goingByEvent.get(event.id) ?? 0;
          return event.capacity - going <= 2
            || going / event.capacity >= 0.8;
        }).length;
      }
      const upcomingIds = new Set(
        upcomingEvents.map((event) => event.id));
      regionAttendeesUpcoming = new Set((input.rsvps ?? [])
        .filter((rsvp) => rsvp.status === 'going'
          && upcomingIds.has(rsvp.eventId))
        .map((rsvp) => `${rsvp.eventId}:${rsvp.userId}`)).size;
    }
    if (input.eventDetailKnown) {
      regionMeetupsUpcoming = upcomingEvents.filter(
        (event) => (event.location ?? '').trim() !== '').length;
    }
    if (input.eventDetailKnown) {
      const fresh = upcomingEvents.filter((event) => event.createdAt
        && within(event.createdAt, since7d, now));
      groupNewMeetups7d = fresh.length;
      groupNewMeetupGroups7d = new Set(
        fresh.map((event) => event.communityId).filter(Boolean)).size;
      if (input.rsvps) {
        groupNewMeetupGoing = fresh.reduce(
          (sum, event) => sum + (goingByEvent.get(event.id) ?? 0), 0);
      }
    }
  }

  let regionCitiesKnown: number | null = null;
  if (input.profiles) {
    regionCitiesKnown = input.profiles.filter(
      (profile) => profile.city.trim() !== '').length;
  }

  let rankingChallengesActive: number | null = null;
  let rankingParticipantsActive: number | null = null;
  let rankingCheckins7d: number | null = null;
  if (input.challenges) {
    const today = dayNumber(todayKeyOf(now)) ?? 0;
    const active = input.challenges.filter((challenge) => {
      if (challenge.seed) return false;
      const start = dayNumber(challenge.startsOn);
      const end = dayNumber(challenge.endsOn);
      return start !== null && end !== null
        && start <= today && end >= today;
    });
    rankingChallengesActive = active.length;
    const activeIds = new Set(active.map((challenge) => challenge.id));
    if (input.participants) {
      rankingParticipantsActive = new Set(input.participants
        .filter((row) => activeIds.has(row.challengeId))
        .map((row) => `${row.challengeId}:${row.userId}`)).size;
    }
    if (input.checkins) {
      rankingCheckins7d = input.checkins.filter(
        (row) => activeIds.has(row.challengeId)
          && within(row.createdAt, since7d, now)).length;
    }
  }

  let commentActivity7d: number | null = null;
  let commentAuthors7d: number | null = null;
  let commentReplies7d: number | null = null;
  if (input.comments) {
    const recent = input.comments.filter(
      (comment) => within(comment.createdAt, since7d, now));
    commentActivity7d = recent.length;
    commentAuthors7d = new Set(
      recent.map((comment) => comment.userId).filter(Boolean)).size;
    commentReplies7d = recent.filter(
      (comment) => comment.parentId).length;
  }

  return {
    recGroupsActive,
    recGroupsWithUpcoming,
    recGroupsOpenJoin,
    closingMeetups7d,
    closingMeetupsNearFull,
    closingMeetupsWaitlisted,
    regionMeetupsUpcoming,
    regionAttendeesUpcoming,
    regionCitiesKnown,
    groupNewMeetups7d,
    groupNewMeetupGroups7d,
    groupNewMeetupGoing,
    rankingChallengesActive,
    rankingParticipantsActive,
    rankingCheckins7d,
    commentActivity7d,
    commentAuthors7d,
    commentReplies7d,
  };
}
