/**
 * Batch unit 16 pure logic, no migration:
 * 1. Weekly highlights: the home feed already loads posts,
 *    meetups, and challenges, so this week's most-reacted
 *    post (last 7 days), the most-joined meetup starting in
 *    the next 7 days, and the biggest active challenge derive
 *    from those rows. Samples and seeds never headline, and
 *    a slot with no real evidence stays empty instead of
 *    inventing a "popular" pick.
 * 2. My contribution summary: my posts already carry the
 *    like/comment counts they received, so totals, per-post
 *    averages, the best post, and the top topic derive from
 *    the loaded list. Window figures count reactions on
 *    posts written in that window (reaction timing itself is
 *    not stored), and the copy says so.
 * 3. Explore region x category combo: upcoming meetups are
 *    already loaded on explore home with a derived region and
 *    a topic that maps to explore categories, so combined
 *    counts, the filtered combo, and honest alternatives for
 *    an empty combo derive without a search log.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0.
 */

const DAY_MS = 24 * 3600_000;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function withinPastDays(
  iso: string | null | undefined, days: number, nowMs: number,
): boolean {
  if (!iso) return false;
  const at = Date.parse(iso);
  return !Number.isNaN(at) && at >= nowMs - days * DAY_MS && at <= nowMs;
}

function reactionScore(likes: number, comments: number): number {
  return likes + comments * 2;
}

// --- 1. Weekly highlights ----------------------------------------

export type HighlightPostRow = {
  id: string;
  body: string;
  authorName: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  sample?: boolean;
  scheduledAt?: string | null;
};

export type HighlightMeetupRow = {
  id: string;
  title: string;
  topic: string;
  startsAt: string;
  goingCount: number;
  sample?: boolean;
  seed?: boolean;
};

export type HighlightChallengeRow = {
  id: string;
  title: string;
  topic: string;
  startsOn: string;
  endsOn: string;
  participantCount: number;
  seed?: boolean;
};

export type WeeklyHighlights = {
  topPost: {
    id: string;
    body: string;
    authorName: string;
    likeCount: number;
    commentCount: number;
  } | null;
  /** Real posts written in the last 7 days. */
  posts7d: number;
  /** Likes + comments on those posts. */
  reactions7d: number;
  topMeetup: {
    id: string;
    title: string;
    topic: string;
    startsAt: string;
    goingCount: number;
  } | null;
  /** Real meetups starting in the next 7 days. */
  meetupsNext7d: number;
  topChallenge: {
    id: string;
    title: string;
    topic: string;
    participantCount: number;
  } | null;
  /** Real challenges running today. */
  activeChallenges: number;
  hasAny: boolean;
};

export function weeklyHighlights(input: {
  posts: HighlightPostRow[];
  meetups: HighlightMeetupRow[];
  challenges: HighlightChallengeRow[];
  now?: Date;
}): WeeklyHighlights {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const today = now.toISOString().slice(0, 10);

  const recentPosts = input.posts.filter(
    (row) => !row.sample && !row.scheduledAt
      && withinPastDays(row.createdAt, 7, nowMs),
  );
  const topPost = [...recentPosts]
    .filter((row) => reactionScore(row.likeCount, row.commentCount) > 0)
    .sort((a, b) => reactionScore(b.likeCount, b.commentCount)
      - reactionScore(a.likeCount, a.commentCount)
      || b.createdAt.localeCompare(a.createdAt))[0];

  const soonMeetups = input.meetups.filter((row) => {
    if (row.sample || row.seed) return false;
    const at = Date.parse(row.startsAt);
    return !Number.isNaN(at) && at >= nowMs && at <= nowMs + 7 * DAY_MS;
  });
  const topMeetup = [...soonMeetups]
    .filter((row) => row.goingCount > 0)
    .sort((a, b) => b.goingCount - a.goingCount
      || a.startsAt.localeCompare(b.startsAt))[0];

  const activeChallenges = input.challenges.filter(
    (row) => !row.seed && row.startsOn <= today && row.endsOn >= today,
  );
  const topChallenge = [...activeChallenges]
    .filter((row) => row.participantCount > 0)
    .sort((a, b) => b.participantCount - a.participantCount
      || a.endsOn.localeCompare(b.endsOn))[0];

  return {
    topPost: topPost
      ? {
        id: topPost.id,
        body: topPost.body,
        authorName: topPost.authorName,
        likeCount: topPost.likeCount,
        commentCount: topPost.commentCount,
      }
      : null,
    posts7d: recentPosts.length,
    reactions7d: recentPosts.reduce(
      (sum, row) => sum + row.likeCount + row.commentCount, 0,
    ),
    topMeetup: topMeetup
      ? {
        id: topMeetup.id,
        title: topMeetup.title,
        topic: topMeetup.topic,
        startsAt: topMeetup.startsAt,
        goingCount: topMeetup.goingCount,
      }
      : null,
    meetupsNext7d: soonMeetups.length,
    topChallenge: topChallenge
      ? {
        id: topChallenge.id,
        title: topChallenge.title,
        topic: topChallenge.topic,
        participantCount: topChallenge.participantCount,
      }
      : null,
    activeChallenges: activeChallenges.length,
    hasAny: Boolean(topPost || topMeetup || topChallenge),
  };
}

// --- 2. My contribution summary ----------------------------------

export type ContributionPostRow = {
  id: string;
  body: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  topics?: string[];
};

export type MyContribution = {
  totalPosts: number;
  totalLikes: number;
  totalComments: number;
  totalReactions: number;
  /** Average received likes per post, one decimal. */
  averageLikes: number;
  averageComments: number;
  /** Posts with at least one received reaction. */
  reactedPosts: number;
  /** Share of my posts that received a reaction, or null. */
  reactedRatePercent: number | null;
  posts7d: number;
  posts30d: number;
  /** Reactions on posts written in the last 7 / 30 days. */
  reactionsOnPosts7d: number;
  reactionsOnPosts30d: number;
  bestPost: {
    id: string;
    body: string;
    likeCount: number;
    commentCount: number;
    /** Share of all my received reactions, percent. */
    sharePercent: number;
  } | null;
  topTopic: { topic: string; reactions: number; posts: number } | null;
};

export function summarizeMyContribution(
  posts: ContributionPostRow[],
  now: Date = new Date(),
): MyContribution {
  const nowMs = now.getTime();
  const totalLikes = posts.reduce((sum, row) => sum + row.likeCount, 0);
  const totalComments = posts.reduce(
    (sum, row) => sum + row.commentCount, 0,
  );
  const totalReactions = totalLikes + totalComments;
  const reactedPosts = posts.filter(
    (row) => row.likeCount + row.commentCount > 0,
  ).length;
  const windowStats = (days: number) => {
    const rows = posts.filter(
      (row) => withinPastDays(row.createdAt, days, nowMs),
    );
    return {
      posts: rows.length,
      reactions: rows.reduce(
        (sum, row) => sum + row.likeCount + row.commentCount, 0,
      ),
    };
  };
  const week = windowStats(7);
  const month = windowStats(30);
  const best = [...posts]
    .filter((row) => reactionScore(row.likeCount, row.commentCount) > 0)
    .sort((a, b) => reactionScore(b.likeCount, b.commentCount)
      - reactionScore(a.likeCount, a.commentCount)
      || b.createdAt.localeCompare(a.createdAt))[0];

  const topicStats = new Map<string, { reactions: number; posts: number }>();
  for (const row of posts) {
    for (const topic of row.topics ?? []) {
      const entry = topicStats.get(topic) ?? { reactions: 0, posts: 0 };
      entry.reactions += row.likeCount + row.commentCount;
      entry.posts += 1;
      topicStats.set(topic, entry);
    }
  }
  const topTopicEntry = [...topicStats.entries()]
    .filter(([, entry]) => entry.reactions > 0)
    .sort((a, b) => b[1].reactions - a[1].reactions
      || a[0].localeCompare(b[0]))[0];

  return {
    totalPosts: posts.length,
    totalLikes,
    totalComments,
    totalReactions,
    averageLikes: posts.length === 0
      ? 0 : round1(totalLikes / posts.length),
    averageComments: posts.length === 0
      ? 0 : round1(totalComments / posts.length),
    reactedPosts,
    reactedRatePercent: posts.length === 0
      ? null : round1((reactedPosts / posts.length) * 100),
    posts7d: week.posts,
    posts30d: month.posts,
    reactionsOnPosts7d: week.reactions,
    reactionsOnPosts30d: month.reactions,
    bestPost: best
      ? {
        id: best.id,
        body: best.body,
        likeCount: best.likeCount,
        commentCount: best.commentCount,
        sharePercent: totalReactions === 0
          ? 0
          : round1(
            ((best.likeCount + best.commentCount) / totalReactions) * 100,
          ),
      }
      : null,
    topTopic: topTopicEntry
      ? {
        topic: topTopicEntry[0],
        reactions: topTopicEntry[1].reactions,
        posts: topTopicEntry[1].posts,
      }
      : null,
  };
}

// --- 3. Explore region x category combo --------------------------

export type ComboCategory = {
  readonly id: string;
  readonly topics: readonly string[];
};

/** Explore category ids a meetup topic belongs to. */
export function categoryIdsForTopic(
  topic: string,
  categories: readonly ComboCategory[],
): string[] {
  if (!topic) return [];
  return categories
    .filter((category) => category.topics.includes(topic))
    .map((category) => category.id);
}

export type ComboMeetupRow = {
  id: string;
  region: string | null;
  categoryIds: string[];
};

export type ComboCount = { key: string; count: number };

export type ExploreCombo = {
  /** Upcoming meetups with a known region. */
  total: number;
  regions: ComboCount[];
  categories: ComboCount[];
  /** Meetups matching both selections ('all' = no filter). */
  comboCount: number;
  comboIds: string[];
  /**
   * When a region+category combo is empty: other categories in
   * that region and other regions for that category, busiest
   * first. Empty arrays otherwise.
   */
  sameRegionAlternatives: ComboCount[];
  sameCategoryAlternatives: ComboCount[];
};

function sortedCounts(counts: Map<string, number>): ComboCount[] {
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

export function exploreCombo(
  meetups: ComboMeetupRow[],
  selectedRegion: string,
  selectedCategory: string,
): ExploreCombo {
  const located = meetups.filter((row) => row.region);
  const regionCounts = new Map<string, number>();
  const categoryCounts = new Map<string, number>();
  for (const row of located) {
    regionCounts.set(row.region!, (regionCounts.get(row.region!) ?? 0) + 1);
    for (const categoryId of row.categoryIds) {
      categoryCounts.set(
        categoryId, (categoryCounts.get(categoryId) ?? 0) + 1,
      );
    }
  }
  const matches = located.filter((row) => (
    (selectedRegion === 'all' || row.region === selectedRegion)
    && (selectedCategory === 'all'
      || row.categoryIds.includes(selectedCategory))
  ));

  let sameRegionAlternatives: ComboCount[] = [];
  let sameCategoryAlternatives: ComboCount[] = [];
  if (matches.length === 0
    && selectedRegion !== 'all' && selectedCategory !== 'all') {
    const byCategory = new Map<string, number>();
    for (const row of located) {
      if (row.region !== selectedRegion) continue;
      for (const categoryId of row.categoryIds) {
        if (categoryId === selectedCategory) continue;
        byCategory.set(categoryId, (byCategory.get(categoryId) ?? 0) + 1);
      }
    }
    sameRegionAlternatives = sortedCounts(byCategory).slice(0, 3);
    const byRegion = new Map<string, number>();
    for (const row of located) {
      if (row.region === selectedRegion) continue;
      if (!row.categoryIds.includes(selectedCategory)) continue;
      byRegion.set(row.region!, (byRegion.get(row.region!) ?? 0) + 1);
    }
    sameCategoryAlternatives = sortedCounts(byRegion).slice(0, 3);
  }

  return {
    total: located.length,
    regions: sortedCounts(regionCounts),
    categories: sortedCounts(categoryCounts),
    comboCount: matches.length,
    comboIds: matches.map((row) => row.id),
    sameRegionAlternatives,
    sameCategoryAlternatives,
  };
}

// --- Admin aggregates --------------------------------------------

export type Batch16AdminMetrics = {
  /** Posts written in the last 7 days. */
  highlightPosts7d: number | null;
  /** Likes + comments on those posts. */
  highlightReactions7d: number | null;
  /** Meetups starting in the next 7 days. */
  highlightMeetupsNext7d: number | null;
  /** Challenges running today. */
  highlightActiveChallenges: number | null;
  /** Distinct members who posted in the last 30 days. */
  contributionAuthors30d: number | null;
  /** Distinct regions with an upcoming meetup. */
  comboRegionsUpcoming: number | null;
  /** Distinct explore categories with an upcoming meetup. */
  comboCategoriesUpcoming: number | null;
  /** Upcoming meetups whose location yields a region. */
  comboLocatedUpcoming: number | null;
};

export const BATCH16_ADMIN_UNAVAILABLE: Batch16AdminMetrics = {
  highlightPosts7d: null,
  highlightReactions7d: null,
  highlightMeetupsNext7d: null,
  highlightActiveChallenges: null,
  contributionAuthors30d: null,
  comboRegionsUpcoming: null,
  comboCategoriesUpcoming: null,
  comboLocatedUpcoming: null,
};

export type Batch16AdminInput = {
  /** Posts from the last 30 days, or null. */
  recentPosts: {
    userId: string;
    createdAt: string;
    likeCount: number;
    commentCount: number;
  }[] | null;
  /** Upcoming meetups with derived region/categories, or null. */
  upcomingMeetups: {
    startsAt: string;
    region: string | null;
    categoryIds: string[];
  }[] | null;
  /** Challenges with their period, or null. */
  challenges: { startsOn: string; endsOn: string }[] | null;
  /** Local today (YYYY-MM-DD). */
  today: string;
  now?: Date;
};

export function summarizeBatch16AdminMetrics(
  input: Batch16AdminInput,
): Batch16AdminMetrics {
  const nowMs = (input.now ?? new Date()).getTime();

  let highlightPosts7d: number | null = null;
  let highlightReactions7d: number | null = null;
  let contributionAuthors30d: number | null = null;
  if (input.recentPosts) {
    const week = input.recentPosts.filter(
      (row) => withinPastDays(row.createdAt, 7, nowMs),
    );
    highlightPosts7d = week.length;
    highlightReactions7d = week.reduce(
      (sum, row) => sum + row.likeCount + row.commentCount, 0,
    );
    contributionAuthors30d = new Set(
      input.recentPosts
        .filter((row) => withinPastDays(row.createdAt, 30, nowMs))
        .map((row) => row.userId)
        .filter(Boolean),
    ).size;
  }

  let highlightMeetupsNext7d: number | null = null;
  let comboRegionsUpcoming: number | null = null;
  let comboCategoriesUpcoming: number | null = null;
  let comboLocatedUpcoming: number | null = null;
  if (input.upcomingMeetups) {
    highlightMeetupsNext7d = input.upcomingMeetups.filter((row) => {
      const at = Date.parse(row.startsAt);
      return !Number.isNaN(at) && at >= nowMs && at <= nowMs + 7 * DAY_MS;
    }).length;
    const located = input.upcomingMeetups.filter((row) => row.region);
    comboLocatedUpcoming = located.length;
    comboRegionsUpcoming = new Set(
      located.map((row) => row.region),
    ).size;
    comboCategoriesUpcoming = new Set(
      located.flatMap((row) => row.categoryIds),
    ).size;
  }

  const highlightActiveChallenges = input.challenges
    ? input.challenges.filter(
      (row) => row.startsOn <= input.today && row.endsOn >= input.today,
    ).length
    : null;

  return {
    highlightPosts7d,
    highlightReactions7d,
    highlightMeetupsNext7d,
    highlightActiveChallenges,
    contributionAuthors30d,
    comboRegionsUpcoming,
    comboCategoriesUpcoming,
    comboLocatedUpcoming,
  };
}
