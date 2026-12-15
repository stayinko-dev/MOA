import type { Meetup } from '../meetups/meetupsApi';
import { localDateKey } from '../explore/exploreBrowse';

/**
 * Batch unit 9 pure helpers, three units in one PR, no migration:
 * 1. My activity calendar: my posts, challenge check-ins, and
 *    meetups I host or RSVP'd to, laid out as a month grid.
 *    Everything derives from rows that already exist.
 * 2. Interest trends: post_topics rows in the last 30 days versus
 *    the 30 days before, so a topic is "rising" only when real
 *    posts back it. No search log, no invented trend.
 * 3. Meetup recommendation strengthening: the home ranking plus
 *    honest extra signals — filling up, starting soon, free,
 *    already a group member, open join — each shown only when
 *    the meetup row itself proves it.
 * Admin aggregates derive from existing posts / post_topics /
 * community_events / event_rsvps rows only; unreadable input
 * stays null (preparing), never a fake 0. No body, title, or
 * member identity leaves the admin summarizer.
 */

// ------------------------------------------------- my activity calendar

export type ActivityKind = 'post' | 'checkin' | 'meetup';

export type ActivityEntry = {
  kind: ActivityKind;
  /** Local YYYY-MM-DD the activity belongs to. */
  dateKey: string;
  /** Post excerpt, challenge topic, or meetup title. */
  label: string;
  /** Meetup start instant, for ordering inside a day. */
  at?: string;
};

export type ActivityCalendarCell = {
  dateKey: string | null;
  day: number | null;
  total: number;
  posts: number;
  checkins: number;
  meetups: number;
  isToday: boolean;
  isFuture: boolean;
};

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

function validEntries(entries: ActivityEntry[]): ActivityEntry[] {
  return entries.filter((entry) => DATE_KEY.test(entry.dateKey));
}

/**
 * Month grid (Sunday-first, same shape as the explore meetup
 * calendar) with per-day counts split by activity kind. Pure.
 */
export function buildActivityCalendar(
  year: number, month: number, entries: ActivityEntry[],
  today = new Date(),
): ActivityCalendarCell[] {
  const byDay = new Map<string, { post: number; checkin: number; meetup: number }>();
  for (const entry of validEntries(entries)) {
    const counts = byDay.get(entry.dateKey) ?? { post: 0, checkin: 0, meetup: 0 };
    counts[entry.kind] += 1;
    byDay.set(entry.dateKey, counts);
  }
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = localDateKey(today);
  const cells: ActivityCalendarCell[] = [];
  for (let i = 0; i < first.getDay(); i += 1) {
    cells.push({
      dateKey: null, day: null, total: 0, posts: 0, checkins: 0,
      meetups: 0, isToday: false, isFuture: false,
    });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateKey = localDateKey(new Date(year, month, day));
    const counts = byDay.get(dateKey) ?? { post: 0, checkin: 0, meetup: 0 };
    cells.push({
      dateKey,
      day,
      total: counts.post + counts.checkin + counts.meetup,
      posts: counts.post,
      checkins: counts.checkin,
      meetups: counts.meetup,
      isToday: dateKey === todayKey,
      isFuture: dateKey > todayKey,
    });
  }
  return cells;
}

/** One day's activity, meetups by start time then the rest. Pure. */
export function activityOnDate(
  entries: ActivityEntry[], dateKey: string,
): ActivityEntry[] {
  const order: Record<ActivityKind, number> = { meetup: 0, checkin: 1, post: 2 };
  return validEntries(entries)
    .filter((entry) => entry.dateKey === dateKey)
    .sort((a, b) => order[a.kind] - order[b.kind]
      || (a.at ?? '').localeCompare(b.at ?? '')
      || a.label.localeCompare(b.label));
}

export type ActivityCalendarSummary = {
  /** Days in the shown month with at least one activity. */
  activeDays: number;
  posts: number;
  checkins: number;
  meetups: number;
  /** Consecutive active days ending today or yesterday. */
  streak: number;
};

/**
 * Month totals plus the current streak. The streak counts back
 * from today, or from yesterday when today has no activity yet,
 * so an unfinished today never reads as a broken streak. Future
 * meetups count in the month totals but never extend the streak.
 * Pure.
 */
export function summarizeActivityCalendar(
  year: number, month: number, entries: ActivityEntry[],
  today = new Date(),
): ActivityCalendarSummary {
  const valid = validEntries(entries);
  const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
  const inMonth = valid.filter((entry) => entry.dateKey.startsWith(prefix));
  const active = new Set(valid.map((entry) => entry.dateKey));
  let streak = 0;
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!active.has(localDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (active.has(localDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return {
    activeDays: new Set(inMonth.map((entry) => entry.dateKey)).size,
    posts: inMonth.filter((entry) => entry.kind === 'post').length,
    checkins: inMonth.filter((entry) => entry.kind === 'checkin').length,
    meetups: inMonth.filter((entry) => entry.kind === 'meetup').length,
    streak,
  };
}

// ---------------------------------------------------- interest trends

export type TopicTrendRow = {
  topic: string;
  /** Post created_at behind this post_topics row. */
  createdAt: string;
};

export type InterestTrend = {
  topic: string;
  /** Posts with this topic in the last 30 days. */
  recent: number;
  /** Posts with this topic in the 30 days before that. */
  previous: number;
  /** recent - previous; positive means genuinely rising. */
  delta: number;
  /** This topic is one of my declared interests. */
  mine: boolean;
};

export const TREND_WINDOW_DAYS = 30;
const DAY_MS = 24 * 3600_000;

/**
 * Rising interests from real post_topics rows: last 30 days
 * against the 30 before. Only topics with recent posts appear,
 * ranked by growth then recent volume, so a topic nobody posted
 * about is never called a trend. My own interests are flagged,
 * not boosted. Pure.
 */
export function rankInterestTrends(
  rows: TopicTrendRow[], myInterests: string[] = [],
  now = new Date(), limit = 8,
): InterestTrend[] {
  const recentFrom = now.getTime() - TREND_WINDOW_DAYS * DAY_MS;
  const previousFrom = recentFrom - TREND_WINDOW_DAYS * DAY_MS;
  const byTopic = new Map<string, { recent: number; previous: number }>();
  for (const row of rows) {
    const topic = row.topic?.trim();
    const at = Date.parse(row.createdAt);
    if (!topic || Number.isNaN(at) || at > now.getTime()) continue;
    const counts = byTopic.get(topic) ?? { recent: 0, previous: 0 };
    if (at >= recentFrom) counts.recent += 1;
    else if (at >= previousFrom) counts.previous += 1;
    else continue;
    byTopic.set(topic, counts);
  }
  const mine = new Set(myInterests);
  return [...byTopic.entries()]
    .filter(([, counts]) => counts.recent > 0)
    .map(([topic, counts]) => ({
      topic,
      recent: counts.recent,
      previous: counts.previous,
      delta: counts.recent - counts.previous,
      mine: mine.has(topic),
    }))
    .sort((a, b) => b.delta - a.delta
      || b.recent - a.recent
      || a.topic.localeCompare(b.topic))
    .slice(0, Math.max(0, limit));
}

// ------------------------------------------ meetup recommendation boost

export type MeetupBoostReason =
  | { kind: 'interest'; topic: string }
  | { kind: 'same-area'; city: string }
  | { kind: 'filling'; seatsLeft: number }
  | { kind: 'soon'; days: number }
  | { kind: 'free' }
  | { kind: 'member' }
  | { kind: 'open' };

export type BoostedMeetup = {
  meetup: Meetup;
  score: number;
  reasons: MeetupBoostReason[];
};

export const SOON_WINDOW_DAYS = 7;
export const FILLING_SEATS_LEFT = 3;

/**
 * Stronger meetup picks for explore: upcoming meetups I have not
 * already joined, scored by declared interest and same area
 * first, then honest row-level signals (almost full, starting
 * within a week, free, my group, open join, capped popularity).
 * A meetup with no signal at all is not dressed up as a
 * recommendation. Pure.
 */
export function recommendMeetupsBoosted(
  meetups: Meetup[], interests: string[], city: string,
  now = new Date(), limit = 5,
): BoostedMeetup[] {
  const seen = new Set<string>();
  const picks: BoostedMeetup[] = [];
  for (const meetup of meetups) {
    if (meetup.past || meetup.rsvpedByMe || meetup.mine) continue;
    if (seen.has(meetup.id)) continue;
    seen.add(meetup.id);
    const reasons: MeetupBoostReason[] = [];
    let score = 0;
    if (interests.includes(meetup.topic)) {
      reasons.push({ kind: 'interest', topic: meetup.topic });
      score += 40;
    }
    if (city && meetup.location?.includes(city)) {
      reasons.push({ kind: 'same-area', city });
      score += 25;
    }
    if (meetup.capacity !== null && meetup.capacity > 0) {
      const seatsLeft = meetup.capacity - meetup.goingCount;
      if (seatsLeft > 0 && seatsLeft <= FILLING_SEATS_LEFT) {
        reasons.push({ kind: 'filling', seatsLeft });
        score += 12;
      }
    }
    const starts = Date.parse(meetup.startsAt);
    if (!Number.isNaN(starts)) {
      const days = Math.floor((starts - now.getTime()) / DAY_MS);
      if (days >= 0 && days <= SOON_WINDOW_DAYS) {
        reasons.push({ kind: 'soon', days });
        score += 10;
      }
    }
    if (meetup.priceKrw === 0) {
      reasons.push({ kind: 'free' });
      score += 5;
    }
    if (meetup.member) {
      reasons.push({ kind: 'member' });
      score += 8;
    }
    if (meetup.joinPolicy === 'open') {
      reasons.push({ kind: 'open' });
      score += 4;
    }
    score += Math.min(meetup.goingCount, 10);
    if (reasons.length === 0) continue;
    picks.push({ meetup, score, reasons });
  }
  return picks
    .sort((a, b) => b.score - a.score
      || a.meetup.startsAt.localeCompare(b.meetup.startsAt))
    .slice(0, Math.max(0, limit));
}

// ------------------------------------------------------- admin metrics

export type Batch9ActivityRow = {
  userId: string | null;
  createdAt: string;
};

export type Batch9MeetupRow = {
  topic: string;
  startsAt: string;
  capacity: number | null;
  goingCount: number;
  priceKrw: number;
};

export type Batch9AdminMetrics = {
  /** Members with a post or check-in in the last 30 days. */
  calendarActiveMembers30d: number | null;
  /** Distinct days with any post/check-in in the last 30 days. */
  calendarActiveDays30d: number | null;
  /** Topics with posts in the last 30 days. */
  trendTopics30d: number | null;
  /** Topics whose recent 30 days beat the previous 30. */
  trendRisingTopics: number | null;
  /** Posts behind the single fastest-rising topic (30 days). */
  trendTopTopicPosts30d: number | null;
  /** Upcoming meetups a recommendation could honestly surface. */
  recommendableMeetups: number | null;
  /** Upcoming meetups almost full (1-3 seats left). */
  fillingMeetups: number | null;
  /** Upcoming free meetups. */
  freeUpcomingMeetups: number | null;
  /** Upcoming meetups starting within 7 days. */
  soonMeetups7d: number | null;
};

export const BATCH9_ADMIN_UNAVAILABLE: Batch9AdminMetrics = {
  calendarActiveMembers30d: null,
  calendarActiveDays30d: null,
  trendTopics30d: null,
  trendRisingTopics: null,
  trendTopTopicPosts30d: null,
  recommendableMeetups: null,
  fillingMeetups: null,
  freeUpcomingMeetups: null,
  soonMeetups7d: null,
};

/**
 * Admin aggregates for the three units. Counts only: no body,
 * title, topic name, or member id leaves this function. A null
 * input keeps its metrics null instead of a fake 0. Pure.
 */
export function summarizeBatch9AdminMetrics(input: {
  activity: Batch9ActivityRow[] | null;
  topics: TopicTrendRow[] | null;
  meetups: Batch9MeetupRow[] | null;
  now?: Date;
}): Batch9AdminMetrics {
  const now = input.now ?? new Date();
  const recentFrom = now.getTime() - TREND_WINDOW_DAYS * DAY_MS;

  let calendarActiveMembers30d: number | null = null;
  let calendarActiveDays30d: number | null = null;
  if (input.activity) {
    const recent = input.activity.filter((row) => {
      const at = Date.parse(row.createdAt);
      return !Number.isNaN(at) && at >= recentFrom && at <= now.getTime();
    });
    calendarActiveMembers30d = new Set(
      recent.map((row) => row.userId).filter(Boolean),
    ).size;
    calendarActiveDays30d = new Set(
      recent.map((row) => localDateKey(new Date(row.createdAt))),
    ).size;
  }

  let trendTopics30d: number | null = null;
  let trendRisingTopics: number | null = null;
  let trendTopTopicPosts30d: number | null = null;
  if (input.topics) {
    const trends = rankInterestTrends(input.topics, [], now, Number.MAX_SAFE_INTEGER);
    trendTopics30d = trends.length;
    trendRisingTopics = trends.filter((trend) => trend.delta > 0).length;
    trendTopTopicPosts30d = trends.length > 0
      ? Math.max(...trends.map((trend) => trend.recent)) : 0;
  }

  let recommendableMeetups: number | null = null;
  let fillingMeetups: number | null = null;
  let freeUpcomingMeetups: number | null = null;
  let soonMeetups7d: number | null = null;
  if (input.meetups) {
    const upcoming = input.meetups.filter((row) => {
      const at = Date.parse(row.startsAt);
      return !Number.isNaN(at) && at >= now.getTime();
    });
    recommendableMeetups = upcoming.length;
    fillingMeetups = upcoming.filter((row) => row.capacity !== null
      && row.capacity > 0
      && row.capacity - row.goingCount > 0
      && row.capacity - row.goingCount <= FILLING_SEATS_LEFT).length;
    freeUpcomingMeetups = upcoming
      .filter((row) => row.priceKrw === 0).length;
    soonMeetups7d = upcoming.filter((row) => {
      const days = Math.floor((Date.parse(row.startsAt) - now.getTime()) / DAY_MS);
      return days >= 0 && days <= SOON_WINDOW_DAYS;
    }).length;
  }

  return {
    calendarActiveMembers30d,
    calendarActiveDays30d,
    trendTopics30d,
    trendRisingTopics,
    trendTopTopicPosts30d,
    recommendableMeetups,
    fillingMeetups,
    freeUpcomingMeetups,
    soonMeetups7d,
  };
}
