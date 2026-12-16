/**
 * Batch unit 75 pure logic, six units in one PR, no migration:
 * 1. Feed topic author ranking: who writes most within each
 *    topic over the last 30 days, from loaded real posts.
 *    Sample and scheduled posts are never counted.
 * 2. Explore meetup category trend: the next 28 days of
 *    meetups per category against the following 28. This is
 *    scheduled supply, not search demand.
 * 3. Meetup review author ranking: reviewers of this meetup
 *    ranked by reviews, rating and written detail.
 * 4. Group member follow summary: readable follow links
 *    between me and active group members only. Other
 *    members' follow graphs are not read.
 * 5. Challenge check-in text trend: written check-ins over
 *    the last four weeks against the prior four. Rejected
 *    check-ins never count; bodies are measured, not shown.
 * 6. My post month: this calendar month against last month
 *    from my loaded posts, reactions included.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles, topics
 * and bodies are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}

function share(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
}

function inPastWindow(time: number, now: Date, days: number): boolean {
  return Number.isFinite(time)
    && time >= now.getTime() - days * DAY_MS
    && time <= now.getTime();
}

export type TrendDirection = 'up' | 'down' | 'flat' | 'new';

function directionOf(current: number, prior: number): TrendDirection {
  if (current > 0 && prior === 0) return 'new';
  if (current > prior) return 'up';
  if (current < prior) return 'down';
  return 'flat';
}

// --- 1. Feed topic author ranking -------------------------------------

export type TopicAuthorRow = {
  topic: string;
  authorId: string;
  displayName: string;
  posts: number;
  reactions: number;
  photoPosts: number;
  recent7d: number;
  sharePercent: number;
  mine: boolean;
  latestPostId: string;
};

export type TopicAuthorRank = {
  rows: TopicAuthorRow[];
  posts30d: number;
  taggedPosts30d: number;
  authors30d: number;
  topics30d: number;
  reactions30d: number;
  quiet: boolean;
};

export function summarizeTopicAuthorRank(input: {
  posts: {
    id: string; authorId: string; displayName: string;
    createdAt: string; likeCount?: number; commentCount?: number;
    topics?: string[]; imageCount?: number; mine?: boolean;
    sample?: boolean; scheduledAt?: string | null;
  }[];
  now?: Date;
}): TopicAuthorRank {
  const now = input.now ?? new Date();
  type Entry = Omit<TopicAuthorRow, 'sharePercent'> & {
    latestAt: string;
  };
  const byPair = new Map<string, Entry>();
  const topicPosts = new Map<string, number>();
  const seen = new Set<string>();
  const authors = new Set<string>();
  let posts30d = 0;
  let taggedPosts30d = 0;
  let reactions30d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.sample
      || post.scheduledAt) continue;
    const time = timeOf(post.createdAt);
    if (!inPastWindow(time, now, 30)) continue;
    seen.add(post.id);
    posts30d += 1;
    const reactions = Math.max(0, post.likeCount || 0)
      + Math.max(0, post.commentCount || 0);
    const topics = [...new Set(
      (post.topics ?? []).map(norm).filter(Boolean))];
    if (topics.length === 0) continue;
    taggedPosts30d += 1;
    reactions30d += reactions;
    if (post.authorId) authors.add(post.authorId);
    for (const topic of topics) {
      topicPosts.set(topic, (topicPosts.get(topic) ?? 0) + 1);
      const key = `${topic}:${post.authorId}`;
      const entry = byPair.get(key) ?? {
        topic, authorId: post.authorId,
        displayName: post.displayName, posts: 0, reactions: 0,
        photoPosts: 0, recent7d: 0, mine: post.mine === true,
        latestPostId: post.id, latestAt: post.createdAt,
      };
      entry.posts += 1;
      entry.reactions += reactions;
      if ((post.imageCount ?? 0) > 0) entry.photoPosts += 1;
      if (inPastWindow(time, now, 7)) entry.recent7d += 1;
      if (post.createdAt > entry.latestAt) {
        entry.latestAt = post.createdAt;
        entry.latestPostId = post.id;
      }
      byPair.set(key, entry);
    }
  }
  const rows = [...byPair.values()]
    .map(({ latestAt: _latestAt, ...row }): TopicAuthorRow => ({
      ...row,
      sharePercent: share(row.posts, topicPosts.get(row.topic) ?? 0),
    }))
    .sort((a, b) => b.posts - a.posts
      || b.reactions - a.reactions
      || b.recent7d - a.recent7d
      || a.topic.localeCompare(b.topic))
    .slice(0, 5);
  return {
    rows,
    posts30d,
    taggedPosts30d,
    authors30d: authors.size,
    topics30d: topicPosts.size,
    reactions30d,
    quiet: taggedPosts30d === 0,
  };
}

// --- 2. Explore meetup category trend ---------------------------------

export type MeetupCategoryTrendRow = {
  topic: string;
  next28d: number;
  following28d: number;
  direction: TrendDirection;
  going: number;
  free: number;
  groups: number;
  nextMeetupId: string;
  nextTitle: string;
};

export type MeetupCategoryTrend = {
  rows: MeetupCategoryTrendRow[];
  next28d: number;
  following28d: number;
  topics: number;
  going: number;
  free: number;
  quiet: boolean;
};

export function summarizeMeetupCategoryTrend(input: {
  meetups: {
    id: string; communityId: string; topic: string;
    title: string; startsAt: string; priceKrw?: number | null;
    goingCount?: number; sample?: boolean; seed?: boolean;
  }[];
  now?: Date;
}): MeetupCategoryTrend {
  const now = input.now ?? new Date();
  const nextEnd = now.getTime() + 28 * DAY_MS;
  const followingEnd = now.getTime() + 56 * DAY_MS;
  type Entry = {
    next28d: number; following28d: number; going: number;
    free: number; groups: Set<string>;
    nextMeetupId: string; nextTitle: string; nextAt: string;
  };
  const byTopic = new Map<string, Entry>();
  const seen = new Set<string>();
  let next28d = 0;
  let following28d = 0;
  let going = 0;
  let free = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()
      || time > followingEnd) continue;
    const topic = norm(meetup.topic);
    if (!topic) continue;
    seen.add(meetup.id);
    const isNext = time <= nextEnd;
    const goingCount = Math.max(0, meetup.goingCount || 0);
    if (isNext) {
      next28d += 1;
      going += goingCount;
      if (meetup.priceKrw === 0) free += 1;
    } else {
      following28d += 1;
    }
    const entry = byTopic.get(topic) ?? {
      next28d: 0, following28d: 0, going: 0, free: 0,
      groups: new Set<string>(), nextMeetupId: meetup.id,
      nextTitle: meetup.title, nextAt: meetup.startsAt,
    };
    if (isNext) {
      entry.next28d += 1;
      entry.going += goingCount;
      if (meetup.priceKrw === 0) entry.free += 1;
    } else {
      entry.following28d += 1;
    }
    if (meetup.communityId) entry.groups.add(meetup.communityId);
    if (meetup.startsAt < entry.nextAt) {
      entry.nextAt = meetup.startsAt;
      entry.nextMeetupId = meetup.id;
      entry.nextTitle = meetup.title;
    }
    byTopic.set(topic, entry);
  }
  const rows = [...byTopic.entries()]
    .map(([topic, entry]): MeetupCategoryTrendRow => ({
      topic,
      next28d: entry.next28d,
      following28d: entry.following28d,
      direction: directionOf(entry.following28d, entry.next28d),
      going: entry.going,
      free: entry.free,
      groups: entry.groups.size,
      nextMeetupId: entry.nextMeetupId,
      nextTitle: entry.nextTitle,
    }))
    .sort((a, b) => (b.next28d + b.following28d)
      - (a.next28d + a.following28d)
      || b.going - a.going
      || a.topic.localeCompare(b.topic))
    .slice(0, 5);
  return {
    rows,
    next28d,
    following28d,
    topics: byTopic.size,
    going,
    free,
    quiet: next28d + following28d === 0,
  };
}

// --- 3. Meetup review author ranking ----------------------------------

export type ReviewAuthorRankRow = {
  userId: string;
  displayName: string;
  reviews: number;
  average: number;
  positive: number;
  withText: number;
  recent30d: number;
  sharePercent: number;
  mine: boolean;
};

export type ReviewAuthorRank = {
  rows: ReviewAuthorRankRow[];
  reviews: number;
  authors: number;
  average: number;
  positive: number;
  withText: number;
  quiet: boolean;
};

export function summarizeReviewAuthorRank(input: {
  reviews: {
    id: string; userId: string; displayName: string;
    username?: string; rating: number; body?: string;
    createdAt: string; mine?: boolean;
  }[];
  now?: Date;
}): ReviewAuthorRank {
  const now = input.now ?? new Date();
  type Entry = {
    userId: string; displayName: string; reviews: number;
    ratingSum: number; positive: number; withText: number;
    recent30d: number; mine: boolean; latestAt: string;
  };
  const byAuthor = new Map<string, Entry>();
  const seen = new Set<string>();
  let reviews = 0;
  let ratingSum = 0;
  let positive = 0;
  let withText = 0;
  for (const review of input.reviews) {
    if (!review.id || seen.has(review.id) || !review.userId) continue;
    seen.add(review.id);
    reviews += 1;
    const rating = Math.min(5, Math.max(0, review.rating || 0));
    ratingSum += rating;
    if (rating >= 4) positive += 1;
    const hasText = (review.body ?? '').trim().length > 0;
    if (hasText) withText += 1;
    const entry = byAuthor.get(review.userId) ?? {
      userId: review.userId,
      displayName: review.displayName || review.username || '',
      reviews: 0, ratingSum: 0, positive: 0, withText: 0,
      recent30d: 0, mine: review.mine === true, latestAt: review.createdAt,
    };
    entry.reviews += 1;
    entry.ratingSum += rating;
    if (rating >= 4) entry.positive += 1;
    if (hasText) entry.withText += 1;
    if (inPastWindow(timeOf(review.createdAt), now, 30)) {
      entry.recent30d += 1;
    }
    if (review.createdAt > entry.latestAt) {
      entry.latestAt = review.createdAt;
    }
    byAuthor.set(review.userId, entry);
  }
  const rows = [...byAuthor.values()]
    .map((entry): ReviewAuthorRankRow & { latestAt: string } => ({
      userId: entry.userId,
      displayName: entry.displayName,
      reviews: entry.reviews,
      average: entry.reviews === 0 ? 0
        : Math.round((entry.ratingSum / entry.reviews) * 10) / 10,
      positive: entry.positive,
      withText: entry.withText,
      recent30d: entry.recent30d,
      sharePercent: share(entry.reviews, reviews),
      mine: entry.mine,
      latestAt: entry.latestAt,
    }))
    .sort((a, b) => b.reviews - a.reviews
      || b.average - a.average
      || b.withText - a.withText
      || b.latestAt.localeCompare(a.latestAt))
    .slice(0, 5)
    .map(({ latestAt: _latestAt, ...row }) => row);
  return {
    rows,
    reviews,
    authors: byAuthor.size,
    average: reviews === 0 ? 0
      : Math.round((ratingSum / reviews) * 10) / 10,
    positive,
    withText,
    quiet: reviews === 0,
  };
}

// --- 4. Group member follow summary -----------------------------------

export type MemberFollowRow = {
  userId: string;
  displayName: string;
  relation: 'mutual' | 'following' | 'follower' | 'none';
  sharedInterests: string[];
};

export type MemberFollowSummary = {
  rows: MemberFollowRow[];
  members: number;
  following: number;
  followers: number;
  mutual: number;
  notYet: number;
  connectedSharePercent: number;
  quiet: boolean;
};

export function summarizeMemberFollowSummary(input: {
  members: {
    userId: string; displayName: string; username?: string;
    status: string; mine?: boolean; interests?: string[];
    visibility?: string | null;
  }[];
  myUserId: string | null;
  myInterests: string[];
  followingIds: string[];
  followerIds: string[];
}): MemberFollowSummary {
  const following = new Set(input.followingIds);
  const followers = new Set(input.followerIds);
  const myInterests = new Set(
    (input.myInterests ?? []).map(norm).filter(Boolean));
  const seen = new Set<string>();
  const rows: MemberFollowRow[] = [];
  let followingCount = 0;
  let followerCount = 0;
  let mutual = 0;
  for (const member of input.members) {
    if (!member.userId || seen.has(member.userId)
      || member.status !== 'active' || member.mine
      || member.userId === input.myUserId) continue;
    seen.add(member.userId);
    const iFollow = following.has(member.userId);
    const followsMe = followers.has(member.userId);
    if (iFollow) followingCount += 1;
    if (followsMe) followerCount += 1;
    if (iFollow && followsMe) mutual += 1;
    const shared = member.visibility === 'private' ? []
      : [...new Set((member.interests ?? []).map(norm).filter(Boolean))]
        .filter((interest) => myInterests.has(interest));
    rows.push({
      userId: member.userId,
      displayName: member.displayName || member.username || '',
      relation: iFollow && followsMe ? 'mutual'
        : iFollow ? 'following'
          : followsMe ? 'follower' : 'none',
      sharedInterests: shared,
    });
  }
  const rank = { mutual: 0, following: 1, follower: 2, none: 3 };
  rows.sort((a, b) => rank[a.relation] - rank[b.relation]
    || b.sharedInterests.length - a.sharedInterests.length
    || a.displayName.localeCompare(b.displayName));
  const members = rows.length;
  const connected = rows.filter(
    (row) => row.relation !== 'none').length;
  return {
    rows: rows.slice(0, 5),
    members,
    following: followingCount,
    followers: followerCount,
    mutual,
    notYet: members - connected,
    connectedSharePercent: share(connected, members),
    quiet: members === 0,
  };
}

// --- 5. Challenge check-in text trend ---------------------------------

export type CheckinTextTrendWeek = {
  label: 'thisWeek' | 'weeksAgo1' | 'weeksAgo2' | 'weeksAgo3';
  checkins: number;
  withText: number;
  authors: number;
  averageLength: number;
};

export type CheckinTextTrend = {
  weeks: CheckinTextTrendWeek[];
  checkins28d: number;
  withText28d: number;
  withTextSharePercent: number;
  priorWithText28d: number;
  direction: TrendDirection;
  authors28d: number;
  averageLength28d: number;
  quiet: boolean;
};

export function summarizeCheckinTextTrend(input: {
  checkins: {
    id: string; userId: string; body: string;
    createdAt: string; reviewStatus?: string;
  }[];
  now?: Date;
}): CheckinTextTrend {
  const now = input.now ?? new Date();
  const labels: CheckinTextTrendWeek['label'][] = [
    'weeksAgo3', 'weeksAgo2', 'weeksAgo1', 'thisWeek',
  ];
  const buckets = labels.map(() => ({
    checkins: 0, withText: 0, authors: new Set<string>(),
    lengthSum: 0,
  }));
  const seen = new Set<string>();
  const authors28d = new Set<string>();
  let priorWithText28d = 0;
  for (const checkin of input.checkins) {
    if (!checkin.id || seen.has(checkin.id)
      || checkin.reviewStatus === 'rejected') continue;
    const time = timeOf(checkin.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    const ageDays = (now.getTime() - time) / DAY_MS;
    if (ageDays >= 56) continue;
    seen.add(checkin.id);
    const hasText = (checkin.body ?? '').trim().length > 0;
    if (ageDays >= 28) {
      if (hasText) priorWithText28d += 1;
      continue;
    }
    const index = 3 - Math.min(3, Math.floor(ageDays / 7));
    const bucket = buckets[index];
    bucket.checkins += 1;
    if (hasText) {
      bucket.withText += 1;
      bucket.lengthSum += (checkin.body ?? '').trim().length;
      if (checkin.userId) {
        bucket.authors.add(checkin.userId);
        authors28d.add(checkin.userId);
      }
    }
  }
  const weeks = buckets.map((bucket, index): CheckinTextTrendWeek => ({
    label: labels[index],
    checkins: bucket.checkins,
    withText: bucket.withText,
    authors: bucket.authors.size,
    averageLength: bucket.withText === 0 ? 0
      : Math.round(bucket.lengthSum / bucket.withText),
  }));
  const checkins28d = weeks.reduce((sum, week) => sum + week.checkins, 0);
  const withText28d = weeks.reduce((sum, week) => sum + week.withText, 0);
  const lengthSum = buckets.reduce(
    (sum, bucket) => sum + bucket.lengthSum, 0);
  return {
    weeks,
    checkins28d,
    withText28d,
    withTextSharePercent: share(withText28d, checkins28d),
    priorWithText28d,
    direction: directionOf(withText28d, priorWithText28d),
    authors28d: authors28d.size,
    averageLength28d: withText28d === 0 ? 0
      : Math.round(lengthSum / withText28d),
    quiet: checkins28d === 0 && priorWithText28d === 0,
  };
}

// --- 6. My post month --------------------------------------------------

export type MyPostMonth = {
  posts: number;
  priorPosts: number;
  direction: TrendDirection;
  reactions: number;
  priorReactions: number;
  likes: number;
  comments: number;
  photoPosts: number;
  activeDays: number;
  topics: number;
  topTopic: string;
  topPostId: string;
  topPostReactions: number;
  quiet: boolean;
};

export function summarizeMyPostMonth(input: {
  posts: {
    id: string; createdAt: string; likeCount?: number;
    commentCount?: number; topics?: string[]; imageCount?: number;
  }[];
  now?: Date;
}): MyPostMonth {
  const now = input.now ?? new Date();
  const monthStart = new Date(
    now.getFullYear(), now.getMonth(), 1).getTime();
  const priorStart = new Date(
    now.getFullYear(), now.getMonth() - 1, 1).getTime();
  const seen = new Set<string>();
  const days = new Set<string>();
  const topicCounts = new Map<string, number>();
  let posts = 0;
  let priorPosts = 0;
  let reactions = 0;
  let priorReactions = 0;
  let likes = 0;
  let comments = 0;
  let photoPosts = 0;
  let topPostId = '';
  let topPostReactions = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id)) continue;
    const time = timeOf(post.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()
      || time < priorStart) continue;
    seen.add(post.id);
    const postReactions = Math.max(0, post.likeCount || 0)
      + Math.max(0, post.commentCount || 0);
    if (time < monthStart) {
      priorPosts += 1;
      priorReactions += postReactions;
      continue;
    }
    posts += 1;
    reactions += postReactions;
    likes += Math.max(0, post.likeCount || 0);
    comments += Math.max(0, post.commentCount || 0);
    if ((post.imageCount ?? 0) > 0) photoPosts += 1;
    days.add(new Date(time).toDateString());
    for (const topic of new Set(
      (post.topics ?? []).map(norm).filter(Boolean))) {
      topicCounts.set(topic, (topicCounts.get(topic) ?? 0) + 1);
    }
    if (postReactions > topPostReactions) {
      topPostReactions = postReactions;
      topPostId = post.id;
    }
  }
  const topTopic = [...topicCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0]
    ?? '';
  return {
    posts,
    priorPosts,
    direction: directionOf(posts, priorPosts),
    reactions,
    priorReactions,
    likes,
    comments,
    photoPosts,
    activeDays: days.size,
    topics: topicCounts.size,
    topTopic,
    topPostId,
    topPostReactions,
    quiet: posts === 0 && priorPosts === 0,
  };
}

// --- Admin aggregates (counts only) ------------------------------------

export type Batch75AdminMetrics = {
  topicAuthorPosts30d: number | null;
  topicAuthorAuthors30d: number | null;
  topicAuthorKinds30d: number | null;
  meetupCategoryTrendNext28d: number | null;
  meetupCategoryTrendFollowing28d: number | null;
  meetupCategoryTrendKinds56d: number | null;
  reviewAuthorRankReviews90d: number | null;
  reviewAuthorRankAuthors90d: number | null;
  reviewAuthorRankEvents90d: number | null;
  memberFollowSummaryMembers: number | null;
  memberFollowSummaryPairs: number | null;
  memberFollowSummaryGroups: number | null;
  checkinTextTrend28d: number | null;
  checkinTextTrendPrior28d: number | null;
  checkinTextTrendAuthors28d: number | null;
  myPostMonthPosts: number | null;
  myPostMonthAuthors: number | null;
  myPostMonthReactions: number | null;
};

export const BATCH75_ADMIN_UNAVAILABLE: Batch75AdminMetrics = {
  topicAuthorPosts30d: null,
  topicAuthorAuthors30d: null,
  topicAuthorKinds30d: null,
  meetupCategoryTrendNext28d: null,
  meetupCategoryTrendFollowing28d: null,
  meetupCategoryTrendKinds56d: null,
  reviewAuthorRankReviews90d: null,
  reviewAuthorRankAuthors90d: null,
  reviewAuthorRankEvents90d: null,
  memberFollowSummaryMembers: null,
  memberFollowSummaryPairs: null,
  memberFollowSummaryGroups: null,
  checkinTextTrend28d: null,
  checkinTextTrendPrior28d: null,
  checkinTextTrendAuthors28d: null,
  myPostMonthPosts: null,
  myPostMonthAuthors: null,
  myPostMonthReactions: null,
};

export function summarizeBatch75AdminMetrics(input: {
  posts: { id: string; userId: string; createdAt: string }[] | null;
  topics: { postId: string; topic: string }[] | null;
  events: {
    id: string; topic: string; startsAt: string; seed?: boolean;
  }[] | null;
  eventTopicKnown: boolean;
  reviews: {
    id: string; eventId: string; userId: string; createdAt: string;
  }[] | null;
  members: {
    communityId: string; userId: string; status: string;
  }[] | null;
  follows: {
    followerId: string; followedId: string; status: string;
  }[] | null;
  checkins: {
    id: string; userId: string; hasText: boolean;
    createdAt: string; reviewStatus?: string;
  }[] | null;
  checkinTextKnown: boolean;
  likes: { postId: string }[] | null;
  comments: { postId: string }[] | null;
  now?: Date;
}): Batch75AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch75AdminMetrics = { ...BATCH75_ADMIN_UNAVAILABLE };

  const monthStart = new Date(
    now.getFullYear(), now.getMonth(), 1).getTime();
  const monthPostIds = new Set<string>();
  if (input.posts !== null) {
    const seen = new Set<string>();
    const recentIds = new Set<string>();
    const recentAuthors = new Set<string>();
    const monthAuthors = new Set<string>();
    let monthPosts = 0;
    for (const post of input.posts) {
      if (!post.id || seen.has(post.id)) continue;
      const time = timeOf(post.createdAt);
      if (!Number.isFinite(time) || time > now.getTime()) continue;
      seen.add(post.id);
      if (inPastWindow(time, now, 30)) {
        recentIds.add(post.id);
        if (post.userId) recentAuthors.add(post.userId);
      }
      if (time >= monthStart) {
        monthPosts += 1;
        monthPostIds.add(post.id);
        if (post.userId) monthAuthors.add(post.userId);
      }
    }
    metrics.myPostMonthPosts = monthPosts;
    metrics.myPostMonthAuthors = monthAuthors.size;
    if (input.topics !== null) {
      const tagged = new Set<string>();
      const kinds = new Set<string>();
      const authors = new Set<string>();
      const authorByPost = new Map(
        input.posts.map((post) => [post.id, post.userId]));
      for (const row of input.topics) {
        if (!recentIds.has(row.postId)) continue;
        const topic = norm(row.topic);
        if (!topic) continue;
        tagged.add(row.postId);
        kinds.add(topic);
        const author = authorByPost.get(row.postId);
        if (author) authors.add(author);
      }
      metrics.topicAuthorPosts30d = tagged.size;
      metrics.topicAuthorAuthors30d = authors.size;
      metrics.topicAuthorKinds30d = kinds.size;
    }
    if (input.likes !== null && input.comments !== null) {
      let reactions = 0;
      for (const like of input.likes) {
        if (monthPostIds.has(like.postId)) reactions += 1;
      }
      for (const comment of input.comments) {
        if (monthPostIds.has(comment.postId)) reactions += 1;
      }
      metrics.myPostMonthReactions = reactions;
    }
  }

  if (input.events !== null && input.eventTopicKnown) {
    const seen = new Set<string>();
    const kinds = new Set<string>();
    let next28d = 0;
    let following28d = 0;
    for (const event of input.events) {
      if (!event.id || seen.has(event.id) || event.seed) continue;
      const time = timeOf(event.startsAt);
      if (!Number.isFinite(time) || time < now.getTime()
        || time > now.getTime() + 56 * DAY_MS) continue;
      const topic = norm(event.topic);
      if (!topic) continue;
      seen.add(event.id);
      kinds.add(topic);
      if (time <= now.getTime() + 28 * DAY_MS) next28d += 1;
      else following28d += 1;
    }
    metrics.meetupCategoryTrendNext28d = next28d;
    metrics.meetupCategoryTrendFollowing28d = following28d;
    metrics.meetupCategoryTrendKinds56d = kinds.size;
  }

  if (input.reviews !== null) {
    const seen = new Set<string>();
    const authors = new Set<string>();
    const events = new Set<string>();
    let reviews = 0;
    for (const review of input.reviews) {
      if (!review.id || seen.has(review.id)) continue;
      if (!inPastWindow(timeOf(review.createdAt), now, 90)) continue;
      seen.add(review.id);
      reviews += 1;
      if (review.userId) authors.add(review.userId);
      if (review.eventId) events.add(review.eventId);
    }
    metrics.reviewAuthorRankReviews90d = reviews;
    metrics.reviewAuthorRankAuthors90d = authors.size;
    metrics.reviewAuthorRankEvents90d = events.size;
  }

  if (input.members !== null) {
    const activeByGroup = new Map<string, Set<string>>();
    const activeMembers = new Set<string>();
    for (const member of input.members) {
      if (!member.communityId || !member.userId
        || member.status !== 'active') continue;
      const set = activeByGroup.get(member.communityId)
        ?? new Set<string>();
      set.add(member.userId);
      activeByGroup.set(member.communityId, set);
      activeMembers.add(member.userId);
    }
    metrics.memberFollowSummaryMembers = activeMembers.size;
    if (input.follows !== null) {
      const pairs = new Set<string>();
      const groups = new Set<string>();
      for (const follow of input.follows) {
        if (!follow.followerId || !follow.followedId
          || follow.followerId === follow.followedId
          || follow.status !== 'active') continue;
        for (const [groupId, members] of activeByGroup) {
          if (members.has(follow.followerId)
            && members.has(follow.followedId)) {
            pairs.add(
              `${follow.followerId}:${follow.followedId}`);
            groups.add(groupId);
          }
        }
      }
      metrics.memberFollowSummaryPairs = pairs.size;
      metrics.memberFollowSummaryGroups = groups.size;
    }
  }

  if (input.checkins !== null && input.checkinTextKnown) {
    const seen = new Set<string>();
    const authors = new Set<string>();
    let current = 0;
    let prior = 0;
    for (const checkin of input.checkins) {
      if (!checkin.id || seen.has(checkin.id) || !checkin.hasText
        || checkin.reviewStatus === 'rejected') continue;
      const time = timeOf(checkin.createdAt);
      if (!Number.isFinite(time) || time > now.getTime()) continue;
      const ageDays = (now.getTime() - time) / DAY_MS;
      if (ageDays >= 56) continue;
      seen.add(checkin.id);
      if (ageDays < 28) {
        current += 1;
        if (checkin.userId) authors.add(checkin.userId);
      } else {
        prior += 1;
      }
    }
    metrics.checkinTextTrend28d = current;
    metrics.checkinTextTrendPrior28d = prior;
    metrics.checkinTextTrendAuthors28d = authors.size;
  }

  return metrics;
}
