/**
 * Group detail upgrade: board categories, member search/grouping, the
 * recent-activity summary, the photo gallery, and admin group-detail
 * metrics.
 *
 * Pure helpers stay free of Supabase so every rule unit-tests directly.
 * Board category + photo columns arrive with
 * 20261215_group_detail_unit.sql; until that migration is applied the
 * API reads every board post as category 'general' with no photo and
 * writes that ask for a category/photo fail with
 * 'group-detail-unavailable', so the screen shows an honest "opens
 * after the database update" note instead of silently dropping them.
 * Member search, activity summary, and the cover-photo gallery work
 * on the existing schema.
 */

export const BOARD_CATEGORIES = ['general', 'question', 'review', 'photo'] as const;

export type BoardCategory = (typeof BOARD_CATEGORIES)[number];

export type BoardCategoryFilter = 'all' | BoardCategory;

/** Unknown / pre-migration values read as a plain general post. */
export function normalizeBoardCategory(value: unknown): BoardCategory {
  return (BOARD_CATEGORIES as readonly string[]).includes(value as string)
    ? (value as BoardCategory)
    : 'general';
}

export type CategorizedPost = {
  kind: 'post' | 'announcement';
  category?: BoardCategory | string | null;
  photoUrl?: string | null;
  createdAt: string;
};

/** Board posts for one category chip; announcements never appear here. */
export function filterBoardPosts<T extends CategorizedPost>(
  posts: T[], filter: BoardCategoryFilter,
): T[] {
  return posts.filter((post) => post.kind !== 'announcement'
    && (filter === 'all' || normalizeBoardCategory(post.category) === filter));
}

/** Count per category for the filter chips (board posts only). */
export function boardCategoryCounts(
  posts: CategorizedPost[],
): Record<BoardCategory, number> {
  const counts: Record<BoardCategory, number> = {
    general: 0, question: 0, review: 0, photo: 0,
  };
  for (const post of posts) {
    if (post.kind === 'announcement') continue;
    counts[normalizeBoardCategory(post.category)] += 1;
  }
  return counts;
}

// ------------------------------------------------------------ members

export type SearchableMember = {
  displayName: string;
  username: string;
  role: 'host' | 'moderator' | 'member';
  status: 'pending' | 'active' | 'rejected';
  joinedAt?: string | null;
};

/** Name / @username search, case-insensitive; blank keeps everyone. */
export function searchMembers<T extends SearchableMember>(
  members: T[], query: string,
): T[] {
  const term = query.trim().toLowerCase().replace(/^@/, '');
  if (!term) return members;
  return members.filter((member) =>
    member.displayName.toLowerCase().includes(term)
    || member.username.toLowerCase().includes(term));
}

export type MemberGroups<T> = {
  hosts: T[];
  moderators: T[];
  members: T[];
  pending: T[];
};

/**
 * Facebook-group roster order: host, moderators, members (each by join
 * date, oldest first), with join requests kept apart so managers can
 * act on them. Rejected rows never show.
 */
export function groupMembers<T extends SearchableMember>(
  members: T[],
): MemberGroups<T> {
  const byJoined = (a: T, b: T) =>
    (a.joinedAt ?? '').localeCompare(b.joinedAt ?? '');
  const active = members.filter((m) => m.status === 'active');
  return {
    hosts: active.filter((m) => m.role === 'host').sort(byJoined),
    moderators: active.filter((m) => m.role === 'moderator').sort(byJoined),
    members: active.filter((m) => m.role === 'member').sort(byJoined),
    pending: members.filter((m) => m.status === 'pending').sort(byJoined),
  };
}

// ------------------------------------------------------- activity summary

export type GroupActivitySummary = {
  /** Board posts + announcements in the last 7 days. */
  recentPosts: number;
  /** Members who joined in the last 30 days. */
  newMembers30d: number;
  upcomingMeetups: number;
  pastMeetups: number;
  photoPosts: number;
  /** Newest board/announcement/meetup/member timestamp, if any. */
  latestActivityAt: string | null;
  nextMeetupAt: string | null;
};

const DAY_MS = 86_400_000;

function withinDays(value: string | null | undefined, days: number, now: number): boolean {
  if (!value) return false;
  const time = new Date(value).getTime();
  return Number.isFinite(time) && time >= now - days * DAY_MS && time <= now;
}

/**
 * Recent-activity summary derived only from rows already loaded for
 * the detail screen, so it never disagrees with the lists below it
 * and never invents activity for a quiet group.
 */
export function summarizeGroupActivity(input: {
  members: SearchableMember[];
  meetups: { startsAt: string; past: boolean }[];
  posts: CategorizedPost[];
  now?: number;
}): GroupActivitySummary {
  const now = input.now ?? Date.now();
  const upcoming = input.meetups.filter((m) => !m.past)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const stamps = [
    ...input.posts.map((p) => p.createdAt),
    ...input.members.map((m) => m.joinedAt ?? ''),
    ...input.meetups.filter((m) => m.past).map((m) => m.startsAt),
  ].filter((value) => value && new Date(value).getTime() <= now);
  return {
    recentPosts: input.posts.filter((p) => withinDays(p.createdAt, 7, now)).length,
    newMembers30d: input.members
      .filter((m) => m.status === 'active' && withinDays(m.joinedAt, 30, now)).length,
    upcomingMeetups: upcoming.length,
    pastMeetups: input.meetups.filter((m) => m.past).length,
    photoPosts: input.posts.filter((p) => !!p.photoUrl).length,
    latestActivityAt: stamps.length > 0 ? stamps.sort().at(-1) ?? null : null,
    nextMeetupAt: upcoming[0]?.startsAt ?? null,
  };
}

// ------------------------------------------------------------ gallery

export type GalleryPhoto<T> = {
  post: T;
  photoUrl: string;
};

/** Board/announcement photos newest first, for the gallery grid. */
export function galleryPhotos<T extends CategorizedPost>(posts: T[]): GalleryPhoto<T>[] {
  return posts
    .filter((post): post is T & { photoUrl: string } => !!post.photoUrl)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((post) => ({ post, photoUrl: post.photoUrl }));
}

// ---------------------------------------------------------- admin metrics

export type GroupDetailMetrics = {
  /** Non-archived groups with a post, new member, or meetup in 30 days. */
  activeGroups30d: number;
  /** Board posts with a non-general category; null until the migration. */
  categorizedPosts: number | null;
  /** Board posts with a photo; null until the migration. */
  photoPosts: number | null;
  pendingJoinRequests: number;
  /** Groups with at least one upcoming meetup. */
  groupsWithUpcoming: number;
};

/**
 * Admin group-detail metrics from real community / member / post /
 * event rows. The caller returns nulls instead when a core table
 * cannot be read; categorized/photo volume passes through as null
 * before the detail migration (never a fake zero).
 */
export function summarizeGroupDetailMetrics(input: {
  communities: { id: string; status?: string | null }[];
  members: { communityId: string; status: string; createdAt: string }[];
  posts: { communityId: string; createdAt: string }[];
  events: { communityId: string; startsAt: string }[];
  categorizedPosts: number | null;
  photoPosts: number | null;
  now?: number;
}): GroupDetailMetrics {
  const now = input.now ?? Date.now();
  const liveIds = new Set(
    input.communities.filter((c) => c.status !== 'archived').map((c) => c.id),
  );
  const active = new Set<string>();
  const mark = (communityId: string, at: string) => {
    if (liveIds.has(communityId) && withinDays(at, 30, now)) active.add(communityId);
  };
  input.posts.forEach((p) => mark(p.communityId, p.createdAt));
  input.members.forEach((m) => {
    if (m.status === 'active') mark(m.communityId, m.createdAt);
  });
  const upcomingGroups = new Set<string>();
  input.events.forEach((event) => {
    const time = new Date(event.startsAt).getTime();
    if (time >= now) {
      if (liveIds.has(event.communityId)) upcomingGroups.add(event.communityId);
    } else {
      mark(event.communityId, event.startsAt);
    }
  });
  return {
    activeGroups30d: active.size,
    categorizedPosts: input.categorizedPosts,
    photoPosts: input.photoPosts,
    pendingJoinRequests: input.members.filter((m) => m.status === 'pending').length,
    groupsWithUpcoming: upcomingGroups.size,
  };
}
