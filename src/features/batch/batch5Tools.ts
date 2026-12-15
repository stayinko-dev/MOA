/**
 * Batch unit 5 pure helpers, three units in one PR, no migration:
 * 1. Home widget: this-week activity summary derived from rows the
 *    home already loads (my posts, my meetups, joined challenges,
 *    my groups). Sample/seed rows never count.
 * 2. Explore favorites: frequently viewed categories and regions,
 *    stored on this device only and never reported anywhere.
 * 3. Compose templates: meetup review / question / introduction
 *    starters applied to the draft without overwriting typed text.
 * Admin aggregates derive from existing posts / community_events
 * rows only; unreadable input stays null (preparing), never a
 * fake 0. Favorites and template use stay on the device, so the
 * admin side only sees the underlying activity, not the choices.
 */
import type { FeedPost } from '../feed/feedApi';
import type { Group, Meetup } from '../meetups/meetupsApi';
import type { Challenge } from '../challenges/challengesApi';
import { regionOfLocation } from '../explore/exploreBrowse';

// ----------------------------------------------------- weekly summary

export type WeekRange = { start: Date; end: Date };

/** Local Monday 00:00 to the next Monday 00:00 containing `now`. Pure. */
export function weekRange(now: Date): WeekRange {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // getDay(): Sunday 0 .. Saturday 6; Monday-based offset.
  const offset = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - offset);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return { start, end };
}

function inWeek(iso: string, range: WeekRange): boolean {
  const at = Date.parse(iso);
  return !Number.isNaN(at)
    && at >= range.start.getTime() && at < range.end.getTime();
}

export type WeeklyActivity = {
  /** My real posts written this week. */
  postsThisWeek: number;
  /** Likes + comments on those posts so far. */
  reactionsThisWeek: number;
  /** Meetups I host or RSVP'd to that start this week. */
  meetupsThisWeek: number;
  /** Joined challenges currently active. */
  activeChallenges: number;
  /** Of those, how many I already checked in today. */
  checkedInToday: number;
  /** Longest current streak among joined challenges. */
  bestStreak: number;
  /** Groups I belong to (active membership or host). */
  myGroups: number;
  /** True when nothing happened yet; UI shows a calm line. */
  quiet: boolean;
};

/**
 * This week's activity from already-loaded home rows. Counts only
 * real rows: sample fallbacks and admin seed rows are excluded so
 * the widget never congratulates the member for fake activity.
 * Pure.
 */
export function weeklyActivitySummary(input: {
  posts: FeedPost[];
  meetups: Meetup[];
  challenges: Challenge[];
  groups: Group[];
  now?: Date;
}): WeeklyActivity {
  const range = weekRange(input.now ?? new Date());
  const myPosts = input.posts.filter(
    (post) => post.mine && !post.sample && inWeek(post.createdAt, range),
  );
  const meetupsThisWeek = input.meetups.filter(
    (meetup) => !meetup.sample && !meetup.seed
      && (meetup.mine || meetup.rsvpedByMe)
      && inWeek(meetup.startsAt, range),
  ).length;
  const joined = input.challenges.filter(
    (challenge) => !challenge.seed && (challenge.joined || challenge.mine),
  );
  const active = joined.filter((challenge) => challenge.phase === 'active');
  const myGroups = input.groups.filter(
    (group) => !group.sample && !group.seed && (group.member || group.mine),
  ).length;
  const summary: WeeklyActivity = {
    postsThisWeek: myPosts.length,
    reactionsThisWeek: myPosts.reduce(
      (sum, post) => sum + post.likeCount + post.commentCount, 0),
    meetupsThisWeek,
    activeChallenges: active.length,
    checkedInToday: active.filter((c) => c.checkedInToday).length,
    bestStreak: joined.reduce((best, c) => Math.max(best, c.myStreak), 0),
    myGroups,
    quiet: false,
  };
  summary.quiet = summary.postsThisWeek === 0
    && summary.meetupsThisWeek === 0
    && summary.activeChallenges === 0
    && summary.myGroups === 0;
  return summary;
}

// -------------------------------------------------- explore favorites

export const EXPLORE_FAVORITES_KEY = 'moa-explore-favorites';
export const MAX_FAVORITE_CATEGORIES = 8;
export const MAX_FAVORITE_REGIONS = 8;

export type ExploreFavorites = {
  categories: string[];
  regions: string[];
};

export const EMPTY_FAVORITES: ExploreFavorites = { categories: [], regions: [] };

function sanitizeList(
  value: unknown, allowed: Set<string> | null, cap: number,
): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().slice(0, 40);
    if (!cleaned || seen.has(cleaned)) continue;
    if (allowed && !allowed.has(cleaned)) continue;
    seen.add(cleaned);
    if (seen.size >= cap) break;
  }
  return [...seen];
}

/**
 * Parse device-stored favorites. Category ids are validated against
 * the known list so a stale id from an older build drops out
 * instead of rendering a dead chip. Pure.
 */
export function parseExploreFavorites(
  raw: string | null, knownCategoryIds: readonly string[],
): ExploreFavorites {
  if (!raw) return { categories: [], regions: [] };
  try {
    const parsed = JSON.parse(raw) as { categories?: unknown; regions?: unknown };
    return {
      categories: sanitizeList(
        parsed.categories, new Set(knownCategoryIds), MAX_FAVORITE_CATEGORIES),
      regions: sanitizeList(parsed.regions, null, MAX_FAVORITE_REGIONS),
    };
  } catch {
    return { categories: [], regions: [] };
  }
}

export function serializeExploreFavorites(favorites: ExploreFavorites): string {
  return JSON.stringify(favorites);
}

export type FavoriteToggleResult = {
  favorites: ExploreFavorites;
  /** False when adding was refused because the list is full. */
  changed: boolean;
};

function toggleInList(list: string[], value: string, cap: number) {
  if (list.includes(value)) {
    return { list: list.filter((item) => item !== value), changed: true };
  }
  if (list.length >= cap) return { list, changed: false };
  return { list: [value, ...list], changed: true };
}

export function toggleFavoriteCategory(
  favorites: ExploreFavorites, categoryId: string,
): FavoriteToggleResult {
  const result = toggleInList(
    favorites.categories, categoryId, MAX_FAVORITE_CATEGORIES);
  return {
    favorites: { ...favorites, categories: result.list },
    changed: result.changed,
  };
}

export function toggleFavoriteRegion(
  favorites: ExploreFavorites, region: string,
): FavoriteToggleResult {
  const cleaned = region.trim().slice(0, 40);
  if (!cleaned) return { favorites, changed: false };
  const result = toggleInList(favorites.regions, cleaned, MAX_FAVORITE_REGIONS);
  return {
    favorites: { ...favorites, regions: result.list },
    changed: result.changed,
  };
}

export function hasFavorites(favorites: ExploreFavorites): boolean {
  return favorites.categories.length > 0 || favorites.regions.length > 0;
}

// --------------------------------------------------- compose templates

export type ComposeTemplateId = 'review' | 'question' | 'intro';

export const COMPOSE_TEMPLATE_IDS: ComposeTemplateId[] = [
  'review', 'question', 'intro',
];

export type ApplyTemplateResult = {
  body: string;
  /** False when the template is already in the draft. */
  changed: boolean;
};

/**
 * Apply a template starter to the draft. Empty draft becomes the
 * template; typed text is kept and the template is appended after
 * a blank line, so picking a template never destroys writing.
 * Applying the same template twice is a no-op. Pure.
 */
export function applyComposeTemplate(
  current: string, templateBody: string,
): ApplyTemplateResult {
  // Keep the trailing space after the last prompt ("Best moment: ")
  // so the member can type straight away; only blank lines trim.
  const template = templateBody.replace(/^\n+|\n+$/g, '');
  if (!template.trim()) return { body: current, changed: false };
  if (current.includes(template)) return { body: current, changed: false };
  if (!current.trim()) return { body: template, changed: true };
  return { body: `${current.replace(/\s+$/, '')}\n\n${template}`, changed: true };
}

// ------------------------------------------------------- admin metrics

export type Batch5PostRow = {
  createdAt: string;
  authorId: string | null;
  topics: string[];
};
export type Batch5EventRow = {
  startsAt: string;
  location: string | null;
};

export type Batch5AdminMetrics = {
  /** Posts written in the last 7 days (weekly widget activity). */
  weeklyPosts7d: number | null;
  /** Distinct members who posted in the last 7 days. */
  weeklyActiveAuthors7d: number | null;
  /** Posts (7d) carrying a topic that belongs to an explore category. */
  exploreCategorizedPosts7d: number | null;
  /** Distinct regions among upcoming meetups with a location. */
  exploreRegionsUpcoming: number | null;
  /** Upcoming meetups that name a place (region browsing supply). */
  exploreLocatedMeetupsUpcoming: number | null;
  /** Distinct topics used on posts in the last 7 days. */
  composeTopicsUsed7d: number | null;
};

export const BATCH5_ADMIN_UNAVAILABLE: Batch5AdminMetrics = {
  weeklyPosts7d: null,
  weeklyActiveAuthors7d: null,
  exploreCategorizedPosts7d: null,
  exploreRegionsUpcoming: null,
  exploreLocatedMeetupsUpcoming: null,
  composeTopicsUsed7d: null,
};

const DAY_MS = 24 * 3600_000;

function withinDays(createdAt: string, now: Date, days: number): boolean {
  const at = Date.parse(createdAt);
  return !Number.isNaN(at)
    && at <= now.getTime() && at >= now.getTime() - days * DAY_MS;
}

/**
 * Admin aggregates for the three units. Counts only: no author id,
 * location text, or topic name leaves this function, and device
 * favorites / template picks are never reported. A null input
 * (table unreadable) keeps its metrics null instead of a fake 0.
 * `categoryTopics` is the union of explore category topics. Pure.
 */
export function summarizeBatch5AdminMetrics(input: {
  posts: Batch5PostRow[] | null;
  events: Batch5EventRow[] | null;
  categoryTopics: readonly string[];
  now?: Date;
}): Batch5AdminMetrics {
  const now = input.now ?? new Date();
  const recentPosts = input.posts?.filter(
    (row) => withinDays(row.createdAt, now, 7),
  );
  const categoryTopicSet = new Set(input.categoryTopics);
  const upcoming = input.events?.filter((row) => {
    const at = Date.parse(row.startsAt);
    return !Number.isNaN(at) && at >= now.getTime();
  });
  const located = upcoming?.filter((row) => regionOfLocation(row.location));
  return {
    weeklyPosts7d: recentPosts ? recentPosts.length : null,
    weeklyActiveAuthors7d: recentPosts
      ? new Set(recentPosts.map((row) => row.authorId).filter(Boolean)).size
      : null,
    exploreCategorizedPosts7d: recentPosts
      ? recentPosts.filter(
        (row) => row.topics.some((topic) => categoryTopicSet.has(topic)),
      ).length
      : null,
    exploreRegionsUpcoming: located
      ? new Set(located.map((row) => regionOfLocation(row.location))).size
      : null,
    exploreLocatedMeetupsUpcoming: located ? located.length : null,
    composeTopicsUsed7d: recentPosts
      ? new Set(recentPosts.flatMap((row) => row.topics)).size
      : null,
  };
}
