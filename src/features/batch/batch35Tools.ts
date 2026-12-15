/**
 * Batch unit 35 pure logic, no migration:
 * 1. My annual activity report: this year's posts, challenge
 *    check-ins, and meetups from the activity entries MY
 *    already loads, with monthly counts, active days, the
 *    busiest month, and a shareable text summary. The report
 *    is only as complete as the loaded rows, and says so.
 * 2. Meetup self check-in: a member can mark "I arrived"
 *    from two hours before the start until six hours after.
 *    There is no check-in table, so the mark lives on this
 *    device only and is never the official attendance record
 *    (the host's attended / no-show marks are). The panel
 *    says exactly that.
 * 3. Group join-approval waiting guide: when my membership
 *    is pending, explain what happens next, what I can and
 *    cannot do meanwhile, and how long I have waited when
 *    the request date is known. No fake expected wait time.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Device check-ins and
 * report contents are never reported.
 */

import type { ActivityEntry } from './batch9Tools';

// --- 1. Annual activity report ------------------------------------

export type AnnualReport = {
  year: number;
  posts: number;
  checkins: number;
  meetups: number;
  total: number;
  /** Distinct local dates with any activity that year. */
  activeDays: number;
  /** 12 monthly totals, January first. */
  monthly: number[];
  /** 0-based busiest month; null when the year is empty. */
  busiestMonth: number | null;
  busiestCount: number;
  /** Longest run of consecutive active days that year. */
  longestStreak: number;
  quiet: boolean;
};

/** Years present in the entries, newest first. */
export function annualReportYears(
  entries: ActivityEntry[],
  now = new Date(),
): number[] {
  const years = new Set<number>([now.getFullYear()]);
  for (const entry of entries) {
    const year = Number(entry.dateKey.slice(0, 4));
    if (Number.isInteger(year) && year > 2000) years.add(year);
  }
  return [...years].sort((a, b) => b - a);
}

function longestStreakOf(dateKeys: string[]): number {
  const days = [...new Set(dateKeys)]
    .map((key) => Date.parse(`${key}T00:00:00Z`) / 86_400_000)
    .filter((day) => Number.isFinite(day))
    .sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let previous: number | null = null;
  for (const day of days) {
    run = previous !== null && day === previous + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}

export function buildAnnualReport(
  entries: ActivityEntry[],
  year: number,
): AnnualReport {
  const inYear = entries.filter(
    (entry) => entry.dateKey.startsWith(`${year}-`));
  const monthly = Array.from({ length: 12 }, () => 0);
  for (const entry of inYear) {
    const month = Number(entry.dateKey.slice(5, 7));
    if (month >= 1 && month <= 12) monthly[month - 1] += 1;
  }
  const busiestCount = Math.max(0, ...monthly);
  const count = (kind: ActivityEntry['kind']) =>
    inYear.filter((entry) => entry.kind === kind).length;
  return {
    year,
    posts: count('post'),
    checkins: count('checkin'),
    meetups: count('meetup'),
    total: inYear.length,
    activeDays: new Set(inYear.map((entry) => entry.dateKey)).size,
    monthly,
    busiestMonth: busiestCount > 0 ? monthly.indexOf(busiestCount) : null,
    busiestCount,
    longestStreak: longestStreakOf(inYear.map((entry) => entry.dateKey)),
    quiet: inYear.length === 0,
  };
}

// --- 2. Meetup self check-in --------------------------------------

/** Check-in opens this long before the start. */
export const CHECKIN_OPENS_BEFORE_MS = 2 * 3600_000;
/** Check-in closes this long after the start. */
export const CHECKIN_CLOSES_AFTER_MS = 6 * 3600_000;

export type CheckinState =
  | 'ineligible'
  | 'tooEarly'
  | 'open'
  | 'checkedIn'
  | 'closed';

export type MeetupCheckin = {
  state: CheckinState;
  opensAt: string | null;
  closesAt: string | null;
  checkedInAt: string | null;
};

/**
 * Self check-in state for one meetup. Only participants
 * (going RSVP, group member, or host) of a real meetup can
 * check in; sample/seed meetups never can. A stored device
 * mark wins over the window so it stays visible afterwards.
 */
export function meetupCheckinState(input: {
  startsAt: string;
  sample?: boolean;
  seed?: boolean;
  iAmParticipant: boolean;
  checkedInAt?: string | null;
  now?: Date;
}): MeetupCheckin {
  const start = new Date(input.startsAt).getTime();
  if (Number.isNaN(start) || input.sample || input.seed
    || !input.iAmParticipant) {
    return {
      state: 'ineligible', opensAt: null, closesAt: null,
      checkedInAt: null,
    };
  }
  const opensAt = new Date(start - CHECKIN_OPENS_BEFORE_MS).toISOString();
  const closesAt = new Date(start + CHECKIN_CLOSES_AFTER_MS).toISOString();
  const checkedInAt = input.checkedInAt
    && !Number.isNaN(new Date(input.checkedInAt).getTime())
    ? input.checkedInAt : null;
  if (checkedInAt) {
    return { state: 'checkedIn', opensAt, closesAt, checkedInAt };
  }
  const now = (input.now ?? new Date()).getTime();
  const state = now < start - CHECKIN_OPENS_BEFORE_MS ? 'tooEarly'
    : now > start + CHECKIN_CLOSES_AFTER_MS ? 'closed' : 'open';
  return { state, opensAt, closesAt, checkedInAt: null };
}

export const CHECKIN_STORAGE_KEY = 'moa:meetup-checkins';

export type CheckinMarks = Record<string, string>;

/** Parse device check-in marks; anything malformed is dropped. */
export function parseCheckinMarks(raw: string | null): CheckinMarks {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const marks: CheckinMarks = {};
    for (const [id, at] of Object.entries(parsed)) {
      if (typeof at === 'string'
        && !Number.isNaN(new Date(at).getTime())) {
        marks[id] = at;
      }
    }
    return marks;
  } catch {
    return {};
  }
}

/** Keep only the newest 100 marks so storage stays bounded. */
export function pruneCheckinMarks(marks: CheckinMarks): CheckinMarks {
  const entries = Object.entries(marks)
    .sort((a, b) => b[1].localeCompare(a[1]))
    .slice(0, 100);
  return Object.fromEntries(entries);
}

export function readCheckinMarks(): CheckinMarks {
  try {
    return parseCheckinMarks(
      window.localStorage.getItem(CHECKIN_STORAGE_KEY));
  } catch {
    return {};
  }
}

export function writeCheckinMark(
  meetupId: string,
  at: string | null,
): CheckinMarks {
  const marks = readCheckinMarks();
  if (at) marks[meetupId] = at;
  else delete marks[meetupId];
  const pruned = pruneCheckinMarks(marks);
  try {
    window.localStorage.setItem(
      CHECKIN_STORAGE_KEY, JSON.stringify(pruned));
  } catch {
    // Device storage unavailable; the in-memory mark still shows.
  }
  return pruned;
}

// --- 3. Group join-approval waiting guide -------------------------

export type PendingGuide = {
  /** Whole days waited; null when the request date is unknown. */
  waitingDays: number | null;
  /** True once a week passed, so the guide can suggest a nudge. */
  longWait: boolean;
};

/**
 * Waiting facts for a pending join request. The request date
 * is only known when the member row is readable; otherwise
 * the guide omits the wait instead of inventing one.
 */
export function buildPendingGuide(input: {
  requestedAt?: string | null;
  now?: Date;
}): PendingGuide {
  const requested = input.requestedAt
    ? new Date(input.requestedAt).getTime() : NaN;
  if (Number.isNaN(requested)) {
    return { waitingDays: null, longWait: false };
  }
  const now = (input.now ?? new Date()).getTime();
  const waitingDays = Math.max(
    0, Math.floor((now - requested) / 86_400_000));
  return { waitingDays, longWait: waitingDays >= 7 };
}

// --- Admin aggregates ---------------------------------------------

export type Batch35AdminMetrics = {
  /** Posts written this calendar year. */
  annualPostsYear: number | null;
  /** Members with a challenge check-in this year. */
  annualCheckinMembersYear: number | null;
  /** Meetups starting this year. */
  annualMeetupsYear: number | null;
  /** Meetups inside the self check-in window right now. */
  checkinWindowMeetups: number | null;
  /** Going RSVPs for those meetups. */
  checkinWindowGoing: number | null;
  /** Meetups starting today. */
  checkinTodayMeetups: number | null;
  /** Group join requests waiting for approval. */
  pendingJoinRequestsTotal: number | null;
  /** Groups with at least one waiting request. */
  pendingJoinGroups: number | null;
  /** Waiting requests older than seven days. */
  pendingJoinOver7d: number | null;
};

export const BATCH35_ADMIN_UNAVAILABLE: Batch35AdminMetrics = {
  annualPostsYear: null,
  annualCheckinMembersYear: null,
  annualMeetupsYear: null,
  checkinWindowMeetups: null,
  checkinWindowGoing: null,
  checkinTodayMeetups: null,
  pendingJoinRequestsTotal: null,
  pendingJoinGroups: null,
  pendingJoinOver7d: null,
};

export type Batch35AdminInput = {
  annualPostsYear: number | null;
  checkinMembersYear: string[] | null;
  meetups: { startsAt: string; goingCount: number }[] | null;
  pendingRequests: { communityId: string; createdAt: string }[] | null;
  now?: Date;
};

export function summarizeBatch35AdminMetrics(
  input: Batch35AdminInput,
): Batch35AdminMetrics {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const yearStart = new Date(now.getFullYear(), 0, 1).getTime();
  const nextYearStart = new Date(now.getFullYear() + 1, 0, 1).getTime();
  const todayStart = new Date(
    now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const tomorrowStart = todayStart + 86_400_000;

  let annualMeetupsYear: number | null = null;
  let checkinWindowMeetups: number | null = null;
  let checkinWindowGoing: number | null = null;
  let checkinTodayMeetups: number | null = null;
  if (input.meetups) {
    const starts = input.meetups
      .map((meetup) => ({
        at: new Date(meetup.startsAt).getTime(),
        going: Math.max(0, meetup.goingCount),
      }))
      .filter((meetup) => !Number.isNaN(meetup.at));
    annualMeetupsYear = starts.filter(
      (meetup) => meetup.at >= yearStart
        && meetup.at < nextYearStart).length;
    const inWindow = starts.filter((meetup) =>
      nowMs >= meetup.at - CHECKIN_OPENS_BEFORE_MS
      && nowMs <= meetup.at + CHECKIN_CLOSES_AFTER_MS);
    checkinWindowMeetups = inWindow.length;
    checkinWindowGoing = inWindow.reduce(
      (sum, meetup) => sum + meetup.going, 0);
    checkinTodayMeetups = starts.filter(
      (meetup) => meetup.at >= todayStart
        && meetup.at < tomorrowStart).length;
  }

  let pendingJoinRequestsTotal: number | null = null;
  let pendingJoinGroups: number | null = null;
  let pendingJoinOver7d: number | null = null;
  if (input.pendingRequests) {
    pendingJoinRequestsTotal = input.pendingRequests.length;
    pendingJoinGroups = new Set(
      input.pendingRequests.map((row) => row.communityId)).size;
    pendingJoinOver7d = input.pendingRequests.filter((row) => {
      const at = new Date(row.createdAt).getTime();
      return !Number.isNaN(at) && nowMs - at > 7 * 86_400_000;
    }).length;
  }

  return {
    annualPostsYear: input.annualPostsYear,
    annualCheckinMembersYear: input.checkinMembersYear
      ? new Set(input.checkinMembersYear).size : null,
    annualMeetupsYear,
    checkinWindowMeetups,
    checkinWindowGoing,
    checkinTodayMeetups,
    pendingJoinRequestsTotal,
    pendingJoinGroups,
    pendingJoinOver7d,
  };
}
