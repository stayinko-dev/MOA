/**
 * Batch unit 45 pure logic, no migration:
 * 1. Shorts watch history / continue watching: there is no
 *    watch-history table, so history lives on this device
 *    only (id, last position, duration). Sample entries are
 *    never recorded, finished videos (>90%) are not offered
 *    as a resume point, and nothing is reported anywhere.
 * 2. Recent searches, strengthened: entries gain a pinned
 *    flag and a timestamp, still device-only. The old plain
 *    string array migrates in place. Pinned terms survive
 *    the cap and "clear recent"; search text is never sent
 *    to the server or the admin dashboard.
 * 3. Community overview custom order: a device-only sort
 *    preference (recommended / mine first / popular first /
 *    fresh first) that only reorders the existing overview
 *    sections. No section content changes.
 * Admin aggregates are supply counts only (new Shorts,
 * searchable topics, overview supply); a null input keeps
 * its metrics null instead of a fake 0. Watch history,
 * search terms, and the chosen overview order are never
 * reported.
 */

// --- 1. Shorts watch history (device only) --------------------------

export const SHORTS_HISTORY_KEY = 'moa-shorts-history-v1';
export const MAX_SHORTS_HISTORY = 30;
/** Past this fraction the video counts as finished. */
export const SHORTS_FINISHED_RATIO = 0.9;

export type ShortWatchEntry = {
  id: string;
  /** Epoch ms of the last watch on this device. */
  watchedAt: number;
  /** Last playback position in seconds (0 when unknown). */
  positionSec: number;
  /** Video duration in seconds (0 when unknown). */
  durationSec: number;
};

function cleanEntry(value: unknown): ShortWatchEntry | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const id = typeof row.id === 'string' ? row.id.trim() : '';
  if (!id || id.startsWith('sample-')) return null;
  const num = (v: unknown) => (
    typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0
  );
  return {
    id,
    watchedAt: num(row.watchedAt),
    positionSec: num(row.positionSec),
    durationSec: num(row.durationSec),
  };
}

export function parseShortsHistory(raw: string | null): ShortWatchEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const entries: ShortWatchEntry[] = [];
    for (const item of parsed) {
      const entry = cleanEntry(item);
      if (!entry || seen.has(entry.id)) continue;
      seen.add(entry.id);
      entries.push(entry);
      if (entries.length >= MAX_SHORTS_HISTORY) break;
    }
    return entries;
  } catch {
    return [];
  }
}

export function serializeShortsHistory(
  entries: ShortWatchEntry[],
): string {
  return JSON.stringify(entries.slice(0, MAX_SHORTS_HISTORY));
}

/**
 * Record (or refresh) one watch. The newest watch moves to the
 * front; a known position/duration is kept when the new event
 * does not carry one (e.g. the card merely became visible).
 */
export function recordShortWatch(
  entries: ShortWatchEntry[],
  watch: {
    id: string;
    watchedAt: number;
    positionSec?: number;
    durationSec?: number;
  },
): ShortWatchEntry[] {
  const id = watch.id.trim();
  if (!id || id.startsWith('sample-')) return entries;
  const previous = entries.find((entry) => entry.id === id);
  const next: ShortWatchEntry = {
    id,
    watchedAt: watch.watchedAt > 0 ? watch.watchedAt : Date.now(),
    positionSec: watch.positionSec && watch.positionSec > 0
      ? watch.positionSec : previous?.positionSec ?? 0,
    durationSec: watch.durationSec && watch.durationSec > 0
      ? watch.durationSec : previous?.durationSec ?? 0,
  };
  return [next, ...entries.filter((entry) => entry.id !== id)]
    .slice(0, MAX_SHORTS_HISTORY);
}

/** 0-100 watched share, or null when duration is unknown. */
export function shortProgressPercent(
  entry: ShortWatchEntry,
): number | null {
  if (entry.durationSec <= 0) return null;
  const ratio = Math.min(entry.positionSec / entry.durationSec, 1);
  return Math.round(ratio * 100);
}

export function isShortFinished(entry: ShortWatchEntry): boolean {
  return entry.durationSec > 0
    && entry.positionSec / entry.durationSec >= SHORTS_FINISHED_RATIO;
}

/**
 * Where "continue watching" should land: the most recent
 * unfinished Short that is still in the feed. Finished or
 * vanished entries are skipped, never guessed.
 */
export function shortsResumeTarget(
  entries: ShortWatchEntry[],
  availableIds: string[],
): ShortWatchEntry | null {
  const available = new Set(availableIds);
  return entries.find(
    (entry) => available.has(entry.id) && !isShortFinished(entry),
  ) ?? null;
}

/** History entries that still exist in the loaded feed. */
export function visibleShortsHistory(
  entries: ShortWatchEntry[],
  availableIds: string[],
): ShortWatchEntry[] {
  const available = new Set(availableIds);
  return entries.filter((entry) => available.has(entry.id));
}

// --- 2. Recent searches (device only) -------------------------------

export const MAX_RECENT_SEARCHES = 12;
export const MAX_PINNED_SEARCHES = 5;

export type RecentSearchEntry = {
  term: string;
  /** Epoch ms; 0 for entries migrated from the old format. */
  at: number;
  pinned: boolean;
};

function sortRecentEntries(
  entries: RecentSearchEntry[],
): RecentSearchEntry[] {
  return [...entries].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.at - a.at;
  });
}

function capRecentEntries(
  entries: RecentSearchEntry[],
): RecentSearchEntry[] {
  const sorted = sortRecentEntries(entries);
  const pinned = sorted.filter((entry) => entry.pinned)
    .slice(0, MAX_PINNED_SEARCHES);
  const rest = sorted.filter((entry) => !entry.pinned)
    .slice(0, Math.max(MAX_RECENT_SEARCHES - pinned.length, 0));
  return sortRecentEntries([...pinned, ...rest]);
}

/**
 * Parses both formats: the old plain string array (migrated
 * with at=0, unpinned, original order kept) and the new entry
 * objects. Junk is dropped, duplicates collapse case-insensitively.
 */
export function parseRecentSearchEntries(
  raw: string | null,
): RecentSearchEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const entries: RecentSearchEntry[] = [];
    parsed.forEach((item, index) => {
      let entry: RecentSearchEntry | null = null;
      if (typeof item === 'string') {
        const term = item.trim().slice(0, 80);
        // Preserve old order: earlier = more recent.
        if (term) entry = { term, at: parsed.length - index, pinned: false };
      } else if (item && typeof item === 'object') {
        const row = item as Record<string, unknown>;
        const term = typeof row.term === 'string'
          ? row.term.trim().slice(0, 80) : '';
        if (term) {
          entry = {
            term,
            at: typeof row.at === 'number' && Number.isFinite(row.at)
              && row.at > 0 ? row.at : 0,
            pinned: row.pinned === true,
          };
        }
      }
      if (!entry) return;
      const key = entry.term.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      entries.push(entry);
    });
    return capRecentEntries(entries);
  } catch {
    return [];
  }
}

export function serializeRecentSearchEntries(
  entries: RecentSearchEntry[],
): string {
  return JSON.stringify(capRecentEntries(entries));
}

export function addRecentSearchEntry(
  entries: RecentSearchEntry[],
  term: string,
  at: number,
): RecentSearchEntry[] {
  const clean = term.trim().slice(0, 80);
  if (!clean) return entries;
  const previous = entries.find(
    (entry) => entry.term.toLowerCase() === clean.toLowerCase(),
  );
  const next: RecentSearchEntry = {
    term: clean,
    at: at > 0 ? at : Date.now(),
    pinned: previous?.pinned ?? false,
  };
  return capRecentEntries([
    next,
    ...entries.filter(
      (entry) => entry.term.toLowerCase() !== clean.toLowerCase(),
    ),
  ]);
}

/**
 * Pin/unpin one term. Pinning past the cap is refused
 * (changed=false) instead of silently dropping another pin.
 */
export function togglePinnedSearch(
  entries: RecentSearchEntry[],
  term: string,
): { entries: RecentSearchEntry[]; changed: boolean } {
  const key = term.trim().toLowerCase();
  const target = entries.find(
    (entry) => entry.term.toLowerCase() === key,
  );
  if (!target) return { entries, changed: false };
  if (!target.pinned
    && entries.filter((entry) => entry.pinned).length
      >= MAX_PINNED_SEARCHES) {
    return { entries, changed: false };
  }
  return {
    entries: capRecentEntries(entries.map((entry) => (
      entry.term.toLowerCase() === key
        ? { ...entry, pinned: !entry.pinned }
        : entry
    ))),
    changed: true,
  };
}

export function removeRecentSearchEntry(
  entries: RecentSearchEntry[],
  term: string,
): RecentSearchEntry[] {
  const key = term.trim().toLowerCase();
  return entries.filter(
    (entry) => entry.term.toLowerCase() !== key,
  );
}

/** "Clear recent" keeps pinned terms; they are deliberate. */
export function clearUnpinnedSearches(
  entries: RecentSearchEntry[],
): RecentSearchEntry[] {
  return entries.filter((entry) => entry.pinned);
}

// --- 3. Community overview order (device only) ----------------------

export const OVERVIEW_SORT_KEY = 'moa-overview-sort-v1';

export type OverviewSortMode =
  | 'recommended' | 'mine' | 'popular' | 'fresh';

export type OverviewSectionKey =
  | 'weekly' | 'myGroups' | 'myMeetups' | 'popular' | 'newGroups';

export const OVERVIEW_SORT_MODES: OverviewSortMode[] = [
  'recommended', 'mine', 'popular', 'fresh',
];

const OVERVIEW_ORDERS: Record<OverviewSortMode, OverviewSectionKey[]> = {
  recommended: ['weekly', 'myGroups', 'myMeetups', 'popular', 'newGroups'],
  mine: ['myGroups', 'myMeetups', 'weekly', 'newGroups', 'popular'],
  popular: ['popular', 'weekly', 'newGroups', 'myGroups', 'myMeetups'],
  fresh: ['newGroups', 'weekly', 'popular', 'myMeetups', 'myGroups'],
};

export function parseOverviewSort(
  raw: string | null,
): OverviewSortMode {
  return OVERVIEW_SORT_MODES.includes(raw as OverviewSortMode)
    ? raw as OverviewSortMode
    : 'recommended';
}

export function orderOverviewSections(
  mode: OverviewSortMode,
): OverviewSectionKey[] {
  return [...OVERVIEW_ORDERS[mode]];
}

/** CSS flex order per section for the chosen mode. */
export function overviewSectionOrder(
  mode: OverviewSortMode,
): Record<OverviewSectionKey, number> {
  const order = {} as Record<OverviewSectionKey, number>;
  OVERVIEW_ORDERS[mode].forEach((key, index) => {
    order[key] = index + 1;
  });
  return order;
}

// --- Admin aggregates ------------------------------------------------

export type Batch45AdminMetrics = {
  shortsNew7d: number | null;
  shortsAuthors7d: number | null;
  shortsEngagement7d: number | null;
  searchTopics30d: number | null;
  searchTopicPosts30d: number | null;
  searchTopicAuthors30d: number | null;
  overviewGroups30d: number | null;
  overviewMeetupsUpcoming: number | null;
  overviewPosts7d: number | null;
};

export const BATCH45_ADMIN_UNAVAILABLE: Batch45AdminMetrics = {
  shortsNew7d: null,
  shortsAuthors7d: null,
  shortsEngagement7d: null,
  searchTopics30d: null,
  searchTopicPosts30d: null,
  searchTopicAuthors30d: null,
  overviewGroups30d: null,
  overviewMeetupsUpcoming: null,
  overviewPosts7d: null,
};

export type Batch45VideoPostRow = {
  id: string;
  authorId: string | null;
  createdAt: string;
  likeCount: number;
  commentCount: number;
};

export type Batch45TopicRow = {
  topic: string;
  postId: string;
  authorId: string | null;
  createdAt: string;
};

export function summarizeBatch45AdminMetrics(input: {
  videoPosts: Batch45VideoPostRow[] | null;
  topicRows: Batch45TopicRow[] | null;
  groups: { createdAt: string }[] | null;
  meetups: { startsAt: string }[] | null;
  posts: { createdAt: string }[] | null;
  now?: Date;
}): Batch45AdminMetrics {
  const now = input.now ?? new Date();
  const since7d = now.getTime() - 7 * 86_400_000;
  const since30d = now.getTime() - 30 * 86_400_000;
  const at = (value: string) => new Date(value).getTime();

  let shortsNew7d: number | null = null;
  let shortsAuthors7d: number | null = null;
  let shortsEngagement7d: number | null = null;
  if (input.videoPosts) {
    const seen = new Set<string>();
    const recent = input.videoPosts.filter((row) => {
      if (!row.id || seen.has(row.id)) return false;
      seen.add(row.id);
      const time = at(row.createdAt);
      return Number.isFinite(time) && time >= since7d
        && time <= now.getTime();
    });
    shortsNew7d = recent.length;
    shortsAuthors7d = new Set(
      recent.map((row) => row.authorId).filter(Boolean),
    ).size;
    shortsEngagement7d = recent.reduce(
      (sum, row) => sum + Math.max(row.likeCount, 0)
        + Math.max(row.commentCount, 0),
      0,
    );
  }

  let searchTopics30d: number | null = null;
  let searchTopicPosts30d: number | null = null;
  let searchTopicAuthors30d: number | null = null;
  if (input.topicRows) {
    const recent = input.topicRows.filter((row) => {
      const time = at(row.createdAt);
      return row.topic.trim() && Number.isFinite(time)
        && time >= since30d && time <= now.getTime();
    });
    searchTopics30d = new Set(
      recent.map((row) => row.topic.trim().toLowerCase()),
    ).size;
    searchTopicPosts30d = new Set(
      recent.map((row) => row.postId).filter(Boolean),
    ).size;
    searchTopicAuthors30d = new Set(
      recent.map((row) => row.authorId).filter(Boolean),
    ).size;
  }

  const overviewGroups30d = input.groups === null ? null
    : input.groups.filter((row) => {
      const time = at(row.createdAt);
      return Number.isFinite(time) && time >= since30d
        && time <= now.getTime();
    }).length;
  const overviewMeetupsUpcoming = input.meetups === null ? null
    : input.meetups.filter((row) => {
      const time = at(row.startsAt);
      return Number.isFinite(time) && time >= now.getTime();
    }).length;
  const overviewPosts7d = input.posts === null ? null
    : input.posts.filter((row) => {
      const time = at(row.createdAt);
      return Number.isFinite(time) && time >= since7d
        && time <= now.getTime();
    }).length;

  return {
    shortsNew7d,
    shortsAuthors7d,
    shortsEngagement7d,
    searchTopics30d,
    searchTopicPosts30d,
    searchTopicAuthors30d,
    overviewGroups30d,
    overviewMeetupsUpcoming,
    overviewPosts7d,
  };
}
