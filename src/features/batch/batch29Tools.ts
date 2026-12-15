/**
 * Batch unit 29 pure logic, no migration:
 * 1. Meetup roster sharing: the going list already shown to
 *    participants can be shared as plain text (Web Share /
 *    copy). Only display names of going members travel;
 *    waitlisted members are a count, never names, and no
 *    contact detail exists to leak. Sample/seed meetups and
 *    non-participants cannot share.
 * 2. Group announcement read state: there is no read-receipt
 *    table, so read state is device-only — a baseline stamp
 *    (first visit: older announcements are not "unread")
 *    plus the ids this device marked read. Nothing is
 *    reported to the group or to admin; managers never see
 *    who read what.
 * 3. Challenge streak rest days: every 7 counted check-ins
 *    earn one rest credit (bank capped at 3), kept on this
 *    device only. A rest day bridges one missed day in the
 *    protected streak shown here; the server streak,
 *    progress and badge math are untouched and the panel
 *    says so. Rest days never count as check-ins.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Device-only read state
 * and rest days are never reported to admin.
 */

const DAY_MS = 24 * 3600_000;

function parseDay(isoDay: string): number {
  const [y, m, d] = isoDay.split('-').map(Number);
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1);
}

function formatDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function addDays(isoDay: string, days: number): string {
  return formatDay(parseDay(isoDay) + days * DAY_MS);
}

// --- 1. Meetup roster sharing ------------------------------------

export type RosterSharePerson = {
  displayName: string;
  username: string;
};

export function canShareRoster(input: {
  sample?: boolean;
  seed?: boolean;
  /** Host, moderator, member, or going attendee. */
  iAmParticipant: boolean;
  goingCount: number;
}): boolean {
  return !input.sample && !input.seed
    && input.iAmParticipant && input.goingCount > 0;
}

export type RosterShareLabels = {
  heading: string;
  when: string;
  place: string;
  going: string;
  waitlisted: string;
  footer: string;
};

/**
 * Plain-text roster for Web Share / clipboard. Going members
 * only, de-duplicated, in list order; the waitlist travels
 * as a count so people who have not confirmed a seat are
 * not named outside the meetup.
 */
export function buildRosterShareText(input: {
  title: string;
  whenText: string;
  location: string | null;
  going: RosterSharePerson[];
  waitlistedCount: number;
  labels: RosterShareLabels;
}): string {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const person of input.going) {
    const name = (person.displayName || person.username).trim();
    if (!name) continue;
    const key = (person.username || name).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(person.username && person.displayName
      ? `${name} (@${person.username})`
      : name);
  }
  const lines = [
    input.labels.heading.replace('{title}', input.title),
    input.labels.when.replace('{when}', input.whenText),
  ];
  if (input.location?.trim()) {
    lines.push(input.labels.place.replace(
      '{place}', input.location.trim()));
  }
  lines.push(input.labels.going.replace(
    '{count}', String(names.length)));
  names.forEach((name, index) => {
    lines.push(`${index + 1}. ${name}`);
  });
  if (input.waitlistedCount > 0) {
    lines.push(input.labels.waitlisted.replace(
      '{count}', String(input.waitlistedCount)));
  }
  lines.push(input.labels.footer);
  return lines.join('\n');
}

// --- 2. Group announcement read state ----------------------------

export type AnnouncementReadState = {
  /** First-visit stamp; older announcements are not unread. */
  baselineAt: string;
  readIds: string[];
};

export function parseAnnouncementReadState(
  raw: string | null,
): AnnouncementReadState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AnnouncementReadState>;
    if (typeof parsed.baselineAt !== 'string'
      || Number.isNaN(Date.parse(parsed.baselineAt))) {
      return null;
    }
    return {
      baselineAt: parsed.baselineAt,
      readIds: Array.isArray(parsed.readIds)
        ? parsed.readIds.filter(
          (id): id is string => typeof id === 'string')
        : [],
    };
  } catch {
    return null;
  }
}

export type AnnouncementRow = {
  id: string;
  createdAt: string;
  mine: boolean;
};

export type AnnouncementReadSummary = {
  unreadIds: string[];
  unreadCount: number;
  totalCount: number;
  /** True when no device state exists yet (first visit). */
  firstVisit: boolean;
};

export function summarizeAnnouncementReads(
  announcements: AnnouncementRow[],
  state: AnnouncementReadState | null,
): AnnouncementReadSummary {
  if (!state) {
    return {
      unreadIds: [],
      unreadCount: 0,
      totalCount: announcements.length,
      firstVisit: true,
    };
  }
  const baselineMs = Date.parse(state.baselineAt);
  const read = new Set(state.readIds);
  const unreadIds = announcements
    .filter((row) => !row.mine && !read.has(row.id)
      && Date.parse(row.createdAt) > baselineMs)
    .map((row) => row.id);
  return {
    unreadIds,
    unreadCount: unreadIds.length,
    totalCount: announcements.length,
    firstVisit: false,
  };
}

/** Mark every current announcement read on this device. */
export function markAnnouncementsRead(
  announcements: AnnouncementRow[],
  state: AnnouncementReadState | null,
  now: Date = new Date(),
): AnnouncementReadState {
  const ids = new Set(state?.readIds ?? []);
  for (const row of announcements) ids.add(row.id);
  return {
    baselineAt: state?.baselineAt ?? now.toISOString(),
    // Keep the stored list bounded; the baseline covers the rest.
    readIds: [...ids].slice(-200),
  };
}

// --- 3. Challenge streak rest days -------------------------------

export const REST_EARN_EVERY = 7;
export const REST_BANK_CAP = 3;

export type StreakRestSummary = {
  /** Server-rule streak (check-ins only), for honest display. */
  rawStreak: number;
  /** Streak with valid rest days bridging single misses. */
  protectedStreak: number;
  /** Rest credits earned from counted check-ins. */
  earnedCredits: number;
  /** Valid rest days already used. */
  usedCredits: number;
  /** Credits available to spend now (bank capped). */
  availableCredits: number;
  /** Rest dates that are valid (in period, not check-in days). */
  validRestDates: string[];
  /** Yesterday was missed and a rest could still bridge it. */
  canRestYesterday: boolean;
  /** Today is open and a rest could be planned for it. */
  canRestToday: boolean;
  yesterday: string;
  today: string;
};

function streakEndingAt(
  days: Set<string>,
  today: string,
): number {
  let cursor = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function summarizeStreakRest(input: {
  startsOn: string;
  endsOn: string;
  phase: 'upcoming' | 'active' | 'ended';
  /** Counted check-in dates (rejected already excluded). */
  checkedDates: string[];
  /** Device-stored rest dates for this challenge. */
  restDates: string[];
  /** Local today (YYYY-MM-DD). */
  today: string;
}): StreakRestSummary {
  const checked = new Set(
    input.checkedDates.filter(
      (day) => day >= input.startsOn && day <= input.endsOn),
  );
  const validRestDates = [...new Set(input.restDates)]
    .filter((day) => day >= input.startsOn && day <= input.endsOn
      && day <= input.today && !checked.has(day))
    .sort();
  const earnedCredits = Math.floor(checked.size / REST_EARN_EVERY);
  const usedCredits = validRestDates.length;
  const availableCredits = Math.max(
    0, Math.min(REST_BANK_CAP, earnedCredits) - usedCredits);
  const yesterday = addDays(input.today, -1);
  const active = input.phase === 'active'
    && input.today >= input.startsOn && input.today <= input.endsOn;
  const rest = new Set(validRestDates);
  // A rest is only spendable when it bridges a real streak:
  // the day before it must be a check-in or rest day.
  const bridges = (day: string) => {
    const before = addDays(day, -1);
    return checked.has(before) || rest.has(before);
  };
  return {
    rawStreak: streakEndingAt(checked, input.today),
    protectedStreak: streakEndingAt(
      new Set([...checked, ...validRestDates]), input.today),
    earnedCredits,
    usedCredits,
    availableCredits,
    validRestDates,
    canRestYesterday: active && availableCredits > 0
      && yesterday >= input.startsOn
      && !checked.has(yesterday) && !rest.has(yesterday)
      && bridges(yesterday),
    canRestToday: active && availableCredits > 0
      && !checked.has(input.today) && !rest.has(input.today)
      && bridges(input.today),
    yesterday,
    today: input.today,
  };
}

/** Add or remove one rest date; returns the next stored list. */
export function toggleRestDate(
  restDates: string[],
  day: string,
): string[] {
  const dates = [...new Set(restDates)];
  return dates.includes(day)
    ? dates.filter((item) => item !== day)
    : [...dates, day].sort();
}

export function parseRestDates(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter(
        (item): item is string => typeof item === 'string'
          && /^\d{4}-\d{2}-\d{2}$/.test(item))
      : [];
  } catch {
    return [];
  }
}

// --- Admin aggregates --------------------------------------------

export type Batch29AdminMetrics = {
  /** Upcoming real meetups with at least one going member. */
  rosterShareableMeetupsUpcoming: number | null;
  /** Distinct going members across upcoming real meetups. */
  rosterGoingMembersUpcoming: number | null;
  /** Largest going list among upcoming real meetups. */
  rosterLargestUpcoming: number | null;
  /** Group announcements posted in the last 7 days. */
  groupAnnouncements7d: number | null;
  /** Groups with an announcement in the last 7 days. */
  groupsWithAnnouncements7d: number | null;
  /** Members who posted an announcement in the last 7 days. */
  announcementAuthors7d: number | null;
  /** Active-challenge members on a 3+ streak, not in today. */
  challengeStreakAtRiskMembers: number | null;
  /** Active-challenge members who earned a rest credit. */
  challengeRestEligibleMembers: number | null;
  /** Active-challenge members on a 7+ day streak. */
  challengeLongStreakMembers: number | null;
};

export const BATCH29_ADMIN_UNAVAILABLE: Batch29AdminMetrics = {
  rosterShareableMeetupsUpcoming: null,
  rosterGoingMembersUpcoming: null,
  rosterLargestUpcoming: null,
  groupAnnouncements7d: null,
  groupsWithAnnouncements7d: null,
  announcementAuthors7d: null,
  challengeStreakAtRiskMembers: null,
  challengeRestEligibleMembers: null,
  challengeLongStreakMembers: null,
};

export type Batch29AdminInput = {
  /** Upcoming meetups with going member ids, or null. */
  upcomingMeetups: {
    seed: boolean;
    goingMemberIds: string[];
  }[] | null;
  /** Announcements from the last 7 days, or null. */
  announcements7d: {
    communityId: string;
    authorId: string;
    createdAt: string;
  }[] | null;
  /** Active challenges with per-participant check-in dates. */
  activeChallenges: {
    startsOn: string;
    endsOn: string;
    seed: boolean;
    participants: { checkedDates: string[] }[];
  }[] | null;
  /** Local today (YYYY-MM-DD). */
  today: string;
  now?: Date;
};

export function summarizeBatch29AdminMetrics(
  input: Batch29AdminInput,
): Batch29AdminMetrics {
  const nowMs = (input.now ?? new Date()).getTime();

  let rosterShareableMeetupsUpcoming: number | null = null;
  let rosterGoingMembersUpcoming: number | null = null;
  let rosterLargestUpcoming: number | null = null;
  if (input.upcomingMeetups) {
    const real = input.upcomingMeetups.filter((row) => !row.seed);
    const withGoing = real.filter(
      (row) => row.goingMemberIds.length > 0);
    rosterShareableMeetupsUpcoming = withGoing.length;
    rosterGoingMembersUpcoming = new Set(
      withGoing.flatMap((row) => row.goingMemberIds)).size;
    rosterLargestUpcoming = withGoing.reduce(
      (max, row) => Math.max(max, row.goingMemberIds.length), 0);
  }

  let groupAnnouncements7d: number | null = null;
  let groupsWithAnnouncements7d: number | null = null;
  let announcementAuthors7d: number | null = null;
  if (input.announcements7d) {
    const recent = input.announcements7d.filter((row) => {
      const at = Date.parse(row.createdAt);
      return !Number.isNaN(at)
        && at >= nowMs - 7 * DAY_MS && at <= nowMs;
    });
    groupAnnouncements7d = recent.length;
    groupsWithAnnouncements7d = new Set(
      recent.map((row) => row.communityId)).size;
    announcementAuthors7d = new Set(
      recent.map((row) => row.authorId)).size;
  }

  let challengeStreakAtRiskMembers: number | null = null;
  let challengeRestEligibleMembers: number | null = null;
  let challengeLongStreakMembers: number | null = null;
  if (input.activeChallenges) {
    challengeStreakAtRiskMembers = 0;
    challengeRestEligibleMembers = 0;
    challengeLongStreakMembers = 0;
    for (const challenge of input.activeChallenges) {
      if (challenge.seed) continue;
      for (const participant of challenge.participants) {
        const summary = summarizeStreakRest({
          startsOn: challenge.startsOn,
          endsOn: challenge.endsOn,
          phase: 'active',
          checkedDates: participant.checkedDates,
          restDates: [],
          today: input.today,
        });
        const checked = new Set(participant.checkedDates);
        if (summary.rawStreak >= 3 && !checked.has(input.today)) {
          challengeStreakAtRiskMembers += 1;
        }
        if (summary.earnedCredits > 0) {
          challengeRestEligibleMembers += 1;
        }
        if (summary.rawStreak >= 7) {
          challengeLongStreakMembers += 1;
        }
      }
    }
  }

  return {
    rosterShareableMeetupsUpcoming,
    rosterGoingMembersUpcoming,
    rosterLargestUpcoming,
    groupAnnouncements7d,
    groupsWithAnnouncements7d,
    announcementAuthors7d,
    challengeStreakAtRiskMembers,
    challengeRestEligibleMembers,
    challengeLongStreakMembers,
  };
}
