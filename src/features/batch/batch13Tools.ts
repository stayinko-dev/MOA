import { regionOfLocation } from '../explore/exploreBrowse';

/**
 * Batch unit 13 pure logic, no migration:
 * 1. Question of the day / icebreaker card: one curated
 *    question per local date, the same for everyone that day
 *    (deterministic from the date, no server row). Answering
 *    opens the composer prefilled with the question and a
 *    shared hashtag, so answers are ordinary posts and other
 *    members' answers are found through the existing hashtag
 *    search. Nothing is stored for the card itself.
 * 2. Meetup region statistics: upcoming meetups grouped by
 *    the region derived from the free-text location (the
 *    explore browse rule), with each region's share and next
 *    meetup. Sample/seed meetups never count; meetups with
 *    no usable location are reported separately, not dropped
 *    silently.
 * 3. My interest change: the profile interests have no
 *    history table, so the change view compares the current
 *    interests with a snapshot kept on this device only.
 *    First visit records the baseline and says so; a later
 *    difference lists added/removed interests until the
 *    member confirms, which refreshes the snapshot. The
 *    snapshot never leaves the device.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0.
 */

// --- 1. Question of the day --------------------------------------

/** Shared answer hashtags; either one marks an answer post. */
export const QUESTION_HASHTAGS = ['오늘의질문', 'QuestionOfTheDay'] as const;

export const DAILY_QUESTION_COUNT = 14;

/**
 * Which curated question runs on a local date (YYYY-MM-DD).
 * Day-number modulo keeps every member on the same question
 * for the whole local day and cycles the list; an unusable
 * date falls back to the first question.
 */
export function dailyQuestionIndex(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return 0;
  const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  return ((dayNumber % DAILY_QUESTION_COUNT) + DAILY_QUESTION_COUNT)
    % DAILY_QUESTION_COUNT;
}

/** Composer draft for answering: question, blank line, hashtag. */
export function questionAnswerDraft(question: string, hashtag: string): string {
  return `${question}\n\n#${hashtag} `;
}

/** True when a post body carries either answer hashtag. */
export function isQuestionAnswerBody(body: string): boolean {
  return QUESTION_HASHTAGS.some((tag) => body.includes(`#${tag}`));
}

// --- 2. Meetup region statistics ---------------------------------

export type RegionMeetupRow = {
  location: string | null;
  startsAt: string;
  sample?: boolean;
  seed?: boolean;
};

export type RegionStat = {
  region: string;
  /** Upcoming meetups in this region. */
  count: number;
  /** Share of located upcoming meetups, 0-100, one decimal. */
  sharePercent: number;
  /** Soonest upcoming start in this region (ISO). */
  nextStartsAt: string;
};

export type RegionStats = {
  /** Busiest region first; ties break by region name. */
  regions: RegionStat[];
  /** Located upcoming meetups (the share denominator). */
  locatedUpcoming: number;
  /** Upcoming meetups with no usable location. */
  unlocatedUpcoming: number;
};

/**
 * Region statistics over upcoming meetups. Past, sample, and
 * seed meetups never count. Shares are of located meetups
 * only, and the unlocated count is returned alongside so the
 * panel can say how much of the picture has no place yet.
 */
export function summarizeRegionStats(
  meetups: RegionMeetupRow[],
  now: Date = new Date(),
): RegionStats {
  const nowMs = now.getTime();
  const byRegion = new Map<string, { count: number; next: number }>();
  let locatedUpcoming = 0;
  let unlocatedUpcoming = 0;
  for (const meetup of meetups) {
    if (meetup.sample || meetup.seed) continue;
    const startsAt = Date.parse(meetup.startsAt);
    if (Number.isNaN(startsAt) || startsAt < nowMs) continue;
    const region = regionOfLocation(meetup.location);
    if (!region) {
      unlocatedUpcoming += 1;
      continue;
    }
    locatedUpcoming += 1;
    const entry = byRegion.get(region) ?? { count: 0, next: startsAt };
    entry.count += 1;
    entry.next = Math.min(entry.next, startsAt);
    byRegion.set(region, entry);
  }
  const regions = [...byRegion.entries()]
    .map(([region, entry]) => ({
      region,
      count: entry.count,
      sharePercent: locatedUpcoming === 0
        ? 0
        : Math.round((entry.count / locatedUpcoming) * 1000) / 10,
      nextStartsAt: new Date(entry.next).toISOString(),
    }))
    .sort((a, b) => b.count - a.count || a.region.localeCompare(b.region));
  return { regions, locatedUpcoming, unlocatedUpcoming };
}

// --- 3. My interest change (device snapshot) ---------------------

export const INTEREST_SNAPSHOT_KEY = 'moa-interest-snapshot-v1';

export type InterestSnapshot = {
  /** Local date the snapshot was recorded (YYYY-MM-DD). */
  recordedOn: string;
  interests: string[];
};

export type InterestChange = {
  added: string[];
  removed: string[];
  /** Interests present in both, in current order. */
  kept: string[];
};

/** Parse the device snapshot; anything malformed is no snapshot. */
export function parseInterestSnapshot(
  raw: string | null,
): InterestSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as {
      recordedOn?: unknown; interests?: unknown;
    };
    if (typeof parsed.recordedOn !== 'string'
      || !/^\d{4}-\d{2}-\d{2}$/.test(parsed.recordedOn)
      || !Array.isArray(parsed.interests)) {
      return null;
    }
    const interests = parsed.interests
      .filter((item): item is string => typeof item === 'string' && item !== '');
    return { recordedOn: parsed.recordedOn, interests: [...new Set(interests)] };
  } catch {
    return null;
  }
}

export function serializeInterestSnapshot(snapshot: InterestSnapshot): string {
  return JSON.stringify(snapshot);
}

/** Added/removed/kept between the snapshot and current interests. */
export function diffInterests(
  snapshot: string[],
  current: string[],
): InterestChange {
  const before = new Set(snapshot);
  const nowSet = new Set(current);
  return {
    added: current.filter((topic) => !before.has(topic)),
    removed: snapshot.filter((topic) => !nowSet.has(topic)),
    kept: current.filter((topic) => before.has(topic)),
  };
}

// --- Admin aggregates --------------------------------------------

export type Batch13AdminMetrics = {
  /** Answer posts (either hashtag) in the last 7 days. */
  questionAnswers7d: number | null;
  /** Members who answered in the last 7 days. */
  questionAnswerAuthors7d: number | null;
  /** Answer posts today (local date). */
  questionAnswersToday: number | null;
  /** Regions with at least one upcoming meetup. */
  regionActiveUpcoming: number | null;
  /** Upcoming meetups in the busiest region. */
  regionTopMeetupsUpcoming: number | null;
  /** Upcoming meetups with no usable location. */
  regionUnlocatedUpcoming: number | null;
  /** Distinct interests chosen across member profiles. */
  interestDistinctUsed: number | null;
  /** Members with 3+ interests on their profile. */
  interestMembers3Plus: number | null;
  /** Members who chose the single most common interest. */
  interestTopMembers: number | null;
};

export const BATCH13_ADMIN_UNAVAILABLE: Batch13AdminMetrics = {
  questionAnswers7d: null,
  questionAnswerAuthors7d: null,
  questionAnswersToday: null,
  regionActiveUpcoming: null,
  regionTopMeetupsUpcoming: null,
  regionUnlocatedUpcoming: null,
  interestDistinctUsed: null,
  interestMembers3Plus: null,
  interestTopMembers: null,
};

export type Batch13AdminInput = {
  /** Recent posts (body checked for the answer hashtags), or null. */
  recentPosts: { userId: string; body: string; createdAt: string }[] | null;
  /** Upcoming meetup locations, or null. */
  upcomingMeetups: RegionMeetupRow[] | null;
  /** Member profile interest lists, or null. */
  profileInterests: string[][] | null;
  /** Local today (YYYY-MM-DD) for the today count. */
  today: string;
  now?: Date;
};

const DAY_MS = 24 * 3600_000;

export function summarizeBatch13AdminMetrics(
  input: Batch13AdminInput,
): Batch13AdminMetrics {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();

  let questionAnswers7d: number | null = null;
  let questionAnswerAuthors7d: number | null = null;
  let questionAnswersToday: number | null = null;
  if (input.recentPosts) {
    const since7d = nowMs - 7 * DAY_MS;
    const answers = input.recentPosts.filter(
      (post) => isQuestionAnswerBody(post.body ?? ''),
    );
    const answers7d = answers.filter((post) => {
      const at = Date.parse(post.createdAt);
      return !Number.isNaN(at) && at >= since7d && at <= nowMs;
    });
    questionAnswers7d = answers7d.length;
    questionAnswerAuthors7d = new Set(
      answers7d.map((post) => post.userId).filter(Boolean),
    ).size;
    questionAnswersToday = answers.filter((post) => {
      const at = new Date(post.createdAt);
      if (Number.isNaN(at.getTime())) return false;
      const pad = (n: number) => String(n).padStart(2, '0');
      const key = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
      return key === input.today;
    }).length;
  }

  let regionActiveUpcoming: number | null = null;
  let regionTopMeetupsUpcoming: number | null = null;
  let regionUnlocatedUpcoming: number | null = null;
  if (input.upcomingMeetups) {
    const stats = summarizeRegionStats(input.upcomingMeetups, now);
    regionActiveUpcoming = stats.regions.length;
    regionTopMeetupsUpcoming = stats.regions[0]?.count ?? 0;
    regionUnlocatedUpcoming = stats.unlocatedUpcoming;
  }

  let interestDistinctUsed: number | null = null;
  let interestMembers3Plus: number | null = null;
  let interestTopMembers: number | null = null;
  if (input.profileInterests) {
    const membersByInterest = new Map<string, number>();
    let members3Plus = 0;
    for (const interests of input.profileInterests) {
      const unique = [...new Set(interests.filter(Boolean))];
      if (unique.length >= 3) members3Plus += 1;
      for (const topic of unique) {
        membersByInterest.set(topic, (membersByInterest.get(topic) ?? 0) + 1);
      }
    }
    interestDistinctUsed = membersByInterest.size;
    interestMembers3Plus = members3Plus;
    interestTopMembers = membersByInterest.size === 0
      ? 0
      : Math.max(...membersByInterest.values());
  }

  return {
    questionAnswers7d,
    questionAnswerAuthors7d,
    questionAnswersToday,
    regionActiveUpcoming,
    regionTopMeetupsUpcoming,
    regionUnlocatedUpcoming,
    interestDistinctUsed,
    interestMembers3Plus,
    interestTopMembers,
  };
}
