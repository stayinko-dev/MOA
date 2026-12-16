/**
 * Batch unit 47 pure logic, no migration:
 * 1. Home interest spotlight: the weekly digest (batch 33)
 *    lists every declared interest; this ranks them by real
 *    recent movement, spotlights the liveliest one with its
 *    next meetup, and names the quiet ones so the member can
 *    wake one up with a post. Sample/seed/scheduled rows
 *    never count as movement.
 * 2. Compose topic suggestions: keyword matches in the draft
 *    body, the member's declared interests, and topics they
 *    used recently, each with its reason. Suggestions only —
 *    nothing is auto-applied, and the draft body is never
 *    stored or reported.
 * 3. Contribution badges: milestones derived from my loaded
 *    posts (posts, reactions, comments received, photo posts,
 *    top-topic depth, active weeks), with the closest next
 *    badge and its progress. Derived on device from real
 *    counts; no badge table is invented and nothing is
 *    awarded server-side.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Interest names, draft
 * bodies, and badge state are never reported.
 */

// --- 1. Home interest spotlight -------------------------------------

export type SpotlightPost = {
  id: string;
  topics: string[];
  createdAt: string;
  likeCount: number;
  commentCount: number;
  sample?: boolean;
  scheduledAt?: string | null;
};

export type SpotlightMeetup = {
  id: string;
  title: string;
  topic: string;
  startsAt: string;
  sample?: boolean;
  seed?: boolean;
};

export type SpotlightChallenge = {
  id: string;
  topic: string;
  startsOn: string;
  endsOn: string;
  seed?: boolean;
};

export type SpotlightGroup = {
  id: string;
  topic: string;
  createdAt?: string;
  sample?: boolean;
  seed?: boolean;
  status?: string;
};

export type InterestSpotlightRow = {
  interest: string;
  newPosts: number;
  reactions: number;
  upcomingMeetups: number;
  activeChallenges: number;
  newGroups: number;
  /** Weighted movement score; 0 means quiet this week. */
  score: number;
  level: 'hot' | 'active' | 'quiet';
  nextMeetup: { id: string; title: string; startsAt: string } | null;
};

export type InterestSpotlight = {
  /** Ranked liveliest first; quiet interests last. */
  rows: InterestSpotlightRow[];
  /** Liveliest interest with movement, or null when all quiet. */
  spotlight: InterestSpotlightRow | null;
  quietInterests: string[];
  activeInterests: number;
};

function dateKeyOf(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function buildInterestSpotlight(input: {
  interests: string[];
  posts: SpotlightPost[] | null;
  meetups: SpotlightMeetup[] | null;
  challenges: SpotlightChallenge[] | null;
  groups: SpotlightGroup[] | null;
  now?: Date;
}): InterestSpotlight {
  const now = input.now ?? new Date();
  const weekAgo = now.getTime() - 7 * 86_400_000;
  const todayKey = dateKeyOf(now);
  const interests = [...new Set(
    input.interests.map((item) => item.trim()).filter(Boolean))];
  const rows: InterestSpotlightRow[] = interests.map((interest) => {
    const posts = (input.posts ?? []).filter((post) => {
      const time = new Date(post.createdAt).getTime();
      return !post.sample && !post.scheduledAt
        && post.topics.includes(interest)
        && Number.isFinite(time) && time >= weekAgo
        && time <= now.getTime();
    });
    const upcoming = (input.meetups ?? []).filter((meetup) => {
      const time = new Date(meetup.startsAt).getTime();
      return !meetup.sample && !meetup.seed
        && meetup.topic === interest
        && Number.isFinite(time) && time >= now.getTime();
    }).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const activeChallenges = (input.challenges ?? []).filter(
      (challenge) => !challenge.seed
        && challenge.topic === interest
        && challenge.startsOn <= todayKey
        && todayKey <= challenge.endsOn).length;
    const newGroups = (input.groups ?? []).filter((group) => {
      const time = group.createdAt
        ? new Date(group.createdAt).getTime() : Number.NaN;
      return !group.sample && !group.seed && group.status !== 'archived'
        && group.topic === interest
        && Number.isFinite(time) && time >= weekAgo;
    }).length;
    const reactions = posts.reduce(
      (sum, post) => sum + Math.max(0, post.likeCount)
        + Math.max(0, post.commentCount), 0);
    const score = posts.length * 3 + upcoming.length * 4
      + activeChallenges * 3 + newGroups * 2
      + Math.min(reactions, 20);
    const first = upcoming[0];
    return {
      interest,
      newPosts: posts.length,
      reactions,
      upcomingMeetups: upcoming.length,
      activeChallenges,
      newGroups,
      score,
      level: score === 0 ? 'quiet' as const
        : score >= 12 ? 'hot' as const : 'active' as const,
      nextMeetup: first
        ? { id: first.id, title: first.title, startsAt: first.startsAt }
        : null,
    };
  }).sort((a, b) => b.score - a.score
    || a.interest.localeCompare(b.interest));
  return {
    rows,
    spotlight: rows.find((row) => row.score > 0) ?? null,
    quietInterests: rows
      .filter((row) => row.level === 'quiet')
      .map((row) => row.interest),
    activeInterests: rows.filter((row) => row.score > 0).length,
  };
}

// --- 2. Compose topic suggestions -----------------------------------

/**
 * Keyword hints per canonical topic. Matching is a plain
 * substring check on the lowercased draft; Korean keywords
 * match as-is, English ones case-insensitively.
 */
export const TOPIC_KEYWORDS: Record<string, string[]> = {
  Books: ['책', '독서', '소설', '서점', 'book', 'reading', 'novel'],
  Cafes: ['카페', '커피', '라떼', '디저트', 'cafe', 'coffee', 'latte'],
  Running: ['러닝', '달리기', '마라톤', '조깅', 'running', 'marathon', 'jog'],
  Cooking: ['요리', '레시피', '베이킹', '맛집', 'cooking', 'recipe', 'baking'],
  Photography: ['사진', '카메라', '촬영', 'photo', 'camera'],
  Movies: ['영화', '극장', 'movie', 'film', 'cinema'],
  Music: ['음악', '공연', '콘서트', '노래', 'music', 'concert', 'song'],
  Hiking: ['등산', '산행', '트레킹', 'hiking', 'trail', 'mountain'],
  'Language exchange': ['언어', '영어회화', '일본어', 'language', 'english speaking'],
  Travel: ['여행', '숙소', '항공', 'travel', 'trip', 'flight'],
  Art: ['미술', '전시', '그림', '드로잉', 'art', 'exhibition', 'drawing'],
  Fitness: ['운동', '헬스', '요가', '필라테스', 'fitness', 'gym', 'yoga'],
  Pets: ['반려', '강아지', '고양이', 'pet', 'dog', 'cat'],
  Volunteering: ['봉사', '기부', 'volunteer', 'donation'],
};

export type TopicSuggestionReason = 'keyword' | 'interest' | 'recent';

export type TopicSuggestion = {
  topic: string;
  reasons: TopicSuggestionReason[];
  /** Matched draft keywords, for the reason label. */
  matchedKeywords: string[];
  score: number;
};

/**
 * Rank unselected topics for the composer. Keyword matches in
 * the draft weigh most, then declared interests, then topics
 * the member used on recent posts. Already-selected topics
 * and topics outside the canonical list never appear.
 */
export function suggestComposeTopics(input: {
  body: string;
  interests: string[];
  /** Topics from my recent posts, most recent first. */
  recentTopics: string[];
  selected: string[];
  topics: readonly string[];
  limit?: number;
}): TopicSuggestion[] {
  const body = input.body.toLowerCase();
  const selected = new Set(input.selected);
  const interests = new Set(input.interests);
  const recentRank = new Map<string, number>();
  input.recentTopics.forEach((topic, index) => {
    if (!recentRank.has(topic)) recentRank.set(topic, index);
  });
  const suggestions: TopicSuggestion[] = [];
  for (const topic of input.topics) {
    if (selected.has(topic)) continue;
    const matchedKeywords = body.trim()
      ? (TOPIC_KEYWORDS[topic] ?? []).filter(
        (keyword) => body.includes(keyword.toLowerCase()))
      : [];
    const reasons: TopicSuggestionReason[] = [];
    let score = 0;
    if (matchedKeywords.length > 0) {
      reasons.push('keyword');
      score += 10 + Math.min(matchedKeywords.length - 1, 3) * 2;
    }
    if (interests.has(topic)) {
      reasons.push('interest');
      score += 5;
    }
    const rank = recentRank.get(topic);
    if (rank !== undefined) {
      reasons.push('recent');
      score += Math.max(1, 4 - Math.floor(rank / 3));
    }
    if (score > 0) {
      suggestions.push({ topic, reasons, matchedKeywords, score });
    }
  }
  return suggestions
    .sort((a, b) => b.score - a.score
      || a.topic.localeCompare(b.topic))
    .slice(0, input.limit ?? 4);
}

// --- 3. Contribution badges ------------------------------------------

export type ContributionBadgeId =
  | 'first-post' | 'storyteller' | 'beloved' | 'conversation'
  | 'photographer' | 'topic-expert' | 'steady';

export type ContributionBadge = {
  id: ContributionBadgeId;
  earned: boolean;
  current: number;
  target: number;
  /** 0-100, capped. */
  progressPercent: number;
};

export type ContributionBadges = {
  badges: ContributionBadge[];
  earnedCount: number;
  /** Closest unearned badge, or null when all are earned. */
  next: ContributionBadge | null;
};

export type BadgePostRow = {
  createdAt: string;
  likeCount: number;
  commentCount: number;
  topics?: string[];
  imageUrls?: string[];
};

/**
 * Milestones from my loaded posts only. "Steady" counts
 * distinct calendar weeks with a post; "topic expert" is the
 * deepest single topic. Nothing here is stored or awarded —
 * it is a derived view of real counts.
 */
export function buildContributionBadges(
  posts: BadgePostRow[],
): ContributionBadges {
  const totalPosts = posts.length;
  const reactions = posts.reduce(
    (sum, post) => sum + Math.max(0, post.likeCount)
      + Math.max(0, post.commentCount), 0);
  const comments = posts.reduce(
    (sum, post) => sum + Math.max(0, post.commentCount), 0);
  const photoPosts = posts.filter(
    (post) => (post.imageUrls?.length ?? 0) > 0).length;
  const topicCounts = new Map<string, number>();
  const weeks = new Set<string>();
  for (const post of posts) {
    for (const topic of new Set(post.topics ?? [])) {
      topicCounts.set(topic, (topicCounts.get(topic) ?? 0) + 1);
    }
    const time = new Date(post.createdAt).getTime();
    if (Number.isFinite(time)) {
      // Week bucket: days since epoch grouped by 7.
      weeks.add(String(Math.floor(time / (7 * 86_400_000))));
    }
  }
  const deepestTopic = topicCounts.size > 0
    ? Math.max(...topicCounts.values()) : 0;
  const definitions: {
    id: ContributionBadgeId; current: number; target: number;
  }[] = [
    { id: 'first-post', current: totalPosts, target: 1 },
    { id: 'storyteller', current: totalPosts, target: 10 },
    { id: 'beloved', current: reactions, target: 50 },
    { id: 'conversation', current: comments, target: 20 },
    { id: 'photographer', current: photoPosts, target: 5 },
    { id: 'topic-expert', current: deepestTopic, target: 5 },
    { id: 'steady', current: weeks.size, target: 4 },
  ];
  const badges: ContributionBadge[] = definitions.map((definition) => ({
    id: definition.id,
    earned: definition.current >= definition.target,
    current: definition.current,
    target: definition.target,
    progressPercent: Math.min(
      100, Math.floor((definition.current / definition.target) * 100)),
  }));
  const next = badges
    .filter((badge) => !badge.earned)
    .sort((a, b) => b.progressPercent - a.progressPercent
      || (a.target - a.current) - (b.target - b.current))[0] ?? null;
  return {
    badges,
    earnedCount: badges.filter((badge) => badge.earned).length,
    next,
  };
}

// --- Admin aggregates ------------------------------------------------

export type Batch47AdminMetrics = {
  spotlightMembersWithInterests: number | null;
  spotlightMembers3Plus: number | null;
  spotlightDistinctInterests: number | null;
  composeTaggedPosts30d: number | null;
  composeTopicAuthors30d: number | null;
  composeMultiTopicPosts30d: number | null;
  badgeAuthors5PlusPosts: number | null;
  badgeAuthors50PlusReactions: number | null;
  badgeAuthors20PlusComments: number | null;
};

export const BATCH47_ADMIN_UNAVAILABLE: Batch47AdminMetrics = {
  spotlightMembersWithInterests: null,
  spotlightMembers3Plus: null,
  spotlightDistinctInterests: null,
  composeTaggedPosts30d: null,
  composeTopicAuthors30d: null,
  composeMultiTopicPosts30d: null,
  badgeAuthors5PlusPosts: null,
  badgeAuthors50PlusReactions: null,
  badgeAuthors20PlusComments: null,
};

export function summarizeBatch47AdminMetrics(input: {
  profiles: { interests: string[] | null }[] | null;
  posts: {
    authorId: string | null;
    createdAt: string;
    topics: string[];
    likeCount: number;
    commentCount: number;
  }[] | null;
  now?: Date;
}): Batch47AdminMetrics {
  const now = input.now ?? new Date();
  const since30d = now.getTime() - 30 * 86_400_000;
  const within30d = (value: string) => {
    const time = new Date(value).getTime();
    return Number.isFinite(time) && time >= since30d
      && time <= now.getTime();
  };

  let spotlightMembersWithInterests: number | null = null;
  let spotlightMembers3Plus: number | null = null;
  let spotlightDistinctInterests: number | null = null;
  if (input.profiles) {
    const distinct = new Set<string>();
    spotlightMembersWithInterests = 0;
    spotlightMembers3Plus = 0;
    for (const profile of input.profiles) {
      const interests = [...new Set(
        (profile.interests ?? []).map((item) => item.trim())
          .filter(Boolean))];
      if (interests.length > 0) spotlightMembersWithInterests += 1;
      if (interests.length >= 3) spotlightMembers3Plus += 1;
      interests.forEach((interest) => distinct.add(interest));
    }
    spotlightDistinctInterests = distinct.size;
  }

  let composeTaggedPosts30d: number | null = null;
  let composeTopicAuthors30d: number | null = null;
  let composeMultiTopicPosts30d: number | null = null;
  let badgeAuthors5PlusPosts: number | null = null;
  let badgeAuthors50PlusReactions: number | null = null;
  let badgeAuthors20PlusComments: number | null = null;
  if (input.posts) {
    const recentTagged = input.posts.filter(
      (post) => post.topics.length > 0 && within30d(post.createdAt));
    composeTaggedPosts30d = recentTagged.length;
    composeTopicAuthors30d = new Set(
      recentTagged.map((post) => post.authorId).filter(Boolean),
    ).size;
    composeMultiTopicPosts30d = recentTagged.filter(
      (post) => new Set(post.topics).size >= 2).length;

    const byAuthor = new Map<string, {
      posts: number; reactions: number; comments: number;
    }>();
    for (const post of input.posts) {
      if (!post.authorId) continue;
      const entry = byAuthor.get(post.authorId)
        ?? { posts: 0, reactions: 0, comments: 0 };
      entry.posts += 1;
      entry.reactions += Math.max(0, post.likeCount)
        + Math.max(0, post.commentCount);
      entry.comments += Math.max(0, post.commentCount);
      byAuthor.set(post.authorId, entry);
    }
    const authors = [...byAuthor.values()];
    badgeAuthors5PlusPosts = authors.filter(
      (author) => author.posts >= 5).length;
    badgeAuthors50PlusReactions = authors.filter(
      (author) => author.reactions >= 50).length;
    badgeAuthors20PlusComments = authors.filter(
      (author) => author.comments >= 20).length;
  }

  return {
    spotlightMembersWithInterests,
    spotlightMembers3Plus,
    spotlightDistinctInterests,
    composeTaggedPosts30d,
    composeTopicAuthors30d,
    composeMultiTopicPosts30d,
    badgeAuthors5PlusPosts,
    badgeAuthors50PlusReactions,
    badgeAuthors20PlusComments,
  };
}
