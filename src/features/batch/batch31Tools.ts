/**
 * Batch unit 31 pure logic, no migration:
 * 1. Meetup weather guidance without any weather API key:
 *    MOAFANS never invents a forecast. The panel links out to
 *    public weather searches for the meetup place and says
 *    how far ahead a forecast is worth checking, based only
 *    on the real start time. No temperature, rain chance,
 *    or condition is ever shown as if MOAFANS knew it.
 * 2. Supplies list sharing: the host picks preset items
 *    and/or adds their own, and posts the list through the
 *    existing announcement flow with a stable marker line.
 *    Members read the newest marked announcement back as a
 *    checklist and tick items on this device only.
 * 3. Group rules templates: managers pick a template, edit
 *    the lines, and post through the same announcement
 *    flow with its own marker; members see the newest
 *    marked announcement as the group rules. Posting is
 *    always a human tap — nothing auto-posts.
 * Admin aggregates are counts only (upcoming meetups that
 * can be weather-checked, supplies/rules announcements);
 * a null input keeps its metrics null instead of a fake 0.
 */

const DAY_MS = 24 * 3600_000;

export const SUPPLIES_MARKER = '#MOASupplies';
export const RULES_MARKER = '#MOARules';
export const MAX_SUPPLY_ITEMS = 20;
export const MAX_RULE_LINES = 12;

// --- 1. Weather guidance (links only, no fake forecast) ----------

export type WeatherTier = 'past' | 'today' | 'soon' | 'week' | 'far';

export type WeatherGuidance = {
  tier: WeatherTier;
  /** Whole days until the meetup starts (negative when past). */
  daysUntil: number;
  /** Place text used for the search, null when not set. */
  place: string | null;
  /** External search links; empty when there is no place. */
  links: { key: 'naver' | 'google' | 'kma'; url: string }[];
};

export function weatherGuidance(input: {
  startsAt: string;
  location: string | null;
  now?: Date;
}): WeatherGuidance {
  const now = input.now ?? new Date();
  const startMs = Date.parse(input.startsAt);
  const daysUntil = Number.isNaN(startMs)
    ? 0
    : Math.floor((startMs - now.getTime()) / DAY_MS);
  const tier: WeatherTier = Number.isNaN(startMs) || startMs < now.getTime()
    ? 'past'
    : daysUntil <= 0 ? 'today'
      : daysUntil <= 2 ? 'soon'
        : daysUntil <= 7 ? 'week' : 'far';
  const place = input.location?.trim() ? input.location.trim() : null;
  const links: WeatherGuidance['links'] = [];
  if (place && tier !== 'past') {
    const query = encodeURIComponent(`${place} 날씨`);
    links.push(
      { key: 'naver', url: `https://search.naver.com/search.naver?query=${query}` },
      { key: 'google', url: `https://www.google.com/search?q=${query}` },
      // KMA has no place search URL without coordinates; link
      // the official forecast home and say so in the copy.
      { key: 'kma', url: 'https://www.weather.go.kr/w/index.do' },
    );
  }
  return { tier, daysUntil, place, links };
}

// --- 2. Supplies list --------------------------------------------

export const SUPPLY_PRESET_IDS = [
  'water', 'snack', 'mat', 'towel', 'umbrella', 'charger',
  'notebook', 'nameTag', 'cash', 'comfortableShoes',
] as const;
export type SupplyPresetId = typeof SUPPLY_PRESET_IDS[number];

/** Trim, drop empties, dedupe case-insensitively, cap the list. */
export function normalizeSupplyItems(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of items) {
    const item = raw.trim().replace(/\s+/g, ' ').slice(0, 60);
    if (!item) continue;
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
    if (result.length >= MAX_SUPPLY_ITEMS) break;
  }
  return result;
}

export function buildSuppliesAnnouncement(
  title: string,
  items: string[],
): string | null {
  const list = normalizeSupplyItems(items);
  if (list.length === 0) return null;
  return [
    title,
    ...list.map((item) => `- ${item}`),
    SUPPLIES_MARKER,
  ].join('\n');
}

/**
 * Items from a marked announcement body, or null when the
 * body is not a supplies announcement. Bullet lines only;
 * the title and marker lines are not items.
 */
export function parseSuppliesAnnouncement(body: string): string[] | null {
  if (!body.includes(SUPPLIES_MARKER)) return null;
  const items = body.split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('- '))
    .map((line) => line.slice(2));
  const list = normalizeSupplyItems(items);
  return list.length > 0 ? list : null;
}

export type MarkedPost = { body: string; createdAt: string };

/** Newest supplies list among announcement bodies, if any. */
export function latestSupplies(
  posts: MarkedPost[] | null,
): { items: string[]; postedAt: string } | null {
  if (!posts) return null;
  const sorted = [...posts]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  for (const post of sorted) {
    const items = parseSuppliesAnnouncement(post.body);
    if (items) return { items, postedAt: post.createdAt };
  }
  return null;
}

/** Device-only tick state, keyed by meetup + posted stamp. */
export function suppliesTickKey(meetupId: string, postedAt: string): string {
  return `moa-batch31-supplies-${meetupId}-${postedAt}`;
}

export function parseTickedItems(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return normalizeSupplyItems(
      parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return [];
  }
}

// --- 3. Group rules templates ------------------------------------

export const RULE_TEMPLATE_IDS = [
  'basic', 'meetupEtiquette', 'photoPrivacy', 'noShow',
] as const;
export type RuleTemplateId = typeof RULE_TEMPLATE_IDS[number];

export function normalizeRuleLines(lines: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of lines) {
    const line = raw.trim().replace(/\s+/g, ' ').slice(0, 200);
    if (!line) continue;
    const key = line.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(line);
    if (result.length >= MAX_RULE_LINES) break;
  }
  return result;
}

export function buildRulesAnnouncement(
  title: string,
  lines: string[],
): string | null {
  const list = normalizeRuleLines(lines);
  if (list.length === 0) return null;
  return [
    title,
    ...list.map((line, index) => `${index + 1}. ${line}`),
    RULES_MARKER,
  ].join('\n');
}

export function parseRulesAnnouncement(body: string): string[] | null {
  if (!body.includes(RULES_MARKER)) return null;
  const lines = body.split('\n')
    .map((line) => line.trim())
    .filter((line) => /^\d+\.\s+/.test(line))
    .map((line) => line.replace(/^\d+\.\s+/, ''));
  const list = normalizeRuleLines(lines);
  return list.length > 0 ? list : null;
}

export function latestRules(
  posts: MarkedPost[] | null,
): { lines: string[]; postedAt: string } | null {
  if (!posts) return null;
  const sorted = [...posts]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  for (const post of sorted) {
    const lines = parseRulesAnnouncement(post.body);
    if (lines) return { lines, postedAt: post.createdAt };
  }
  return null;
}

// --- Admin aggregates --------------------------------------------

export type Batch31AdminMetrics = {
  /** Upcoming real meetups with a place to weather-check. */
  weatherCheckableUpcoming: number | null;
  /** Of those, starting within 7 days. */
  weatherCheckableWithin7d: number | null;
  /** Upcoming real meetups with no place set. */
  upcomingWithoutPlace: number | null;
  /** Supplies announcements in the last 90 days. */
  suppliesAnnouncements90d: number | null;
  /** Communities that posted supplies in 90 days. */
  communitiesWithSupplies90d: number | null;
  /** Rules announcements in the last 90 days. */
  rulesAnnouncements90d: number | null;
  /** Communities that posted rules in 90 days. */
  communitiesWithRules90d: number | null;
};

export const BATCH31_ADMIN_UNAVAILABLE: Batch31AdminMetrics = {
  weatherCheckableUpcoming: null,
  weatherCheckableWithin7d: null,
  upcomingWithoutPlace: null,
  suppliesAnnouncements90d: null,
  communitiesWithSupplies90d: null,
  rulesAnnouncements90d: null,
  communitiesWithRules90d: null,
};

export type Batch31AdminInput = {
  /** Upcoming events admin can read, or null. Seed rows are
   *  excluded by the caller when is_seed is readable. */
  upcomingEvents: { startsAt: string; location: string | null }[] | null;
  /** Community post bodies from the last 90 days, or null
   *  when the table cannot be read. Only marker presence is
   *  counted; bodies never leave this summary. */
  recentPosts90d: { communityId: string; body: string }[] | null;
  now?: Date;
};

export function summarizeBatch31AdminMetrics(
  input: Batch31AdminInput,
): Batch31AdminMetrics {
  const nowMs = (input.now ?? new Date()).getTime();

  let weatherCheckableUpcoming: number | null = null;
  let weatherCheckableWithin7d: number | null = null;
  let upcomingWithoutPlace: number | null = null;
  if (input.upcomingEvents) {
    const upcoming = input.upcomingEvents.filter((event) => {
      const at = Date.parse(event.startsAt);
      return !Number.isNaN(at) && at >= nowMs;
    });
    const withPlace = upcoming
      .filter((event) => event.location?.trim());
    weatherCheckableUpcoming = withPlace.length;
    weatherCheckableWithin7d = withPlace.filter((event) =>
      Date.parse(event.startsAt) <= nowMs + 7 * DAY_MS).length;
    upcomingWithoutPlace = upcoming.length - withPlace.length;
  }

  let suppliesAnnouncements90d: number | null = null;
  let communitiesWithSupplies90d: number | null = null;
  let rulesAnnouncements90d: number | null = null;
  let communitiesWithRules90d: number | null = null;
  if (input.recentPosts90d) {
    const supplies = input.recentPosts90d
      .filter((post) => post.body.includes(SUPPLIES_MARKER));
    const rules = input.recentPosts90d
      .filter((post) => post.body.includes(RULES_MARKER));
    suppliesAnnouncements90d = supplies.length;
    communitiesWithSupplies90d =
      new Set(supplies.map((post) => post.communityId)).size;
    rulesAnnouncements90d = rules.length;
    communitiesWithRules90d =
      new Set(rules.map((post) => post.communityId)).size;
  }

  return {
    weatherCheckableUpcoming,
    weatherCheckableWithin7d,
    upcomingWithoutPlace,
    suppliesAnnouncements90d,
    communitiesWithSupplies90d,
    rulesAnnouncements90d,
    communitiesWithRules90d,
  };
}
