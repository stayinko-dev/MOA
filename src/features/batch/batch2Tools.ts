/**
 * Batch unit 2 pure helpers: recently viewed (device only), saved
 * collections, and the following activity feed. No new schema and
 * no migration: recent views and custom collections live on the
 * device (never reported to the server or the admin dashboard,
 * like the home layout choices), saved posts come from the
 * existing `saved_posts` rows, and activity merges rows the member
 * can already read about people they follow.
 */

// ------------------------------------------------------ recently viewed

export type RecentKind = 'post' | 'meetup' | 'group';

export type RecentItem = {
  kind: RecentKind;
  id: string;
  title: string;
  detail: string;
  viewedAt: string;
};

export const RECENT_LIMIT = 30;

const RECENT_KINDS: RecentKind[] = ['post', 'meetup', 'group'];

/**
 * Put a freshly viewed item at the front, dropping any older entry
 * for the same target and capping the list. Sample/seed rows are
 * excluded by the caller before recording.
 */
export function recordRecent(
  list: RecentItem[],
  item: RecentItem,
  limit = RECENT_LIMIT,
): RecentItem[] {
  if (!item.id || !item.title.trim()) return list;
  const rest = list.filter(
    (entry) => !(entry.kind === item.kind && entry.id === item.id),
  );
  return [
    { ...item, title: item.title.trim().slice(0, 120), detail: item.detail.slice(0, 80) },
    ...rest,
  ].slice(0, Math.max(0, limit));
}

export function removeRecent(
  list: RecentItem[],
  kind: RecentKind,
  id: string,
): RecentItem[] {
  return list.filter((entry) => !(entry.kind === kind && entry.id === id));
}

export function filterRecent(
  list: RecentItem[],
  kind: RecentKind | 'all',
): RecentItem[] {
  return kind === 'all' ? list : list.filter((entry) => entry.kind === kind);
}

/** Parse the device copy defensively; anything malformed is dropped. */
export function parseRecent(raw: string | null): RecentItem[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const items: RecentItem[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue;
      const row = entry as Record<string, unknown>;
      if (!RECENT_KINDS.includes(row.kind as RecentKind)) continue;
      if (typeof row.id !== 'string' || !row.id) continue;
      if (typeof row.title !== 'string' || !row.title.trim()) continue;
      items.push({
        kind: row.kind as RecentKind,
        id: row.id,
        title: row.title,
        detail: typeof row.detail === 'string' ? row.detail : '',
        viewedAt: typeof row.viewedAt === 'string' ? row.viewedAt : '',
      });
    }
    return items.slice(0, RECENT_LIMIT);
  } catch {
    return [];
  }
}

// ----------------------------------------------------- saved collections

export type SavedPostLike = {
  id: string;
  topics: string[];
  imageUrls: string[];
};

export type SavedCollection = {
  /** 'all' | 'photo' | 'untopiced' | `topic:${topic}` | `custom:${id}` */
  id: string;
  kind: 'all' | 'photo' | 'untopiced' | 'topic' | 'custom';
  /** Topic name or custom collection name; empty for built-ins. */
  name: string;
  postIds: string[];
};

export type CustomCollection = { id: string; name: string };

/** postId -> custom collection id (device copy). */
export type CollectionAssignments = Record<string, string>;

export const CUSTOM_COLLECTION_LIMIT = 12;

/**
 * Collections over the saved list, Instagram-style: everything,
 * photo posts, one per topic actually present, untopiced posts,
 * then the member's own device collections. Empty built-ins (other
 * than "all") are omitted so chips never lead to a dead end; custom
 * collections stay visible even while empty so they can be filled.
 */
export function buildSavedCollections(
  posts: SavedPostLike[],
  custom: CustomCollection[],
  assignments: CollectionAssignments,
): SavedCollection[] {
  const collections: SavedCollection[] = [{
    id: 'all', kind: 'all', name: '', postIds: posts.map((p) => p.id),
  }];
  const photoIds = posts.filter((p) => p.imageUrls.length > 0).map((p) => p.id);
  if (photoIds.length > 0) {
    collections.push({ id: 'photo', kind: 'photo', name: '', postIds: photoIds });
  }
  const byTopic = new Map<string, string[]>();
  for (const post of posts) {
    for (const topic of post.topics) {
      byTopic.set(topic, [...(byTopic.get(topic) ?? []), post.id]);
    }
  }
  for (const topic of [...byTopic.keys()].sort()) {
    collections.push({
      id: `topic:${topic}`, kind: 'topic', name: topic,
      postIds: byTopic.get(topic) ?? [],
    });
  }
  const untopiced = posts.filter((p) => p.topics.length === 0).map((p) => p.id);
  if (untopiced.length > 0 && byTopic.size > 0) {
    collections.push({ id: 'untopiced', kind: 'untopiced', name: '', postIds: untopiced });
  }
  const savedIds = new Set(posts.map((p) => p.id));
  for (const entry of custom) {
    collections.push({
      id: `custom:${entry.id}`,
      kind: 'custom',
      name: entry.name,
      postIds: Object.entries(assignments)
        .filter(([postId, collectionId]) =>
          collectionId === entry.id && savedIds.has(postId))
        .map(([postId]) => postId),
    });
  }
  return collections;
}

/** Add a device collection; duplicate or blank names are refused. */
export function addCustomCollection(
  custom: CustomCollection[],
  name: string,
  id: string,
): CustomCollection[] {
  const trimmed = name.trim().slice(0, 40);
  if (!trimmed || custom.length >= CUSTOM_COLLECTION_LIMIT) return custom;
  if (custom.some((entry) => entry.name.toLowerCase() === trimmed.toLowerCase())) {
    return custom;
  }
  return [...custom, { id, name: trimmed }];
}

/** Assign a saved post to a custom collection (null clears it). */
export function assignToCollection(
  assignments: CollectionAssignments,
  postId: string,
  collectionId: string | null,
): CollectionAssignments {
  const next = { ...assignments };
  if (collectionId) next[postId] = collectionId;
  else delete next[postId];
  return next;
}

/** Parse the device copy of custom collections + assignments. */
export function parseSavedCollections(raw: string | null): {
  custom: CustomCollection[];
  assignments: CollectionAssignments;
} {
  const empty = { custom: [], assignments: {} };
  if (!raw) return empty;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;
    const row = parsed as Record<string, unknown>;
    const custom: CustomCollection[] = [];
    if (Array.isArray(row.custom)) {
      for (const entry of row.custom) {
        if (!entry || typeof entry !== 'object') continue;
        const item = entry as Record<string, unknown>;
        if (typeof item.id === 'string' && item.id
          && typeof item.name === 'string' && item.name.trim()) {
          custom.push({ id: item.id, name: item.name.trim().slice(0, 40) });
        }
      }
    }
    const known = new Set(custom.map((entry) => entry.id));
    const assignments: CollectionAssignments = {};
    if (row.assignments && typeof row.assignments === 'object') {
      for (const [postId, collectionId] of Object.entries(
        row.assignments as Record<string, unknown>,
      )) {
        if (typeof collectionId === 'string' && known.has(collectionId)) {
          assignments[postId] = collectionId;
        }
      }
    }
    return { custom: custom.slice(0, CUSTOM_COLLECTION_LIMIT), assignments };
  } catch {
    return empty;
  }
}

// ---------------------------------------------------- following activity

export type ActivityKind = 'post' | 'meetup' | 'group' | 'challenge';

export type ActivityItem = {
  kind: ActivityKind;
  /** Target id to open (post / meetup / group / challenge). */
  id: string;
  actorId: string;
  actorName: string;
  actorUsername: string;
  title: string;
  at: string;
};

/**
 * Merge activity rows from every readable source into one
 * newest-first feed, deduped per target+actor. Rows with no real
 * timestamp or title never appear.
 */
export function mergeActivity(items: ActivityItem[], limit = 40): ActivityItem[] {
  const seen = new Set<string>();
  return items
    .filter((item) => item.id && item.title.trim()
      && !Number.isNaN(Date.parse(item.at)))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .filter((item) => {
      const key = `${item.kind}:${item.id}:${item.actorId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, Math.max(0, limit));
}

export function filterActivity(
  items: ActivityItem[],
  kind: ActivityKind | 'all',
): ActivityItem[] {
  return kind === 'all' ? items : items.filter((item) => item.kind === kind);
}

// ------------------------------------------------------------ admin side

export type Batch2AdminMetrics = {
  saved7d: number | null;
  distinctSavers: number | null;
  savedWithPhoto: number | null;
  activeFollows: number | null;
  followedPosts7d: number | null;
  followedAuthors7d: number | null;
};

export const BATCH2_ADMIN_UNAVAILABLE: Batch2AdminMetrics = {
  saved7d: null,
  distinctSavers: null,
  savedWithPhoto: null,
  activeFollows: null,
  followedPosts7d: null,
  followedAuthors7d: null,
};

/**
 * Aggregate counts only for saved collections and following
 * activity. Who saved what and who follows whom is never exposed;
 * a null input (rows unreadable) stays null instead of becoming a
 * fake zero. Recently viewed is device-only by design and is not
 * reported here at all.
 */
export function summarizeBatch2AdminMetrics(input: {
  saved: { createdAt: string; userId: string; hasPhoto: boolean }[] | null;
  follows: { followedId: string; status: string }[] | null;
  posts: { createdAt: string; authorId: string }[] | null;
  now?: Date;
}): Batch2AdminMetrics {
  const now = input.now ?? new Date();
  const weekAgo = now.getTime() - 7 * 24 * 3600_000;
  const recent = (value: string) => Date.parse(value) >= weekAgo;
  const activeFollowed = input.follows === null
    ? null
    : new Set(
      input.follows.filter((row) => row.status === 'active')
        .map((row) => row.followedId),
    );
  const followedRecentPosts = activeFollowed === null || input.posts === null
    ? null
    : input.posts.filter(
      (row) => recent(row.createdAt) && activeFollowed.has(row.authorId),
    );
  return {
    saved7d: input.saved === null
      ? null
      : input.saved.filter((row) => recent(row.createdAt)).length,
    distinctSavers: input.saved === null
      ? null
      : new Set(input.saved.map((row) => row.userId)).size,
    savedWithPhoto: input.saved === null
      ? null
      : input.saved.filter((row) => row.hasPhoto).length,
    activeFollows: input.follows === null
      ? null
      : input.follows.filter((row) => row.status === 'active').length,
    followedPosts7d: followedRecentPosts === null
      ? null
      : followedRecentPosts.length,
    followedAuthors7d: followedRecentPosts === null
      ? null
      : new Set(followedRecentPosts.map((row) => row.authorId)).size,
  };
}
