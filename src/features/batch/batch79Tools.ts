/**
 * Batch unit 79 pure logic, six units in one PR, no migration:
 * 1. Feed comment topics: comments on recent posts, grouped by
 *    the post's declared topics. A multi-topic post's comments
 *    count once per topic, stated in the UI; sample and
 *    scheduled posts never count.
 * 2. Explore group region trend: real groups placed by where
 *    their meetups happen in the next 28 days against the
 *    following 28. A group with no located meetup in that
 *    window stays unplaced, never guessed.
 * 3. Meetup review region trend: reviews in the last 28 days
 *    against the prior 28, by the author's declared city.
 *    Private profiles and undeclared cities stay unknown.
 * 4. Group member interest trend: interests of members who
 *    joined in the last 28 days against earlier active
 *    members, plus who wrote on the board recently. Private
 *    profiles' interests stay unknown to others.
 * 5. Participant interest trend: check-ins in the last 7 days
 *    against the prior 7, grouped by declared interests.
 *    Rejected check-ins never count.
 * 6. My comment month: my comments this calendar month
 *    against last month. Bodies are measured, never quoted.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles, topics,
 * cities, interests and bodies are never reported.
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

function monthBounds(now: Date) {
  return {
    monthStart: new Date(now.getFullYear(), now.getMonth(), 1).getTime(),
    nextMonthStart: new Date(
      now.getFullYear(), now.getMonth() + 1, 1).getTime(),
    priorStart: new Date(
      now.getFullYear(), now.getMonth() - 1, 1).getTime(),
  };
}

function cleanList(values: string[] | undefined): string[] {
  return [...new Set((values ?? []).map(norm).filter(Boolean))];
}

// --- 1. Feed comment topics --------------------------------------------

export type CommentTopicRow = {
  topic: string;
  comments: number;
  posts: number;
  authors: number;
  sharePercent: number;
  averagePerPost: number;
  recent7dComments: number;
  representativePostId: string;
};

export type CommentTopicSummary = {
  rows: CommentTopicRow[];
  comments: number;
  attributedComments: number;
  posts: number;
  authors: number;
  kinds: number;
  untopicedComments: number;
  untopicedPosts: number;
  quiet: boolean;
};

export function summarizeCommentTopics(input: {
  posts: {
    id: string; authorId: string; createdAt: string;
    commentCount: number; topics: string[];
    sample?: boolean; scheduledAt?: string | null;
  }[];
  now?: Date;
}): CommentTopicSummary {
  const now = input.now ?? new Date();
  const byTopic = new Map<string, {
    comments: number; posts: Set<string>; authors: Set<string>;
    recent7dComments: number; representativePostId: string;
    representativeComments: number;
  }>();
  const seen = new Set<string>();
  const authors = new Set<string>();
  let comments = 0;
  let attributedComments = 0;
  let posts = 0;
  let untopicedComments = 0;
  let untopicedPosts = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.sample
      || post.scheduledAt) continue;
    const time = timeOf(post.createdAt);
    if (!inPastWindow(time, now, 30)) continue;
    const count = Math.max(0, Math.floor(post.commentCount || 0));
    if (count === 0) continue;
    seen.add(post.id);
    posts += 1;
    comments += count;
    if (post.authorId) authors.add(post.authorId);
    const topics = cleanList(post.topics);
    if (topics.length === 0) {
      untopicedComments += count;
      untopicedPosts += 1;
      continue;
    }
    for (const topic of topics) {
      attributedComments += count;
      const entry = byTopic.get(topic) ?? {
        comments: 0, posts: new Set<string>(),
        authors: new Set<string>(), recent7dComments: 0,
        representativePostId: '', representativeComments: -1,
      };
      entry.comments += count;
      entry.posts.add(post.id);
      if (post.authorId) entry.authors.add(post.authorId);
      if (inPastWindow(time, now, 7)) {
        entry.recent7dComments += count;
      }
      if (count > entry.representativeComments) {
        entry.representativeComments = count;
        entry.representativePostId = post.id;
      }
      byTopic.set(topic, entry);
    }
  }
  const rows = [...byTopic.entries()].map(([topic, entry]) => ({
    topic,
    comments: entry.comments,
    posts: entry.posts.size,
    authors: entry.authors.size,
    sharePercent: share(entry.comments, attributedComments),
    averagePerPost: entry.posts.size === 0 ? 0
      : Math.round((entry.comments / entry.posts.size) * 10) / 10,
    recent7dComments: entry.recent7dComments,
    representativePostId: entry.representativePostId,
  })).sort((a, b) => b.comments - a.comments
    || b.posts - a.posts || a.topic.localeCompare(b.topic))
    .slice(0, 5);
  return {
    rows,
    comments,
    attributedComments,
    posts,
    authors: authors.size,
    kinds: byTopic.size,
    untopicedComments,
    untopicedPosts,
    quiet: comments === 0,
  };
}

// --- 2. Explore group region trend -------------------------------------

export type GroupRegionTrendRow = {
  region: string;
  groupsNext: number;
  groupsFollowing: number;
  meetupsNext: number;
  meetupsFollowing: number;
  goingNext: number;
  direction: TrendDirection;
  representativeGroupId: string;
  representativeGroupName: string;
};

export type GroupRegionTrend = {
  rows: GroupRegionTrendRow[];
  groups: number;
  placedGroups: number;
  unplacedGroups: number;
  meetupsNext: number;
  meetupsFollowing: number;
  kinds: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeGroupRegionTrend(input: {
  groups: {
    id: string; name: string; member?: boolean;
    sample?: boolean; seed?: boolean; status?: string;
  }[];
  meetups: {
    id: string; communityId: string; region: string | null;
    startsAt: string; goingCount?: number;
    sample?: boolean; seed?: boolean;
  }[];
  now?: Date;
}): GroupRegionTrend {
  const now = input.now ?? new Date();
  const groups = new Map<string, { name: string }>();
  for (const group of input.groups) {
    if (!group.id || group.sample || group.seed
      || group.status === 'archived') continue;
    groups.set(group.id, { name: group.name });
  }
  const byRegion = new Map<string, {
    groupsNext: Set<string>; groupsFollowing: Set<string>;
    meetupsNext: number; meetupsFollowing: number;
    goingNext: number; nextByGroup: Map<string, number>;
  }>();
  const placed = new Set<string>();
  const seenMeetups = new Set<string>();
  let meetupsNext = 0;
  let meetupsFollowing = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seenMeetups.has(meetup.id)
      || meetup.sample || meetup.seed
      || !groups.has(meetup.communityId)) continue;
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()
      || time >= now.getTime() + 56 * DAY_MS) continue;
    const region = norm(meetup.region ?? '');
    if (!region) continue;
    seenMeetups.add(meetup.id);
    placed.add(meetup.communityId);
    const next = time < now.getTime() + 28 * DAY_MS;
    const entry = byRegion.get(region) ?? {
      groupsNext: new Set<string>(),
      groupsFollowing: new Set<string>(),
      meetupsNext: 0, meetupsFollowing: 0, goingNext: 0,
      nextByGroup: new Map<string, number>(),
    };
    if (next) {
      meetupsNext += 1;
      entry.meetupsNext += 1;
      entry.groupsNext.add(meetup.communityId);
      entry.goingNext += Math.max(0, meetup.goingCount || 0);
      entry.nextByGroup.set(meetup.communityId,
        (entry.nextByGroup.get(meetup.communityId) ?? 0) + 1);
    } else {
      meetupsFollowing += 1;
      entry.meetupsFollowing += 1;
      entry.groupsFollowing.add(meetup.communityId);
    }
    byRegion.set(region, entry);
  }
  const rows = [...byRegion.entries()].map(([region, entry]) => {
    const representative = [...entry.nextByGroup.entries()]
      .sort((a, b) => b[1] - a[1])[0];
    return {
      region,
      groupsNext: entry.groupsNext.size,
      groupsFollowing: entry.groupsFollowing.size,
      meetupsNext: entry.meetupsNext,
      meetupsFollowing: entry.meetupsFollowing,
      goingNext: entry.goingNext,
      direction: directionOf(entry.meetupsFollowing, entry.meetupsNext),
      representativeGroupId: representative?.[0] ?? '',
      representativeGroupName: representative
        ? groups.get(representative[0])?.name ?? '' : '',
    };
  }).sort((a, b) => b.meetupsNext - a.meetupsNext
    || b.meetupsFollowing - a.meetupsFollowing
    || a.region.localeCompare(b.region)).slice(0, 5);
  return {
    rows,
    groups: groups.size,
    placedGroups: placed.size,
    unplacedGroups: groups.size - placed.size,
    meetupsNext,
    meetupsFollowing,
    kinds: byRegion.size,
    direction: directionOf(meetupsFollowing, meetupsNext),
    quiet: placed.size === 0,
  };
}

// --- 3. Meetup review region trend -------------------------------------

export type ReviewRegionTrendRow = {
  city: string;
  recent: number;
  prior: number;
  recentSharePercent: number;
  priorSharePercent: number;
  averageRating: number;
  positive: number;
  authors: number;
  direction: TrendDirection;
  mine: boolean;
};

export type ReviewRegionTrend = {
  rows: ReviewRegionTrendRow[];
  recent: number;
  prior: number;
  knownRecent: number;
  knownPrior: number;
  kinds: number;
  unknown: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeReviewRegionTrend(input: {
  reviews: {
    id: string; userId: string; rating: number;
    createdAt: string; mine?: boolean;
  }[];
  cities: Record<string, string>;
  now?: Date;
}): ReviewRegionTrend {
  const now = input.now ?? new Date();
  const byCity = new Map<string, {
    recent: number; prior: number; ratingSum: number;
    positive: number; authors: Set<string>; mine: boolean;
  }>();
  const seen = new Set<string>();
  let recent = 0;
  let prior = 0;
  let knownRecent = 0;
  let knownPrior = 0;
  let unknown = 0;
  for (const review of input.reviews) {
    if (!review.id || seen.has(review.id)) continue;
    const time = timeOf(review.createdAt);
    const isRecent = inPastWindow(time, now, 28);
    const isPrior = Number.isFinite(time)
      && time >= now.getTime() - 56 * DAY_MS
      && time < now.getTime() - 28 * DAY_MS;
    if (!isRecent && !isPrior) continue;
    seen.add(review.id);
    if (isRecent) recent += 1;
    else prior += 1;
    const city = norm(input.cities[review.userId] ?? '');
    if (!city) {
      unknown += 1;
      continue;
    }
    if (isRecent) knownRecent += 1;
    else knownPrior += 1;
    const entry = byCity.get(city) ?? {
      recent: 0, prior: 0, ratingSum: 0, positive: 0,
      authors: new Set<string>(), mine: false,
    };
    if (isRecent) entry.recent += 1;
    else entry.prior += 1;
    entry.ratingSum += Math.min(5, Math.max(0, review.rating || 0));
    if (review.rating >= 4) entry.positive += 1;
    if (review.userId) entry.authors.add(review.userId);
    if (review.mine) entry.mine = true;
    byCity.set(city, entry);
  }
  const rows = [...byCity.entries()].map(([city, entry]) => ({
    city,
    recent: entry.recent,
    prior: entry.prior,
    recentSharePercent: share(entry.recent, knownRecent),
    priorSharePercent: share(entry.prior, knownPrior),
    averageRating: entry.recent + entry.prior === 0 ? 0
      : Math.round((entry.ratingSum
        / (entry.recent + entry.prior)) * 10) / 10,
    positive: entry.positive,
    authors: entry.authors.size,
    direction: directionOf(entry.recent, entry.prior),
    mine: entry.mine,
  })).sort((a, b) => b.recent - a.recent || b.prior - a.prior
    || a.city.localeCompare(b.city)).slice(0, 5);
  return {
    rows,
    recent,
    prior,
    knownRecent,
    knownPrior,
    kinds: byCity.size,
    unknown,
    direction: directionOf(recent, prior),
    quiet: knownRecent + knownPrior === 0,
  };
}

// --- 4. Group member interest trend ------------------------------------

export type MemberInterestTrendRow = {
  interest: string;
  recentMembers: number;
  earlierMembers: number;
  recentSharePercent: number;
  earlierSharePercent: number;
  activeAuthors28d: number;
  direction: TrendDirection;
  mine: boolean;
};

export type MemberInterestTrend = {
  rows: MemberInterestTrendRow[];
  recentMembers: number;
  earlierMembers: number;
  knownRecent: number;
  knownEarlier: number;
  kinds: number;
  unknown: number;
  unknownJoinDate: number;
  quiet: boolean;
};

export function summarizeMemberInterestTrend(input: {
  members: {
    userId: string; status: string; joinedAt?: string | null;
    interests?: string[]; visibility?: string | null;
    mine?: boolean;
  }[];
  posts: {
    id: string; userId: string; createdAt: string; kind?: string;
  }[];
  now?: Date;
}): MemberInterestTrend {
  const now = input.now ?? new Date();
  const activeAuthors = new Set<string>();
  for (const post of input.posts) {
    if (post.kind === 'announcement') continue;
    if (inPastWindow(timeOf(post.createdAt), now, 28)
      && post.userId) activeAuthors.add(post.userId);
  }
  const byInterest = new Map<string, {
    recent: Set<string>; earlier: Set<string>;
    active: Set<string>; mine: boolean;
  }>();
  const seen = new Set<string>();
  let recentMembers = 0;
  let earlierMembers = 0;
  let knownRecent = 0;
  let knownEarlier = 0;
  let unknown = 0;
  let unknownJoinDate = 0;
  for (const member of input.members) {
    if (!member.userId || seen.has(member.userId)
      || member.status !== 'active') continue;
    seen.add(member.userId);
    const joined = member.joinedAt ? timeOf(member.joinedAt) : NaN;
    if (!Number.isFinite(joined) || joined > now.getTime()) {
      unknownJoinDate += 1;
      continue;
    }
    const recent = joined >= now.getTime() - 28 * DAY_MS;
    if (recent) recentMembers += 1;
    else earlierMembers += 1;
    const interests = member.visibility === 'private' && !member.mine
      ? [] : cleanList(member.interests);
    if (interests.length === 0) {
      unknown += 1;
      continue;
    }
    if (recent) knownRecent += 1;
    else knownEarlier += 1;
    for (const interest of interests) {
      const entry = byInterest.get(interest) ?? {
        recent: new Set<string>(), earlier: new Set<string>(),
        active: new Set<string>(), mine: false,
      };
      (recent ? entry.recent : entry.earlier).add(member.userId);
      if (activeAuthors.has(member.userId)) {
        entry.active.add(member.userId);
      }
      if (member.mine) entry.mine = true;
      byInterest.set(interest, entry);
    }
  }
  const rows = [...byInterest.entries()].map(([interest, entry]) => ({
    interest,
    recentMembers: entry.recent.size,
    earlierMembers: entry.earlier.size,
    recentSharePercent: share(entry.recent.size, knownRecent),
    earlierSharePercent: share(entry.earlier.size, knownEarlier),
    activeAuthors28d: entry.active.size,
    direction: directionOf(
      share(entry.recent.size, knownRecent),
      share(entry.earlier.size, knownEarlier)),
    mine: entry.mine,
  })).sort((a, b) => b.recentMembers - a.recentMembers
    || b.earlierMembers - a.earlierMembers
    || a.interest.localeCompare(b.interest)).slice(0, 5);
  return {
    rows,
    recentMembers,
    earlierMembers,
    knownRecent,
    knownEarlier,
    kinds: byInterest.size,
    unknown,
    unknownJoinDate,
    quiet: knownRecent + knownEarlier === 0,
  };
}

// --- 5. Participant interest trend -------------------------------------

export type ParticipantInterestTrendRow = {
  interest: string;
  participants: number;
  checkinsRecent: number;
  checkinsPrior: number;
  activeRecent: number;
  averageProgress: number;
  completed: number;
  direction: TrendDirection;
  mine: boolean;
};

export type ParticipantInterestTrend = {
  rows: ParticipantInterestTrendRow[];
  checkinsRecent: number;
  checkinsPrior: number;
  knownRecent: number;
  knownPrior: number;
  kinds: number;
  unknown: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeParticipantInterestTrend(input: {
  participants: {
    userId: string; progress: number; completed: boolean;
    mine: boolean;
  }[];
  interests: Record<string, string[]>;
  checkins: {
    id?: string; userId: string; createdAt: string;
    reviewStatus?: string | null;
  }[];
  now?: Date;
}): ParticipantInterestTrend {
  const now = input.now ?? new Date();
  const participantById = new Map(
    input.participants.filter((p) => p.userId)
      .map((p) => [p.userId, p]));
  const interestsOf = (userId: string) =>
    cleanList(input.interests[userId]);
  const byInterest = new Map<string, {
    participants: Set<string>; recent: number; prior: number;
    active: Set<string>; progressSum: number; completed: number;
    mine: boolean;
  }>();
  for (const participant of participantById.values()) {
    for (const interest of interestsOf(participant.userId)) {
      const entry = byInterest.get(interest) ?? {
        participants: new Set<string>(), recent: 0, prior: 0,
        active: new Set<string>(), progressSum: 0, completed: 0,
        mine: false,
      };
      entry.participants.add(participant.userId);
      entry.progressSum += Math.min(
        100, Math.max(0, participant.progress || 0));
      if (participant.completed) entry.completed += 1;
      if (participant.mine) entry.mine = true;
      byInterest.set(interest, entry);
    }
  }
  let checkinsRecent = 0;
  let checkinsPrior = 0;
  let knownRecent = 0;
  let knownPrior = 0;
  let unknown = 0;
  for (const checkin of input.checkins) {
    if (!participantById.has(checkin.userId)
      || checkin.reviewStatus === 'rejected') continue;
    const time = timeOf(checkin.createdAt);
    const recent = inPastWindow(time, now, 7);
    const prior = Number.isFinite(time)
      && time >= now.getTime() - 14 * DAY_MS
      && time < now.getTime() - 7 * DAY_MS;
    if (!recent && !prior) continue;
    if (recent) checkinsRecent += 1;
    else checkinsPrior += 1;
    const interests = interestsOf(checkin.userId);
    if (interests.length === 0) {
      unknown += 1;
      continue;
    }
    if (recent) knownRecent += 1;
    else knownPrior += 1;
    for (const interest of interests) {
      const entry = byInterest.get(interest);
      if (!entry) continue;
      if (recent) {
        entry.recent += 1;
        entry.active.add(checkin.userId);
      } else {
        entry.prior += 1;
      }
    }
  }
  const rows = [...byInterest.entries()].map(([interest, entry]) => ({
    interest,
    participants: entry.participants.size,
    checkinsRecent: entry.recent,
    checkinsPrior: entry.prior,
    activeRecent: entry.active.size,
    averageProgress: entry.participants.size === 0 ? 0
      : Math.round(entry.progressSum / entry.participants.size),
    completed: entry.completed,
    direction: directionOf(entry.recent, entry.prior),
    mine: entry.mine,
  })).filter((row) => row.checkinsRecent + row.checkinsPrior > 0)
    .sort((a, b) => b.checkinsRecent - a.checkinsRecent
      || b.checkinsPrior - a.checkinsPrior
      || a.interest.localeCompare(b.interest)).slice(0, 5);
  return {
    rows,
    checkinsRecent,
    checkinsPrior,
    knownRecent,
    knownPrior,
    kinds: rows.length,
    unknown,
    direction: directionOf(checkinsRecent, checkinsPrior),
    quiet: knownRecent + knownPrior === 0,
  };
}

// --- 6. My comment month -----------------------------------------------

export type MyCommentMonth = {
  commentsMonth: number;
  priorComments: number;
  direction: TrendDirection;
  replies: number;
  topLevel: number;
  posts: number;
  activeDays: number;
  averageLength: number;
  longestLength: number;
  today: number;
  quiet: boolean;
};

export function summarizeMyCommentMonth(input: {
  comments: {
    id: string; postId: string; parentId: string | null;
    body: string; createdAt: string;
  }[] | null;
  now?: Date;
}): MyCommentMonth {
  const now = input.now ?? new Date();
  const { monthStart, nextMonthStart, priorStart } = monthBounds(now);
  const seen = new Set<string>();
  const posts = new Set<string>();
  const days = new Set<string>();
  let commentsMonth = 0;
  let priorComments = 0;
  let replies = 0;
  let lengthSum = 0;
  let longestLength = 0;
  let today = 0;
  const todayKey = now.toDateString();
  for (const comment of input.comments ?? []) {
    if (!comment.id || seen.has(comment.id)) continue;
    const time = timeOf(comment.createdAt);
    if (!Number.isFinite(time)) continue;
    if (time >= priorStart && time < monthStart) {
      seen.add(comment.id);
      priorComments += 1;
      continue;
    }
    if (time < monthStart || time >= nextMonthStart
      || time > now.getTime()) continue;
    seen.add(comment.id);
    commentsMonth += 1;
    if (comment.parentId) replies += 1;
    if (comment.postId) posts.add(comment.postId);
    const date = new Date(time);
    days.add(date.toDateString());
    if (date.toDateString() === todayKey) today += 1;
    const length = (comment.body ?? '').trim().length;
    lengthSum += length;
    longestLength = Math.max(longestLength, length);
  }
  return {
    commentsMonth,
    priorComments,
    direction: directionOf(commentsMonth, priorComments),
    replies,
    topLevel: commentsMonth - replies,
    posts: posts.size,
    activeDays: days.size,
    averageLength: commentsMonth === 0 ? 0
      : Math.round(lengthSum / commentsMonth),
    longestLength,
    today,
    quiet: input.comments === null
      || (commentsMonth === 0 && priorComments === 0),
  };
}

// --- Admin aggregates ----------------------------------------------------

export type Batch79AdminMetrics = {
  commentTopicComments30d: number | null;
  commentTopicPosts30d: number | null;
  commentTopicKinds30d: number | null;
  groupRegionTrendGroups: number | null;
  groupRegionTrendNext28d: number | null;
  groupRegionTrendFollowing28d: number | null;
  reviewRegionTrend28d: number | null;
  reviewRegionTrendPrior28d: number | null;
  reviewRegionTrendKinds: number | null;
  memberInterestTrendRecent28d: number | null;
  memberInterestTrendEarlier: number | null;
  memberInterestTrendKinds: number | null;
  participantInterestTrendCheckins7d: number | null;
  participantInterestTrendPrior7d: number | null;
  participantInterestTrendKinds: number | null;
  myCommentMonthComments: number | null;
  myCommentMonthMembers: number | null;
  myCommentMonthPosts: number | null;
};

export const BATCH79_ADMIN_UNAVAILABLE: Batch79AdminMetrics = {
  commentTopicComments30d: null,
  commentTopicPosts30d: null,
  commentTopicKinds30d: null,
  groupRegionTrendGroups: null,
  groupRegionTrendNext28d: null,
  groupRegionTrendFollowing28d: null,
  reviewRegionTrend28d: null,
  reviewRegionTrendPrior28d: null,
  reviewRegionTrendKinds: null,
  memberInterestTrendRecent28d: null,
  memberInterestTrendEarlier: null,
  memberInterestTrendKinds: null,
  participantInterestTrendCheckins7d: null,
  participantInterestTrendPrior7d: null,
  participantInterestTrendKinds: null,
  myCommentMonthComments: null,
  myCommentMonthMembers: null,
  myCommentMonthPosts: null,
};

export function summarizeBatch79AdminMetrics(input: {
  posts: {
    id: string; createdAt: string; commentCount: number;
    topics: string[];
  }[] | null;
  postTopicsKnown: boolean;
  groups: { id: string; seed?: boolean; status?: string }[] | null;
  meetups: {
    id: string; communityId: string; region: string | null;
    startsAt: string; seed?: boolean;
  }[] | null;
  reviews: {
    id: string; userId: string; createdAt: string;
    city: string; visibility?: string | null;
  }[] | null;
  reviewCityKnown: boolean;
  members: {
    communityId: string; userId: string; status: string;
    joinedAt: string; interests: string[];
    visibility?: string | null;
  }[] | null;
  memberInterestKnown: boolean;
  checkins: {
    id: string; userId: string; createdAt: string;
    interests: string[]; visibility?: string | null;
    reviewStatus?: string;
  }[] | null;
  checkinInterestKnown: boolean;
  comments: {
    id: string; userId: string; postId: string; createdAt: string;
  }[] | null;
  now?: Date;
}): Batch79AdminMetrics {
  const now = input.now ?? new Date();
  const { monthStart, nextMonthStart } = monthBounds(now);

  let commentTopicComments30d: number | null = null;
  let commentTopicPosts30d: number | null = null;
  let commentTopicKinds30d: number | null = null;
  if (input.posts !== null && input.postTopicsKnown) {
    const summary = summarizeCommentTopics({
      posts: input.posts.map((post) => ({
        ...post, authorId: '',
      })),
      now,
    });
    commentTopicComments30d = summary.attributedComments;
    commentTopicPosts30d = summary.posts - summary.untopicedPosts;
    commentTopicKinds30d = summary.kinds;
  }

  let groupRegionTrendGroups: number | null = null;
  let groupRegionTrendNext28d: number | null = null;
  let groupRegionTrendFollowing28d: number | null = null;
  if (input.groups !== null && input.meetups !== null) {
    const summary = summarizeGroupRegionTrend({
      groups: input.groups.map((group) => ({
        ...group, name: '',
      })),
      meetups: input.meetups,
      now,
    });
    groupRegionTrendGroups = summary.placedGroups;
    groupRegionTrendNext28d = summary.meetupsNext;
    groupRegionTrendFollowing28d = summary.meetupsFollowing;
  }

  let reviewRegionTrend28d: number | null = null;
  let reviewRegionTrendPrior28d: number | null = null;
  let reviewRegionTrendKinds: number | null = null;
  if (input.reviews !== null && input.reviewCityKnown) {
    const cities: Record<string, string> = {};
    for (const review of input.reviews) {
      if (review.visibility !== 'private') {
        cities[review.userId] = review.city;
      }
    }
    const summary = summarizeReviewRegionTrend({
      reviews: input.reviews.map((review) => ({
        ...review, rating: 0,
      })),
      cities,
      now,
    });
    reviewRegionTrend28d = summary.knownRecent;
    reviewRegionTrendPrior28d = summary.knownPrior;
    reviewRegionTrendKinds = summary.kinds;
  }

  let memberInterestTrendRecent28d: number | null = null;
  let memberInterestTrendEarlier: number | null = null;
  let memberInterestTrendKinds: number | null = null;
  if (input.members !== null && input.memberInterestKnown) {
    const byGroup = new Map<string, typeof input.members>();
    for (const member of input.members) {
      const list = byGroup.get(member.communityId) ?? [];
      list.push(member);
      byGroup.set(member.communityId, list);
    }
    let recent = 0;
    let earlier = 0;
    const kinds = new Set<string>();
    for (const members of byGroup.values()) {
      const summary = summarizeMemberInterestTrend({
        members: members.map((member) => ({
          ...member,
          interests: member.visibility === 'private'
            ? [] : member.interests,
        })),
        posts: [],
        now,
      });
      recent += summary.knownRecent;
      earlier += summary.knownEarlier;
      for (const row of summary.rows) kinds.add(row.interest);
      // Rows are capped at five per group; recount kinds fully.
      for (const member of members) {
        if (member.status !== 'active'
          || member.visibility === 'private') continue;
        const joined = timeOf(member.joinedAt);
        if (!Number.isFinite(joined) || joined > now.getTime()) {
          continue;
        }
        for (const interest of cleanList(member.interests)) {
          kinds.add(interest);
        }
      }
    }
    memberInterestTrendRecent28d = recent;
    memberInterestTrendEarlier = earlier;
    memberInterestTrendKinds = kinds.size;
  }

  let participantInterestTrendCheckins7d: number | null = null;
  let participantInterestTrendPrior7d: number | null = null;
  let participantInterestTrendKinds: number | null = null;
  if (input.checkins !== null && input.checkinInterestKnown) {
    const interests: Record<string, string[]> = {};
    const participantIds = new Set<string>();
    for (const checkin of input.checkins) {
      participantIds.add(checkin.userId);
      if (checkin.visibility !== 'private') {
        interests[checkin.userId] = checkin.interests;
      }
    }
    const summary = summarizeParticipantInterestTrend({
      participants: [...participantIds].map((userId) => ({
        userId, progress: 0, completed: false, mine: false,
      })),
      interests,
      checkins: input.checkins,
      now,
    });
    participantInterestTrendCheckins7d = summary.knownRecent;
    participantInterestTrendPrior7d = summary.knownPrior;
    participantInterestTrendKinds = summary.kinds;
  }

  let myCommentMonthComments: number | null = null;
  let myCommentMonthMembers: number | null = null;
  let myCommentMonthPosts: number | null = null;
  if (input.comments !== null) {
    const seen = new Set<string>();
    const members = new Set<string>();
    const posts = new Set<string>();
    let count = 0;
    for (const comment of input.comments) {
      if (!comment.id || seen.has(comment.id)) continue;
      const time = timeOf(comment.createdAt);
      if (!Number.isFinite(time) || time < monthStart
        || time >= nextMonthStart || time > now.getTime()) continue;
      seen.add(comment.id);
      count += 1;
      if (comment.userId) members.add(comment.userId);
      if (comment.postId) posts.add(comment.postId);
    }
    myCommentMonthComments = count;
    myCommentMonthMembers = members.size;
    myCommentMonthPosts = posts.size;
  }

  return {
    commentTopicComments30d,
    commentTopicPosts30d,
    commentTopicKinds30d,
    groupRegionTrendGroups,
    groupRegionTrendNext28d,
    groupRegionTrendFollowing28d,
    reviewRegionTrend28d,
    reviewRegionTrendPrior28d,
    reviewRegionTrendKinds,
    memberInterestTrendRecent28d,
    memberInterestTrendEarlier,
    memberInterestTrendKinds,
    participantInterestTrendCheckins7d,
    participantInterestTrendPrior7d,
    participantInterestTrendKinds,
    myCommentMonthComments,
    myCommentMonthMembers,
    myCommentMonthPosts,
  };
}
