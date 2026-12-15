import type { Meetup } from '../meetups/meetupsApi';
import { EXPLORE_CATEGORIES } from './exploreApi';

/**
 * Explore browse helpers (region groups, date calendar, category
 * detail, admin explore metrics). Pure functions over the same
 * RLS-scoped rows the explore tabs already read — no search log, no
 * coordinates, nothing invented. Meetup location is free text, so a
 * region is derived from known city names when present and from the
 * first location token otherwise.
 */

const REGION_ALIASES: [string, string[]][] = [
  ['서울', ['서울', 'seoul']],
  ['부산', ['부산', 'busan']],
  ['인천', ['인천', 'incheon']],
  ['대구', ['대구', 'daegu']],
  ['광주', ['광주', 'gwangju']],
  ['대전', ['대전', 'daejeon']],
  ['울산', ['울산', 'ulsan']],
  ['제주', ['제주', 'jeju']],
  ['경기', ['경기', 'gyeonggi', '수원', '성남', '고양', '용인']],
  ['온라인', ['온라인', 'online']],
];

/** Region label for a free-text meetup location, or null. */
export function regionOfLocation(location: string | null | undefined): string | null {
  const text = (location ?? '').trim();
  if (!text) return null;
  const lower = text.toLowerCase();
  for (const [region, aliases] of REGION_ALIASES) {
    if (aliases.some((alias) => lower.includes(alias))) return region;
  }
  const first = text.split(/[\s,·/]+/).filter(Boolean)[0];
  return first ? first.slice(0, 20) : null;
}

export type RegionGroup = { region: string; meetups: Meetup[] };

/** Upcoming meetups grouped by region, busiest region first. */
export function groupMeetupsByRegion(meetups: Meetup[]): RegionGroup[] {
  const byRegion = new Map<string, Meetup[]>();
  for (const meetup of meetups) {
    if (meetup.past) continue;
    const region = regionOfLocation(meetup.location);
    if (!region) continue;
    const list = byRegion.get(region) ?? [];
    list.push(meetup);
    byRegion.set(region, list);
  }
  return [...byRegion.entries()]
    .map(([region, list]) => ({
      region,
      meetups: list.sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    }))
    .sort((a, b) => b.meetups.length - a.meetups.length
      || a.region.localeCompare(b.region));
}

export function localDateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function meetupsOnDate(meetups: Meetup[], dateKey: string): Meetup[] {
  return meetups
    .filter((meetup) => localDateKey(new Date(meetup.startsAt)) === dateKey)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export type CalendarCell = {
  /** YYYY-MM-DD, or null for leading blanks before the 1st. */
  dateKey: string | null;
  day: number | null;
  count: number;
  isToday: boolean;
};

/**
 * Month grid (Sunday-first) with per-day upcoming-meetup counts.
 * Counts derive from the meetups passed in, never estimated.
 */
export function buildCalendarMonth(
  year: number, month: number, meetups: Meetup[], today = new Date(),
): CalendarCell[] {
  const counts = new Map<string, number>();
  for (const meetup of meetups) {
    if (meetup.past) continue;
    const key = localDateKey(new Date(meetup.startsAt));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = localDateKey(today);
  const cells: CalendarCell[] = [];
  for (let i = 0; i < first.getDay(); i += 1) {
    cells.push({ dateKey: null, day: null, count: 0, isToday: false });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateKey = localDateKey(new Date(year, month, day));
    cells.push({
      dateKey, day, count: counts.get(dateKey) ?? 0, isToday: dateKey === todayKey,
    });
  }
  return cells;
}

/** Shift a (year, month) pair by delta months, normalizing the year. */
export function shiftMonth(
  year: number, month: number, delta: number,
): { year: number; month: number } {
  const date = new Date(year, month + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() };
}

/** Topics of a category, or null for an unknown id. */
export function categoryTopics(categoryId: string): string[] | null {
  const category = EXPLORE_CATEGORIES.find((c) => c.id === categoryId);
  return category ? [...category.topics] : null;
}

export type ExploreMetrics = {
  upcoming30d: number;
  regions: number;
  activeCategories: number;
};

/**
 * Admin explore metrics from real meetup rows (starts_at, location,
 * host-community topic). Aggregate counts only — no search terms or
 * member behavior are recorded anywhere for this.
 */
export function summarizeExploreMetrics(
  rows: { startsAt: string; location: string | null; topic: string }[],
  now = new Date(),
): ExploreMetrics {
  const horizon = now.getTime() + 30 * 24 * 3600_000;
  const upcoming = rows.filter((row) => {
    const starts = new Date(row.startsAt).getTime();
    return starts >= now.getTime() && starts <= horizon;
  });
  const regions = new Set<string>();
  for (const row of upcoming) {
    const region = regionOfLocation(row.location);
    if (region) regions.add(region);
  }
  const topics = new Set(upcoming.map((row) => row.topic));
  const activeCategories = EXPLORE_CATEGORIES
    .filter((category) => category.topics.some((topic) => topics.has(topic)))
    .length;
  return { upcoming30d: upcoming.length, regions: regions.size, activeCategories };
}
