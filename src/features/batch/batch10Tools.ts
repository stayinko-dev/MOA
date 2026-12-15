import { localDateKey } from '../explore/exploreBrowse';
import type { Meetup } from '../meetups/meetupsApi';

/**
 * Batch unit 10 pure logic, no migration:
 * 1. Group schedule: upcoming meetups of groups I belong to,
 *    bucketed today / this week / later from rows already read.
 * 2. Challenge hall of fame: completers of ended challenges —
 *    a member who checked in on every day, rejected check-ins
 *    excluded, distinct dates only.
 * 3. My attendance: past meetups I RSVP'd going to, split by the
 *    host's attended / no-show mark; unmarked stays unmarked,
 *    never counted as either.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0.
 */

const DAY_MS = 24 * 3600_000;
export const SCHEDULE_WINDOW_DAYS = 30;
export const HALL_OF_FAME_LIMIT = 20;

// --- 1. Group schedule -------------------------------------------

export type ScheduleBucket = 'today' | 'week' | 'later';

export type ScheduleEntry = {
  meetup: Meetup;
  bucket: ScheduleBucket;
  /** Whole days from today (local), 0 = today. */
  daysAway: number;
};

export type GroupSchedule = {
  entries: ScheduleEntry[];
  /** Distinct groups with something scheduled. */
  groupCount: number;
  todayCount: number;
  weekCount: number;
};

/**
 * Upcoming meetups (next 30 days) of groups I am an active member
 * of, soonest first. Samples and seed rows never appear: a
 * schedule built on invented meetups would send members nowhere.
 */
export function buildGroupSchedule(
  meetups: Meetup[], now = new Date(),
): GroupSchedule {
  const todayKey = localDateKey(now);
  const horizon = now.getTime() + SCHEDULE_WINDOW_DAYS * DAY_MS;
  const entries: ScheduleEntry[] = [];
  for (const meetup of meetups) {
    if (meetup.sample || meetup.seed) continue;
    if (!meetup.member || meetup.myStatus !== 'active') continue;
    const at = Date.parse(meetup.startsAt);
    if (Number.isNaN(at) || at < now.getTime() || at > horizon) continue;
    const dayKey = localDateKey(new Date(at));
    const daysAway = Math.round(
      (Date.parse(`${dayKey}T12:00:00`) - Date.parse(`${todayKey}T12:00:00`))
      / DAY_MS,
    );
    entries.push({
      meetup,
      daysAway,
      bucket: daysAway <= 0 ? 'today' : daysAway <= 7 ? 'week' : 'later',
    });
  }
  entries.sort((a, b) =>
    Date.parse(a.meetup.startsAt) - Date.parse(b.meetup.startsAt));
  return {
    entries,
    groupCount: new Set(entries.map((e) => e.meetup.communityId)).size,
    todayCount: entries.filter((e) => e.bucket === 'today').length,
    weekCount: entries.filter((e) => e.bucket !== 'later').length,
  };
}

// --- 2. Challenge hall of fame ------------------------------------

export type EndedChallengeRow = {
  id: string;
  title: string;
  topic: string;
  startsOn: string;
  endsOn: string;
  totalDays: number;
  seed?: boolean;
};

export type HallCheckinRow = {
  challengeId: string;
  userId: string;
  checkinDate: string;
  reviewStatus?: string | null;
};

export type HallOfFameEntry = {
  userId: string;
  challengeId: string;
  challengeTitle: string;
  topic: string;
  totalDays: number;
  endsOn: string;
};

/**
 * Completers of ended challenges, most recent finish first.
 * Completion is the existing badge rule: a counting check-in on
 * every day of the challenge. Seed challenges are excluded so
 * sample rows cannot crown anyone.
 */
export function buildHallOfFame(
  challenges: EndedChallengeRow[],
  checkins: HallCheckinRow[],
  limit = HALL_OF_FAME_LIMIT,
): HallOfFameEntry[] {
  const byId = new Map(challenges.filter((c) => !c.seed).map((c) => [c.id, c]));
  const dates = new Map<string, Set<string>>();
  for (const row of checkins) {
    if (!byId.has(row.challengeId) || !row.userId || !row.checkinDate) continue;
    if (row.reviewStatus === 'rejected') continue;
    const key = `${row.challengeId}:${row.userId}`;
    const set = dates.get(key) ?? new Set<string>();
    set.add(row.checkinDate);
    dates.set(key, set);
  }
  const entries: HallOfFameEntry[] = [];
  for (const [key, set] of dates) {
    const [challengeId, userId] = key.split(':');
    const challenge = byId.get(challengeId);
    if (!challenge || challenge.totalDays <= 0) continue;
    if (set.size < challenge.totalDays) continue;
    entries.push({
      userId,
      challengeId,
      challengeTitle: challenge.title,
      topic: challenge.topic,
      totalDays: challenge.totalDays,
      endsOn: challenge.endsOn,
    });
  }
  entries.sort((a, b) =>
    b.endsOn.localeCompare(a.endsOn)
    || b.totalDays - a.totalDays
    || a.challengeTitle.localeCompare(b.challengeTitle));
  return entries.slice(0, Math.max(0, limit));
}

// --- 3. My attendance ----------------------------------------------

export type AttendanceMark = 'attended' | 'no_show';

export type MyAttendanceRow = {
  eventId: string;
  title: string;
  communityName: string;
  startsAt: string;
  mark: AttendanceMark | null;
};

export type MyAttendanceSummary = {
  /** Past meetups I RSVP'd going to. */
  pastGoing: number;
  attended: number;
  noShow: number;
  unmarked: number;
  /** Attended share of marked meetups, 0-100; null when nothing
   *  is marked yet — an unmarked past is not a 0% record. */
  rate: number | null;
  /** Most recent attended meetups, newest first. */
  recentAttended: MyAttendanceRow[];
};

export function summarizeMyAttendance(
  rows: MyAttendanceRow[], now = new Date(), recentLimit = 5,
): MyAttendanceSummary {
  const past = rows.filter((row) => {
    const at = Date.parse(row.startsAt);
    return !Number.isNaN(at) && at < now.getTime();
  });
  const attended = past.filter((row) => row.mark === 'attended');
  const noShow = past.filter((row) => row.mark === 'no_show').length;
  const marked = attended.length + noShow;
  return {
    pastGoing: past.length,
    attended: attended.length,
    noShow,
    unmarked: past.length - marked,
    rate: marked === 0 ? null : Math.round((attended.length / marked) * 100),
    recentAttended: [...attended]
      .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
      .slice(0, Math.max(0, recentLimit)),
  };
}

// --- Admin metrics ---------------------------------------------------

export type Batch10ScheduleRow = {
  communityId: string;
  startsAt: string;
};

export type Batch10AttendanceRow = {
  status: string;
  updatedAt: string | null;
};

export type Batch10AdminMetrics = {
  /** Meetups starting in the next 30 days. */
  scheduledMeetups30d: number | null;
  /** Distinct groups with a meetup in the next 30 days. */
  scheduledGroups30d: number | null;
  /** Ended challenges with at least one completer. */
  hallChallenges: number | null;
  /** Hall-of-fame completions across ended challenges. */
  hallCompletions: number | null;
  /** Distinct members in the hall of fame. */
  hallMembers: number | null;
  /** Attended marks recorded in the last 30 days. */
  attendedMarks30d: number | null;
  /** No-show marks recorded in the last 30 days. */
  noShowMarks30d: number | null;
  /** Attended share of marks in the last 30 days, 0-100. */
  attendanceRate30d: number | null;
};

export const BATCH10_ADMIN_UNAVAILABLE: Batch10AdminMetrics = {
  scheduledMeetups30d: null,
  scheduledGroups30d: null,
  hallChallenges: null,
  hallCompletions: null,
  hallMembers: null,
  attendedMarks30d: null,
  noShowMarks30d: null,
  attendanceRate30d: null,
};

export function summarizeBatch10AdminMetrics(input: {
  schedule: Batch10ScheduleRow[] | null;
  hall: HallOfFameEntry[] | null;
  attendance: Batch10AttendanceRow[] | null;
  now?: Date;
}): Batch10AdminMetrics {
  const now = input.now ?? new Date();

  let scheduledMeetups30d: number | null = null;
  let scheduledGroups30d: number | null = null;
  if (input.schedule) {
    const horizon = now.getTime() + SCHEDULE_WINDOW_DAYS * DAY_MS;
    const upcoming = input.schedule.filter((row) => {
      const at = Date.parse(row.startsAt);
      return !Number.isNaN(at) && at >= now.getTime() && at <= horizon;
    });
    scheduledMeetups30d = upcoming.length;
    scheduledGroups30d = new Set(
      upcoming.map((row) => row.communityId).filter(Boolean),
    ).size;
  }

  let hallChallenges: number | null = null;
  let hallCompletions: number | null = null;
  let hallMembers: number | null = null;
  if (input.hall) {
    hallChallenges = new Set(input.hall.map((e) => e.challengeId)).size;
    hallCompletions = input.hall.length;
    hallMembers = new Set(input.hall.map((e) => e.userId)).size;
  }

  let attendedMarks30d: number | null = null;
  let noShowMarks30d: number | null = null;
  let attendanceRate30d: number | null = null;
  if (input.attendance) {
    const since = now.getTime() - 30 * DAY_MS;
    const recent = input.attendance.filter((row) => {
      if (!row.updatedAt) return false;
      const at = Date.parse(row.updatedAt);
      return !Number.isNaN(at) && at >= since && at <= now.getTime();
    });
    attendedMarks30d = recent.filter((r) => r.status === 'attended').length;
    noShowMarks30d = recent.filter((r) => r.status === 'no_show').length;
    const marked = attendedMarks30d + noShowMarks30d;
    attendanceRate30d = marked === 0
      ? null
      : Math.round((attendedMarks30d / marked) * 100);
  }

  return {
    scheduledMeetups30d,
    scheduledGroups30d,
    hallChallenges,
    hallCompletions,
    hallMembers,
    attendedMarks30d,
    noShowMarks30d,
    attendanceRate30d,
  };
}
