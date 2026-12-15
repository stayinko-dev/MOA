/**
 * Batch unit 11 pure logic, no migration:
 * 1. Feed refresh / new-post badge: diff a freshly fetched feed
 *    against what is on screen. Only other members' real posts
 *    count as "new" — my own post or a sample row never badges.
 * 2. Explore search autocomplete: suggestions from what already
 *    exists on this device / in the app (recent searches, post
 *    topics, explore categories). No search log is created and
 *    no query text leaves the device.
 * 3. Member profile share/report: the share link itself is the
 *    batch-4 profile link; here we only decide which actions a
 *    profile may offer (never report/block myself, share only
 *    with a usable username).
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0.
 */

// --- 1. Feed refresh / new-post badge ----------------------------

export type FeedPostRef = {
  id: string;
  mine: boolean;
  sample: boolean;
};

export type NewFeedPosts = {
  /** Ids in the fetched feed that are not on screen yet. */
  ids: string[];
  count: number;
};

/**
 * Posts in `fetched` that the member has not seen in `current`.
 * My own posts are excluded (I just wrote them) and sample rows
 * are excluded (they are not real activity). Duplicate ids in
 * the fetched list count once.
 */
export function diffNewFeedPosts(
  current: FeedPostRef[],
  fetched: FeedPostRef[],
): NewFeedPosts {
  const seen = new Set(current.map((post) => post.id));
  const ids: string[] = [];
  for (const post of fetched) {
    if (post.mine || post.sample) continue;
    if (seen.has(post.id)) continue;
    seen.add(post.id);
    ids.push(post.id);
  }
  return { ids, count: ids.length };
}

// --- 2. Explore search autocomplete ------------------------------

export type SuggestionKind = 'recent' | 'topic' | 'category';

export type SearchSuggestion = {
  kind: SuggestionKind;
  /** Value applied on pick: search term, topic, or category id. */
  value: string;
  /** Localized label shown in the list. */
  label: string;
};

export type SuggestionPools = {
  recent: string[];
  topics: { value: string; label: string }[];
  categories: { value: string; label: string }[];
};

export const MAX_SUGGESTIONS = 8;

function normalizeTerm(term: string): string {
  return term.trim().toLowerCase().replace(/^[#@]+/, '');
}

/**
 * Autocomplete for the explore search box. Matches the typed
 * text against recent searches (this device only), post topics,
 * and explore categories by label or value. Prefix matches rank
 * before substring matches; within a rank, recent searches come
 * first, then topics, then categories. A suggestion identical
 * to what is already typed is dropped — picking it would change
 * nothing. Empty query yields no suggestions (the recent/popular
 * chips already cover that state).
 */
export function buildSearchSuggestions(
  query: string,
  pools: SuggestionPools,
  limit = MAX_SUGGESTIONS,
): SearchSuggestion[] {
  const needle = normalizeTerm(query);
  if (!needle) return [];
  const candidates: (SearchSuggestion & { rank: number; order: number })[] = [];
  const seen = new Set<string>();
  const consider = (
    kind: SuggestionKind, value: string, label: string, order: number,
  ) => {
    const key = `${kind}:${value.toLowerCase()}`;
    if (seen.has(key)) return;
    const labelNorm = normalizeTerm(label);
    const valueNorm = normalizeTerm(value);
    if (labelNorm === needle || valueNorm === needle) return;
    const rank = labelNorm.startsWith(needle) || valueNorm.startsWith(needle)
      ? 0
      : labelNorm.includes(needle) || valueNorm.includes(needle) ? 1 : -1;
    if (rank < 0) return;
    seen.add(key);
    candidates.push({ kind, value, label, rank, order });
  };
  pools.recent.forEach((term, index) =>
    consider('recent', term, term, index));
  pools.topics.forEach((topic, index) =>
    consider('topic', topic.value, topic.label, 100 + index));
  pools.categories.forEach((category, index) =>
    consider('category', category.value, category.label, 200 + index));
  candidates.sort((a, b) => a.rank - b.rank || a.order - b.order);
  return candidates.slice(0, Math.max(0, limit))
    .map(({ kind, value, label }) => ({ kind, value, label }));
}

// --- 3. Member profile share/report actions ----------------------

export type ProfileActions = {
  canShare: boolean;
  canReport: boolean;
  canBlock: boolean;
  canMessage: boolean;
};

/**
 * Which actions a member profile offers. Sharing needs a usable
 * username (the link carries ?member=<username>); reporting,
 * blocking, and messaging never apply to my own profile.
 */
export function profileActions(input: {
  isMe: boolean;
  shareableUsername: boolean;
  hasMessageHandler: boolean;
}): ProfileActions {
  return {
    canShare: input.shareableUsername,
    canReport: !input.isMe,
    canBlock: !input.isMe,
    canMessage: !input.isMe && input.hasMessageHandler,
  };
}

// --- Admin aggregates --------------------------------------------

export type Batch11AdminMetrics = {
  /** Posts created in the last hour (feed freshness). */
  feedPosts1h: number | null;
  /** Distinct authors in the last 24 hours. */
  feedAuthors24h: number | null;
  /** Distinct topics on posts from the last 7 days — the pool
   *  autocomplete can actually suggest from real activity. */
  autocompleteTopics7d: number | null;
  /** Explore categories with at least one used topic (7 days). */
  autocompleteCategories7d: number | null;
  /** Open/reviewing reports against member profiles. */
  profileReportsOpen: number | null;
  /** Profile reports filed in the last 30 days. */
  profileReports30d: number | null;
};

export const BATCH11_ADMIN_UNAVAILABLE: Batch11AdminMetrics = {
  feedPosts1h: null,
  feedAuthors24h: null,
  autocompleteTopics7d: null,
  autocompleteCategories7d: null,
  profileReportsOpen: null,
  profileReports30d: null,
};

export type Batch11AdminInput = {
  /** Posts from the last 24 hours, or null when unreadable. */
  posts24h: { userId: string; createdAt: string }[] | null;
  /** Topic values on posts from the last 7 days, or null. */
  topics7d: string[] | null;
  categories: { id: string; topics: string[] }[];
  /** Reports with target_type='profile', or null. */
  profileReports: { status: string; createdAt: string }[] | null;
  now?: Date;
};

const HOUR_MS = 3600_000;
const DAY_MS = 24 * HOUR_MS;

export function summarizeBatch11AdminMetrics(
  input: Batch11AdminInput,
): Batch11AdminMetrics {
  const now = (input.now ?? new Date()).getTime();

  let feedPosts1h: number | null = null;
  let feedAuthors24h: number | null = null;
  if (input.posts24h) {
    feedPosts1h = input.posts24h.filter((post) => {
      const at = Date.parse(post.createdAt);
      return !Number.isNaN(at) && at >= now - HOUR_MS && at <= now;
    }).length;
    feedAuthors24h = new Set(
      input.posts24h.map((post) => post.userId).filter(Boolean),
    ).size;
  }

  let autocompleteTopics7d: number | null = null;
  let autocompleteCategories7d: number | null = null;
  if (input.topics7d) {
    const used = new Set(input.topics7d.filter(Boolean));
    autocompleteTopics7d = used.size;
    autocompleteCategories7d = input.categories.filter((category) =>
      category.topics.some((topic) => used.has(topic))).length;
  }

  let profileReportsOpen: number | null = null;
  let profileReports30d: number | null = null;
  if (input.profileReports) {
    profileReportsOpen = input.profileReports.filter((report) =>
      report.status === 'open' || report.status === 'reviewing').length;
    profileReports30d = input.profileReports.filter((report) => {
      const at = Date.parse(report.createdAt);
      return !Number.isNaN(at) && at >= now - 30 * DAY_MS && at <= now;
    }).length;
  }

  return {
    feedPosts1h,
    feedAuthors24h,
    autocompleteTopics7d,
    autocompleteCategories7d,
    profileReportsOpen,
    profileReports30d,
  };
}
