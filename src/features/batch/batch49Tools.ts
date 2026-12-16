import {
  addCustomCollection, CUSTOM_COLLECTION_LIMIT,
  type CollectionAssignments, type CustomCollection,
} from './batch2Tools';

/**
 * Batch unit 49 pure logic, no migration:
 * 1. Explore region week, strengthened: batch 33 region cards
 *    counted every upcoming meetup per region. This narrows to
 *    the next seven days — today and weekend counts, free and
 *    full meetups, seats left where a capacity is known, and
 *    the next meetup per region — from rows explore already
 *    loaded. Sample and seed meetups never count.
 * 2. Feed following activity summary: the following scope
 *    already loads posts from followed members; this sums the
 *    last seven days (posts, authors, reactions, photo posts,
 *    active days, top authors and topics) against the seven
 *    days before. It only covers posts the feed loaded, and
 *    says so; quiet followed members cannot be named from
 *    posts alone.
 * 3. Saved collection cleanup helper: collections live on this
 *    device (batch 2). This finds unassigned saved posts,
 *    empty custom collections, stale assignments, and topic
 *    groups worth filing together, and applies the tidy-up
 *    only when the member taps. Nothing leaves the device.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Region names, author
 * names, collection names, and device state are never
 * reported.
 */

// --- 1. Explore region week ------------------------------------------

export type RegionWeekMeetup = {
  id: string;
  title: string;
  startsAt: string;
  region: string | null;
  topic: string;
  priceKrw: number;
  goingCount: number;
  capacity: number | null;
  rsvpedByMe?: boolean;
  mine?: boolean;
  past?: boolean;
  sample?: boolean;
  seed?: boolean;
};

export type RegionWeekRow = {
  region: string;
  count: number;
  todayCount: number;
  weekendCount: number;
  freeCount: number;
  fullCount: number;
  /** Seats left across capped meetups; null when none capped. */
  seatsLeft: number | null;
  goingTotal: number;
  myGoingCount: number;
  mine: boolean;
  favorite: boolean;
  topTopic: { topic: string; count: number } | null;
  nextMeetup: { id: string; title: string; startsAt: string } | null;
};

export type RegionWeek = {
  rows: RegionWeekRow[];
  total: number;
  regions: number;
  todayTotal: number;
  weekendTotal: number;
  busiestRegion: string | null;
};

function sameLocalDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate();
}

export function buildRegionWeek(input: {
  meetups: RegionWeekMeetup[];
  favoriteRegions: string[];
  myRegion: string | null;
  now?: Date;
}): RegionWeek {
  const now = input.now ?? new Date();
  const weekEnd = now.getTime() + 7 * 86_400_000;
  const favorites = new Set(input.favoriteRegions);
  const real = input.meetups.filter((meetup) => {
    const time = new Date(meetup.startsAt).getTime();
    return !meetup.sample && !meetup.seed && !meetup.past
      && Boolean(meetup.region?.trim())
      && Number.isFinite(time)
      && time >= now.getTime() && time <= weekEnd;
  }).sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const byRegion = new Map<string, RegionWeekMeetup[]>();
  for (const meetup of real) {
    const region = (meetup.region ?? '').trim();
    byRegion.set(region, [...(byRegion.get(region) ?? []), meetup]);
  }

  const rows: RegionWeekRow[] = [...byRegion.entries()].map(
    ([region, meetups]) => {
      const topics = new Map<string, number>();
      let seatsLeft: number | null = null;
      for (const meetup of meetups) {
        if (meetup.topic) {
          topics.set(meetup.topic, (topics.get(meetup.topic) ?? 0) + 1);
        }
        if (meetup.capacity !== null && meetup.capacity > 0) {
          seatsLeft = (seatsLeft ?? 0)
            + Math.max(0, meetup.capacity - meetup.goingCount);
        }
      }
      const topTopic = [...topics.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      const first = meetups[0];
      return {
        region,
        count: meetups.length,
        todayCount: meetups.filter(
          (meetup) => sameLocalDay(new Date(meetup.startsAt), now)).length,
        weekendCount: meetups.filter((meetup) => {
          const day = new Date(meetup.startsAt).getDay();
          return day === 0 || day === 6;
        }).length,
        freeCount: meetups.filter((meetup) => meetup.priceKrw <= 0).length,
        fullCount: meetups.filter((meetup) => meetup.capacity !== null
          && meetup.capacity > 0
          && meetup.goingCount >= meetup.capacity).length,
        seatsLeft,
        goingTotal: meetups.reduce(
          (sum, meetup) => sum + Math.max(0, meetup.goingCount), 0),
        myGoingCount: meetups.filter(
          (meetup) => meetup.rsvpedByMe || meetup.mine).length,
        mine: input.myRegion === region,
        favorite: favorites.has(region),
        topTopic: topTopic
          ? { topic: topTopic[0], count: topTopic[1] } : null,
        nextMeetup: first
          ? { id: first.id, title: first.title, startsAt: first.startsAt }
          : null,
      };
    },
  ).sort((a, b) => Number(b.mine) - Number(a.mine)
    || Number(b.favorite) - Number(a.favorite)
    || b.count - a.count
    || (a.nextMeetup?.startsAt ?? '9999')
      .localeCompare(b.nextMeetup?.startsAt ?? '9999')
    || a.region.localeCompare(b.region));

  const busiest = [...rows].sort((a, b) => b.count - a.count
    || a.region.localeCompare(b.region))[0];
  return {
    rows,
    total: real.length,
    regions: rows.length,
    todayTotal: rows.reduce((sum, row) => sum + row.todayCount, 0),
    weekendTotal: rows.reduce((sum, row) => sum + row.weekendCount, 0),
    busiestRegion: busiest?.region ?? null,
  };
}

// --- 2. Feed following activity summary ------------------------------

export type FollowingSummaryPost = {
  id: string;
  authorId: string;
  displayName: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  topics: string[];
  imageUrls: string[];
  sample?: boolean;
  mine?: boolean;
  scheduledAt?: string | null;
};

export type FollowingAuthorRow = {
  authorId: string;
  displayName: string;
  postCount: number;
  reactions: number;
  latestAt: string;
};

export type FollowingSummary = {
  postCount: number;
  authorCount: number;
  reactions: number;
  photoPosts: number;
  activeDays: number;
  /** Posts in the seven days before the window. */
  previousPostCount: number;
  /** postCount minus previousPostCount. */
  trend: number;
  topAuthors: FollowingAuthorRow[];
  topTopics: { topic: string; count: number }[];
  quiet: boolean;
};

export function buildFollowingSummary(input: {
  posts: FollowingSummaryPost[] | null;
  now?: Date;
}): FollowingSummary {
  const now = input.now ?? new Date();
  const weekStart = now.getTime() - 7 * 86_400_000;
  const prevStart = now.getTime() - 14 * 86_400_000;
  const real = (input.posts ?? []).filter((post) => {
    const time = new Date(post.createdAt).getTime();
    return !post.sample && !post.mine && !post.scheduledAt
      && Number.isFinite(time) && time <= now.getTime();
  });
  const current = real.filter(
    (post) => new Date(post.createdAt).getTime() >= weekStart);
  const previous = real.filter((post) => {
    const time = new Date(post.createdAt).getTime();
    return time >= prevStart && time < weekStart;
  });

  const byAuthor = new Map<string, FollowingAuthorRow>();
  const topics = new Map<string, number>();
  const days = new Set<string>();
  for (const post of current) {
    const reactions = Math.max(0, post.likeCount)
      + Math.max(0, post.commentCount);
    const row = byAuthor.get(post.authorId) ?? {
      authorId: post.authorId,
      displayName: post.displayName,
      postCount: 0,
      reactions: 0,
      latestAt: post.createdAt,
    };
    row.postCount += 1;
    row.reactions += reactions;
    if (post.createdAt > row.latestAt) {
      row.latestAt = post.createdAt;
      row.displayName = post.displayName;
    }
    byAuthor.set(post.authorId, row);
    for (const topic of new Set(post.topics)) {
      if (topic) topics.set(topic, (topics.get(topic) ?? 0) + 1);
    }
    const date = new Date(post.createdAt);
    days.add(`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`);
  }

  return {
    postCount: current.length,
    authorCount: byAuthor.size,
    reactions: current.reduce(
      (sum, post) => sum + Math.max(0, post.likeCount)
        + Math.max(0, post.commentCount), 0),
    photoPosts: current.filter((post) => post.imageUrls.length > 0).length,
    activeDays: days.size,
    previousPostCount: previous.length,
    trend: current.length - previous.length,
    topAuthors: [...byAuthor.values()]
      .sort((a, b) => b.postCount - a.postCount
        || b.reactions - a.reactions
        || b.latestAt.localeCompare(a.latestAt))
      .slice(0, 3),
    topTopics: [...topics.entries()]
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic))
      .slice(0, 4),
    quiet: current.length === 0,
  };
}

// --- 3. Saved collection cleanup helper ------------------------------

export type CleanupSavedPost = {
  id: string;
  topics: string[];
  imageUrls: string[];
  createdAt: string;
};

export type TopicGroupSuggestion = {
  topic: string;
  postIds: string[];
};

export type CollectionCleanup = {
  savedCount: number;
  /** Saved posts not filed in any custom collection. */
  unassignedCount: number;
  /** Custom collections holding no saved post. */
  emptyCollections: CustomCollection[];
  /** Assignments pointing at unsaved posts or unknown collections. */
  staleAssignmentCount: number;
  /** Saved posts older than 90 days. */
  oldCount: number;
  untopicedCount: number;
  photoCount: number;
  /** Unassigned posts sharing a topic, biggest group first. */
  topicGroups: TopicGroupSuggestion[];
  /** True when there is nothing worth tidying. */
  tidy: boolean;
};

export function buildCollectionCleanup(input: {
  posts: CleanupSavedPost[];
  custom: CustomCollection[];
  assignments: CollectionAssignments;
  now?: Date;
}): CollectionCleanup {
  const now = input.now ?? new Date();
  const savedIds = new Set(input.posts.map((post) => post.id));
  const knownIds = new Set(input.custom.map((entry) => entry.id));
  const filedIds = new Set<string>();
  let staleAssignmentCount = 0;
  for (const [postId, collectionId] of Object.entries(input.assignments)) {
    if (savedIds.has(postId) && knownIds.has(collectionId)) {
      filedIds.add(postId);
    } else {
      staleAssignmentCount += 1;
    }
  }
  const unassigned = input.posts.filter((post) => !filedIds.has(post.id));
  const byTopic = new Map<string, string[]>();
  for (const post of unassigned) {
    for (const topic of new Set(post.topics)) {
      if (topic) byTopic.set(topic, [...(byTopic.get(topic) ?? []), post.id]);
    }
  }
  const topicGroups = [...byTopic.entries()]
    .filter(([, postIds]) => postIds.length >= 2)
    .map(([topic, postIds]) => ({ topic, postIds }))
    .sort((a, b) => b.postIds.length - a.postIds.length
      || a.topic.localeCompare(b.topic))
    .slice(0, 4);
  const emptyCollections = input.custom.filter((entry) =>
    !Object.entries(input.assignments).some(
      ([postId, collectionId]) => collectionId === entry.id
        && savedIds.has(postId)));
  const oldCount = input.posts.filter((post) => {
    const time = new Date(post.createdAt).getTime();
    return Number.isFinite(time)
      && time < now.getTime() - 90 * 86_400_000;
  }).length;

  return {
    savedCount: input.posts.length,
    unassignedCount: unassigned.length,
    emptyCollections,
    staleAssignmentCount,
    oldCount,
    untopicedCount: input.posts.filter(
      (post) => post.topics.length === 0).length,
    photoCount: input.posts.filter(
      (post) => post.imageUrls.length > 0).length,
    topicGroups,
    tidy: unassigned.length === 0 && emptyCollections.length === 0
      && staleAssignmentCount === 0,
  };
}

/**
 * File each suggested topic group into a collection named by
 * nameFor(topic): an existing same-name collection is reused,
 * a new one is created while the device limit allows. Posts
 * already filed elsewhere are left where they are.
 */
export function applyTopicGrouping(input: {
  custom: CustomCollection[];
  assignments: CollectionAssignments;
  groups: TopicGroupSuggestion[];
  nameFor: (topic: string) => string;
  makeId: (topic: string, index: number) => string;
}): {
  custom: CustomCollection[];
  assignments: CollectionAssignments;
  filedCount: number;
  createdCount: number;
} {
  let custom = input.custom;
  const assignments = { ...input.assignments };
  let filedCount = 0;
  let createdCount = 0;
  input.groups.forEach((group, index) => {
    const name = input.nameFor(group.topic).trim().slice(0, 40);
    if (!name) return;
    let entry = custom.find(
      (item) => item.name.toLowerCase() === name.toLowerCase());
    if (!entry) {
      if (custom.length >= CUSTOM_COLLECTION_LIMIT) return;
      const next = addCustomCollection(
        custom, name, input.makeId(group.topic, index));
      if (next === custom) return;
      custom = next;
      createdCount += 1;
      entry = custom[custom.length - 1];
    }
    for (const postId of group.postIds) {
      if (assignments[postId]) continue;
      assignments[postId] = entry.id;
      filedCount += 1;
    }
  });
  return { custom, assignments, filedCount, createdCount };
}

/** Drop empty custom collections; assignments to them go too. */
export function removeEmptyCollections(input: {
  posts: CleanupSavedPost[];
  custom: CustomCollection[];
  assignments: CollectionAssignments;
}): { custom: CustomCollection[]; assignments: CollectionAssignments } {
  const cleanup = buildCollectionCleanup(input);
  const emptyIds = new Set(cleanup.emptyCollections.map((entry) => entry.id));
  const assignments: CollectionAssignments = {};
  for (const [postId, collectionId] of Object.entries(input.assignments)) {
    if (!emptyIds.has(collectionId)) assignments[postId] = collectionId;
  }
  return {
    custom: input.custom.filter((entry) => !emptyIds.has(entry.id)),
    assignments,
  };
}

/** Drop assignments for unsaved posts or unknown collections. */
export function pruneAssignments(input: {
  posts: CleanupSavedPost[];
  custom: CustomCollection[];
  assignments: CollectionAssignments;
}): CollectionAssignments {
  const savedIds = new Set(input.posts.map((post) => post.id));
  const knownIds = new Set(input.custom.map((entry) => entry.id));
  const assignments: CollectionAssignments = {};
  for (const [postId, collectionId] of Object.entries(input.assignments)) {
    if (savedIds.has(postId) && knownIds.has(collectionId)) {
      assignments[postId] = collectionId;
    }
  }
  return assignments;
}

// --- Admin aggregates ------------------------------------------------

export type Batch49AdminMetrics = {
  regionWeekMeetups7d: number | null;
  regionWeekRegions7d: number | null;
  regionWeekTodayMeetups: number | null;
  followingPosts7d: number | null;
  followingAuthors7d: number | null;
  followingPhotoPosts7d: number | null;
  collectionSaved30d: number | null;
  collectionSavedMembers30d: number | null;
  collectionSavedPhoto30d: number | null;
};

export const BATCH49_ADMIN_UNAVAILABLE: Batch49AdminMetrics = {
  regionWeekMeetups7d: null,
  regionWeekRegions7d: null,
  regionWeekTodayMeetups: null,
  followingPosts7d: null,
  followingAuthors7d: null,
  followingPhotoPosts7d: null,
  collectionSaved30d: null,
  collectionSavedMembers30d: null,
  collectionSavedPhoto30d: null,
};

export function summarizeBatch49AdminMetrics(input: {
  events: {
    startsAt: string; region: string | null; seed?: boolean;
  }[] | null;
  posts: {
    authorId: string; createdAt: string; hasPhoto: boolean;
  }[] | null;
  follows: { followedId: string; status: string }[] | null;
  saved: {
    userId: string; createdAt: string; hasPhoto: boolean;
  }[] | null;
  now?: Date;
}): Batch49AdminMetrics {
  const now = input.now ?? new Date();
  const since7d = now.getTime() - 7 * 86_400_000;
  const weekEnd = now.getTime() + 7 * 86_400_000;
  const since30d = now.getTime() - 30 * 86_400_000;
  const timeOf = (value: string) => new Date(value).getTime();

  let regionWeekMeetups7d: number | null = null;
  let regionWeekRegions7d: number | null = null;
  let regionWeekTodayMeetups: number | null = null;
  if (input.events) {
    const week = input.events.filter((event) => {
      const time = timeOf(event.startsAt);
      return !event.seed && Boolean(event.region?.trim())
        && Number.isFinite(time)
        && time >= now.getTime() && time <= weekEnd;
    });
    regionWeekMeetups7d = week.length;
    regionWeekRegions7d = new Set(
      week.map((event) => (event.region ?? '').trim())).size;
    regionWeekTodayMeetups = week.filter(
      (event) => sameLocalDay(new Date(event.startsAt), now)).length;
  }

  let followingPosts7d: number | null = null;
  let followingAuthors7d: number | null = null;
  let followingPhotoPosts7d: number | null = null;
  if (input.posts && input.follows) {
    const followed = new Set(input.follows
      .filter((row) => row.status === 'active' || !row.status)
      .map((row) => row.followedId).filter(Boolean));
    const week = input.posts.filter((post) => {
      const time = timeOf(post.createdAt);
      return followed.has(post.authorId) && Number.isFinite(time)
        && time >= since7d && time <= now.getTime();
    });
    followingPosts7d = week.length;
    followingAuthors7d = new Set(week.map((post) => post.authorId)).size;
    followingPhotoPosts7d = week.filter((post) => post.hasPhoto).length;
  }

  let collectionSaved30d: number | null = null;
  let collectionSavedMembers30d: number | null = null;
  let collectionSavedPhoto30d: number | null = null;
  if (input.saved) {
    const month = input.saved.filter((row) => {
      const time = timeOf(row.createdAt);
      return Number.isFinite(time)
        && time >= since30d && time <= now.getTime();
    });
    collectionSaved30d = month.length;
    collectionSavedMembers30d = new Set(
      month.map((row) => row.userId).filter(Boolean)).size;
    collectionSavedPhoto30d = month.filter((row) => row.hasPhoto).length;
  }

  return {
    regionWeekMeetups7d,
    regionWeekRegions7d,
    regionWeekTodayMeetups,
    followingPosts7d,
    followingAuthors7d,
    followingPhotoPosts7d,
    collectionSaved30d,
    collectionSavedMembers30d,
    collectionSavedPhoto30d,
  };
}
