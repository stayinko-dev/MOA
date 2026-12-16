import { regionOfLocation } from '../explore/exploreBrowse';

/**
 * Batch unit 67 pure logic, six units in one PR, no migration:
 * 1. Feed author activity: real authors ranked from loaded
 *    posts. Sample and scheduled posts never count.
 * 2. Explore meetup region ranking: upcoming real meetups by
 *    the region read from their place text. No coordinates.
 * 3. Meetup review rating trend: recent 30 days against the
 *    previous 30 days, from real ratings only.
 * 4. Group member roles: active host/moderator/member counts,
 *    pending requests and members per manager.
 * 5. Challenge participant follow picks: participants I do
 *    not follow yet, shared declared interests first.
 * 6. My interest activity: my own posts against my declared
 *    interests, including interests with no posts yet.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles and bodies
 * are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function dedupeTopics(topics: string[]): [string, string][] {
  return [...new Map(topics
    .map((topic): [string, string] => [norm(topic), topic.trim()])
    .filter(([key]) => key !== '')).entries()];
}

// --- 1. Feed author activity ------------------------------------------

export type AuthorActivityRow = {
  authorId: string;
  displayName: string;
  posts30d: number;
  posts7d: number;
  reactions: number;
  photoPosts: number;
  topics: string[];
  mine: boolean;
  lastAt: string;
};

export type AuthorActivity = {
  rows: AuthorActivityRow[];
  authors: number;
  posts30d: number;
  postsPrev30d: number;
  active7d: number;
  reactions30d: number;
  photoPosts30d: number;
  topSharePercent: number;
  quiet: boolean;
};

export function summarizeAuthorActivity(input: {
  posts: {
    id: string; authorId: string; displayName: string;
    createdAt: string; likeCount: number; commentCount: number;
    topics: string[]; imageCount: number; mine: boolean;
    sample: boolean; scheduledAt?: string | null;
  }[];
  now?: Date;
}): AuthorActivity {
  const now = input.now ?? new Date();
  const since7 = now.getTime() - 7 * DAY_MS;
  const since30 = now.getTime() - 30 * DAY_MS;
  const since60 = now.getTime() - 60 * DAY_MS;
  type Bucket = AuthorActivityRow & { topicKeys: Set<string> };
  const byAuthor = new Map<string, Bucket>();
  const seen = new Set<string>();
  let posts30d = 0;
  let postsPrev30d = 0;
  let reactions30d = 0;
  let photoPosts30d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.sample
      || post.scheduledAt || !post.authorId) continue;
    seen.add(post.id);
    const time = timeOf(post.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    if (time < since60) continue;
    if (time < since30) {
      postsPrev30d += 1;
      continue;
    }
    posts30d += 1;
    const reactions = Math.max(0, post.likeCount)
      + Math.max(0, post.commentCount);
    reactions30d += reactions;
    if (post.imageCount > 0) photoPosts30d += 1;
    const bucket = byAuthor.get(post.authorId) ?? {
      authorId: post.authorId,
      displayName: post.displayName,
      posts30d: 0, posts7d: 0, reactions: 0, photoPosts: 0,
      topics: [], mine: post.mine, lastAt: post.createdAt,
      topicKeys: new Set<string>(),
    };
    bucket.posts30d += 1;
    if (time >= since7) bucket.posts7d += 1;
    bucket.reactions += reactions;
    if (post.imageCount > 0) bucket.photoPosts += 1;
    if (post.createdAt > bucket.lastAt) bucket.lastAt = post.createdAt;
    for (const [key, label] of dedupeTopics(post.topics)) {
      if (!bucket.topicKeys.has(key) && bucket.topics.length < 3) {
        bucket.topicKeys.add(key);
        bucket.topics.push(label);
      }
    }
    byAuthor.set(post.authorId, bucket);
  }
  const rows = [...byAuthor.values()]
    .map(({ topicKeys: _keys, ...row }) => row)
    .sort((a, b) => b.posts30d - a.posts30d
      || b.reactions - a.reactions
      || b.lastAt.localeCompare(a.lastAt)
      || a.displayName.localeCompare(b.displayName));
  const topPosts = rows[0]?.posts30d ?? 0;
  return {
    rows: rows.slice(0, 5),
    authors: rows.length,
    posts30d,
    postsPrev30d,
    active7d: rows.filter((row) => row.posts7d > 0).length,
    reactions30d,
    photoPosts30d,
    topSharePercent: posts30d === 0
      ? 0 : Math.round((topPosts / posts30d) * 100),
    quiet: rows.length === 0,
  };
}

// --- 2. Explore meetup region ranking ---------------------------------

export type MeetupRegionRankRow = {
  region: string;
  meetups: number;
  going: number;
  free: number;
  next7d: number;
  topics: number;
  nextStartsAt: string;
};

export type MeetupRegionRank = {
  rows: MeetupRegionRankRow[];
  regions: number;
  located: number;
  unlocated: number;
  going: number;
  quiet: boolean;
};

export function summarizeMeetupRegionRank(input: {
  meetups: {
    id: string; topic: string; startsAt: string;
    location: string | null; goingCount: number;
    priceKrw: number; sample: boolean; seed?: boolean;
  }[];
  now?: Date;
}): MeetupRegionRank {
  const now = input.now ?? new Date();
  const in7d = now.getTime() + 7 * DAY_MS;
  type Bucket = MeetupRegionRankRow & { topicKeys: Set<string> };
  const byRegion = new Map<string, Bucket>();
  const seen = new Set<string>();
  let located = 0;
  let unlocated = 0;
  let going = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id)
      || meetup.sample || meetup.seed) continue;
    seen.add(meetup.id);
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()) continue;
    const region = regionOfLocation(meetup.location);
    if (!region) {
      unlocated += 1;
      continue;
    }
    located += 1;
    const goingCount = Math.max(0, meetup.goingCount);
    going += goingCount;
    const bucket = byRegion.get(norm(region)) ?? {
      region, meetups: 0, going: 0, free: 0, next7d: 0,
      topics: 0, nextStartsAt: meetup.startsAt,
      topicKeys: new Set<string>(),
    };
    bucket.meetups += 1;
    bucket.going += goingCount;
    if (meetup.priceKrw === 0) bucket.free += 1;
    if (time <= in7d) bucket.next7d += 1;
    if (meetup.startsAt < bucket.nextStartsAt) {
      bucket.nextStartsAt = meetup.startsAt;
    }
    const topicKey = norm(meetup.topic);
    if (topicKey !== '') bucket.topicKeys.add(topicKey);
    bucket.topics = bucket.topicKeys.size;
    byRegion.set(norm(region), bucket);
  }
  const rows = [...byRegion.values()]
    .map(({ topicKeys: _keys, ...row }) => row)
    .sort((a, b) => b.meetups - a.meetups
      || b.going - a.going
      || a.region.localeCompare(b.region));
  return {
    rows: rows.slice(0, 5),
    regions: rows.length,
    located,
    unlocated,
    going,
    quiet: rows.length === 0,
  };
}

// --- 3. Meetup review rating trend ------------------------------------

export type ReviewTrendPeriod = {
  reviews: number;
  average: number | null;
  positive: number;
  withText: number;
};

export type ReviewRatingTrend = {
  recent30d: ReviewTrendPeriod;
  prev30d: ReviewTrendPeriod;
  older: ReviewTrendPeriod;
  total: number;
  average: number | null;
  delta: number | null;
  direction: 'up' | 'down' | 'flat' | 'unknown';
  distribution: { rating: number; count: number }[];
  quiet: boolean;
};

function emptyPeriod(): ReviewTrendPeriod & { sum: number } {
  return { reviews: 0, average: null, positive: 0, withText: 0, sum: 0 };
}

export function summarizeReviewRatingTrend(input: {
  reviews: {
    id: string; rating: number; body: string; createdAt: string;
  }[];
  now?: Date;
}): ReviewRatingTrend {
  const now = input.now ?? new Date();
  const since30 = now.getTime() - 30 * DAY_MS;
  const since60 = now.getTime() - 60 * DAY_MS;
  const periods = {
    recent: emptyPeriod(), prev: emptyPeriod(), older: emptyPeriod(),
  };
  const distribution = [5, 4, 3, 2, 1].map((rating) => ({
    rating, count: 0,
  }));
  const seen = new Set<string>();
  let total = 0;
  let sum = 0;
  for (const review of input.reviews) {
    if (!review.id || seen.has(review.id)) continue;
    seen.add(review.id);
    const rating = Math.round(review.rating);
    if (rating < 1 || rating > 5) continue;
    const time = timeOf(review.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    total += 1;
    sum += rating;
    distribution[5 - rating].count += 1;
    const period = time >= since30
      ? periods.recent
      : time >= since60 ? periods.prev : periods.older;
    period.reviews += 1;
    period.sum += rating;
    if (rating >= 4) period.positive += 1;
    if (review.body.trim() !== '') period.withText += 1;
  }
  const finish = (
    period: ReviewTrendPeriod & { sum: number },
  ): ReviewTrendPeriod => ({
    reviews: period.reviews,
    average: period.reviews === 0
      ? null : round1(period.sum / period.reviews),
    positive: period.positive,
    withText: period.withText,
  });
  const recent30d = finish(periods.recent);
  const prev30d = finish(periods.prev);
  const delta = recent30d.average !== null && prev30d.average !== null
    ? round1(recent30d.average - prev30d.average) : null;
  return {
    recent30d,
    prev30d,
    older: finish(periods.older),
    total,
    average: total === 0 ? null : round1(sum / total),
    delta,
    direction: delta === null ? 'unknown'
      : delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat',
    distribution,
    quiet: total === 0,
  };
}

// --- 4. Group member roles --------------------------------------------

export type MemberRoleSummary = {
  active: number;
  hosts: number;
  moderators: number;
  members: number;
  managers: number;
  pending: number;
  rejected: number;
  managerSharePercent: number;
  membersPerManager: number | null;
  newActive30d: number;
  myRole: string | null;
  quiet: boolean;
};

export function summarizeMemberRoles(input: {
  members: {
    userId: string; role: string; status: string;
    mine?: boolean; joinedAt?: string | null;
  }[];
  now?: Date;
}): MemberRoleSummary {
  const now = input.now ?? new Date();
  const since30 = now.getTime() - 30 * DAY_MS;
  const seen = new Set<string>();
  let hosts = 0;
  let moderators = 0;
  let members = 0;
  let pending = 0;
  let rejected = 0;
  let newActive30d = 0;
  let myRole: string | null = null;
  for (const member of input.members) {
    if (!member.userId || seen.has(member.userId)) continue;
    seen.add(member.userId);
    if (member.status === 'pending') {
      pending += 1;
      continue;
    }
    if (member.status === 'rejected') {
      rejected += 1;
      continue;
    }
    if (member.status !== 'active') continue;
    if (member.role === 'host') hosts += 1;
    else if (member.role === 'moderator') moderators += 1;
    else members += 1;
    if (member.mine) myRole = member.role;
    const joined = member.joinedAt ? timeOf(member.joinedAt) : NaN;
    if (Number.isFinite(joined) && joined >= since30
      && joined <= now.getTime()) newActive30d += 1;
  }
  const active = hosts + moderators + members;
  const managers = hosts + moderators;
  return {
    active,
    hosts,
    moderators,
    members,
    managers,
    pending,
    rejected,
    managerSharePercent: active === 0
      ? 0 : Math.round((managers / active) * 100),
    membersPerManager: managers === 0
      ? null : round1(active / managers),
    newActive30d,
    myRole,
    quiet: active === 0 && pending === 0,
  };
}

// --- 5. Challenge participant follow picks ----------------------------

export type ParticipantFollowRow = {
  userId: string;
  displayName: string;
  sharedInterests: string[];
  checkinCount: number;
  streak: number;
  completed: boolean;
  isCreator: boolean;
};

export type ParticipantFollowPicks = {
  rows: ParticipantFollowRow[];
  participants: number;
  candidates: number;
  alreadyFollowing: number;
  withShared: number;
  quiet: boolean;
};

export function summarizeParticipantFollowPicks(input: {
  participants: {
    userId: string; displayName: string; checkinCount: number;
    streak: number; completed: boolean; mine: boolean;
    isCreator: boolean; interests: string[];
  }[];
  followingIds: string[];
  myInterests: string[];
}): ParticipantFollowPicks {
  const following = new Set(input.followingIds);
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  const seen = new Set<string>();
  const scored: (ParticipantFollowRow & { score: number })[] = [];
  let participants = 0;
  let alreadyFollowing = 0;
  let withShared = 0;
  for (const participant of input.participants) {
    if (!participant.userId || seen.has(participant.userId)
      || participant.mine) continue;
    seen.add(participant.userId);
    participants += 1;
    if (following.has(participant.userId)) {
      alreadyFollowing += 1;
      continue;
    }
    const sharedInterests = dedupeTopics(participant.interests)
      .filter(([key]) => mine.has(key))
      .map(([, label]) => label);
    if (sharedInterests.length > 0) withShared += 1;
    const score = sharedInterests.length * 50
      + Math.max(0, participant.checkinCount)
      + Math.max(0, participant.streak) * 2
      + (participant.completed ? 10 : 0)
      + (participant.isCreator ? 5 : 0);
    scored.push({
      userId: participant.userId,
      displayName: participant.displayName,
      sharedInterests,
      checkinCount: Math.max(0, participant.checkinCount),
      streak: Math.max(0, participant.streak),
      completed: participant.completed,
      isCreator: participant.isCreator,
      score,
    });
  }
  scored.sort((a, b) => b.score - a.score
    || b.checkinCount - a.checkinCount
    || a.displayName.localeCompare(b.displayName));
  return {
    rows: scored.slice(0, 4).map(({ score: _score, ...row }) => row),
    participants,
    candidates: scored.length,
    alreadyFollowing,
    withShared,
    quiet: scored.length === 0,
  };
}

// --- 6. My interest activity ------------------------------------------

export type MyInterestActivityRow = {
  interest: string;
  posts: number;
  posts30d: number;
  reactions: number;
  photoPosts: number;
  lastAt: string | null;
};

export type MyInterestActivity = {
  rows: MyInterestActivityRow[];
  interests: number;
  activeInterests: number;
  quietInterests: string[];
  totalPosts: number;
  postsWithInterest: number;
  posts30d: number;
  reactions: number;
  quiet: boolean;
};

export function summarizeMyInterestActivity(input: {
  interests: string[];
  posts: {
    id: string; createdAt: string; likeCount: number;
    commentCount: number; topics: string[]; imageCount: number;
  }[];
  now?: Date;
}): MyInterestActivity {
  const now = input.now ?? new Date();
  const since30 = now.getTime() - 30 * DAY_MS;
  const rows = new Map<string, MyInterestActivityRow>();
  for (const [key, label] of dedupeTopics(input.interests)) {
    rows.set(key, {
      interest: label, posts: 0, posts30d: 0, reactions: 0,
      photoPosts: 0, lastAt: null,
    });
  }
  const seen = new Set<string>();
  let totalPosts = 0;
  let postsWithInterest = 0;
  let posts30d = 0;
  let reactions = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id)) continue;
    seen.add(post.id);
    const time = timeOf(post.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    totalPosts += 1;
    const postReactions = Math.max(0, post.likeCount)
      + Math.max(0, post.commentCount);
    reactions += postReactions;
    if (time >= since30) posts30d += 1;
    let matched = false;
    for (const [key] of dedupeTopics(post.topics)) {
      const row = rows.get(key);
      if (!row) continue;
      matched = true;
      row.posts += 1;
      if (time >= since30) row.posts30d += 1;
      row.reactions += postReactions;
      if (post.imageCount > 0) row.photoPosts += 1;
      if (!row.lastAt || post.createdAt > row.lastAt) {
        row.lastAt = post.createdAt;
      }
    }
    if (matched) postsWithInterest += 1;
  }
  const sorted = [...rows.values()].sort((a, b) => b.posts - a.posts
    || b.reactions - a.reactions
    || a.interest.localeCompare(b.interest));
  return {
    rows: sorted,
    interests: sorted.length,
    activeInterests: sorted.filter((row) => row.posts > 0).length,
    quietInterests: sorted
      .filter((row) => row.posts === 0)
      .map((row) => row.interest),
    totalPosts,
    postsWithInterest,
    posts30d,
    reactions,
    quiet: sorted.length === 0,
  };
}

// --- Admin aggregates -------------------------------------------------

export type Batch67AdminMetrics = {
  authorPosts30d: number | null;
  authorActive30d: number | null;
  authorReactions30d: number | null;
  regionRankMeetupsUpcoming: number | null;
  regionRankKindsUpcoming: number | null;
  regionRankGoingUpcoming: number | null;
  reviewTrendReviews90d: number | null;
  reviewTrendAverage90d: number | null;
  reviewTrendPositive90d: number | null;
  memberRoleActive: number | null;
  memberRoleManagers: number | null;
  memberRolePending: number | null;
  participantFollowParticipants: number | null;
  participantFollowPairs: number | null;
  participantFollowFollowingPairs: number | null;
  myInterestMembers: number | null;
  myInterestKinds: number | null;
  myInterestPosts30d: number | null;
};

export const BATCH67_ADMIN_UNAVAILABLE: Batch67AdminMetrics = {
  authorPosts30d: null,
  authorActive30d: null,
  authorReactions30d: null,
  regionRankMeetupsUpcoming: null,
  regionRankKindsUpcoming: null,
  regionRankGoingUpcoming: null,
  reviewTrendReviews90d: null,
  reviewTrendAverage90d: null,
  reviewTrendPositive90d: null,
  memberRoleActive: null,
  memberRoleManagers: null,
  memberRolePending: null,
  participantFollowParticipants: null,
  participantFollowPairs: null,
  participantFollowFollowingPairs: null,
  myInterestMembers: null,
  myInterestKinds: null,
  myInterestPosts30d: null,
};

export function summarizeBatch67AdminMetrics(input: {
  posts: {
    id: string; userId: string; createdAt: string;
  }[] | null;
  likes: { postId: string; createdAt: string }[] | null;
  comments: { postId: string; createdAt: string }[] | null;
  events: {
    id: string; startsAt: string; location: string | null;
    seed: boolean;
  }[] | null;
  /** False when event locations could not be read. */
  eventLocationKnown: boolean;
  rsvps: { eventId: string; userId: string; status: string }[] | null;
  reviews: {
    eventId: string; rating: number; createdAt: string;
  }[] | null;
  memberships: {
    communityId: string; userId: string; role: string; status: string;
  }[] | null;
  /** False when membership roles could not be read. */
  membershipRoleKnown: boolean;
  participants: { challengeId: string; userId: string }[] | null;
  follows: {
    followerId: string; followedId: string; status: string;
  }[] | null;
  profiles: {
    id: string; interests: string[]; visibility: string;
  }[] | null;
  /** False when profile interests could not be read. */
  profileInterestKnown: boolean;
  postTopics: { postId: string; topic: string }[] | null;
  now?: Date;
}): Batch67AdminMetrics {
  const now = input.now ?? new Date();
  const since30 = now.getTime() - 30 * DAY_MS;
  const since90 = now.getTime() - 90 * DAY_MS;

  const recentPosts = new Map<string, string>();
  let authorPosts30d: number | null = null;
  let authorActive30d: number | null = null;
  if (input.posts !== null) {
    const authors = new Set<string>();
    for (const post of input.posts) {
      if (!post.id || recentPosts.has(post.id)) continue;
      const time = timeOf(post.createdAt);
      if (!Number.isFinite(time) || time < since30
        || time > now.getTime()) continue;
      recentPosts.set(post.id, post.userId);
      if (post.userId) authors.add(post.userId);
    }
    authorPosts30d = recentPosts.size;
    authorActive30d = authors.size;
  }
  let authorReactions30d: number | null = null;
  if (input.posts !== null
    && input.likes !== null && input.comments !== null) {
    let count = 0;
    for (const rows of [input.likes, input.comments]) {
      for (const row of rows) {
        if (!recentPosts.has(row.postId)) continue;
        const time = timeOf(row.createdAt);
        if (!Number.isFinite(time) || time < since30
          || time > now.getTime()) continue;
        count += 1;
      }
    }
    authorReactions30d = count;
  }

  const upcomingEvents = new Set<string>();
  let regionRankMeetupsUpcoming: number | null = null;
  let regionRankKindsUpcoming: number | null = null;
  let regionRankGoingUpcoming: number | null = null;
  if (input.events !== null) {
    const regions = new Set<string>();
    let located = 0;
    for (const event of input.events) {
      if (!event.id || upcomingEvents.has(event.id)
        || event.seed) continue;
      const time = timeOf(event.startsAt);
      if (!Number.isFinite(time) || time < now.getTime()) continue;
      upcomingEvents.add(event.id);
      const region = regionOfLocation(event.location);
      if (region) {
        located += 1;
        regions.add(norm(region));
      }
    }
    if (input.eventLocationKnown) {
      regionRankMeetupsUpcoming = located;
      regionRankKindsUpcoming = regions.size;
    }
    if (input.rsvps !== null) {
      const going = new Set<string>();
      for (const rsvp of input.rsvps) {
        if (rsvp.status !== 'going' || !rsvp.userId
          || !upcomingEvents.has(rsvp.eventId)) continue;
        going.add(`${rsvp.eventId}:${rsvp.userId}`);
      }
      regionRankGoingUpcoming = going.size;
    }
  }

  let reviewTrendReviews90d: number | null = null;
  let reviewTrendAverage90d: number | null = null;
  let reviewTrendPositive90d: number | null = null;
  if (input.reviews !== null) {
    let count = 0;
    let sum = 0;
    let positive = 0;
    for (const review of input.reviews) {
      const rating = Math.round(review.rating);
      if (rating < 1 || rating > 5) continue;
      const time = timeOf(review.createdAt);
      if (!Number.isFinite(time) || time < since90
        || time > now.getTime()) continue;
      count += 1;
      sum += rating;
      if (rating >= 4) positive += 1;
    }
    reviewTrendReviews90d = count;
    reviewTrendAverage90d = count === 0 ? null : round1(sum / count);
    reviewTrendPositive90d = positive;
  }

  let memberRoleActive: number | null = null;
  let memberRoleManagers: number | null = null;
  let memberRolePending: number | null = null;
  if (input.memberships !== null) {
    let active = 0;
    let managers = 0;
    let pending = 0;
    const seen = new Set<string>();
    for (const membership of input.memberships) {
      const key = `${membership.communityId}:${membership.userId}`;
      if (!membership.communityId || !membership.userId
        || seen.has(key)) continue;
      seen.add(key);
      if (membership.status === 'active') {
        active += 1;
        if (membership.role === 'host'
          || membership.role === 'moderator') managers += 1;
      } else if (membership.status === 'pending') {
        pending += 1;
      }
    }
    memberRoleActive = active;
    memberRolePending = pending;
    if (input.membershipRoleKnown) memberRoleManagers = managers;
  }

  let participantFollowParticipants: number | null = null;
  let participantFollowPairs: number | null = null;
  let participantFollowFollowingPairs: number | null = null;
  if (input.participants !== null) {
    const byChallenge = new Map<string, Set<string>>();
    const members = new Set<string>();
    for (const participant of input.participants) {
      if (!participant.challengeId || !participant.userId) continue;
      members.add(participant.userId);
      const set = byChallenge.get(participant.challengeId)
        ?? new Set<string>();
      set.add(participant.userId);
      byChallenge.set(participant.challengeId, set);
    }
    participantFollowParticipants = members.size;
    let pairs = 0;
    for (const set of byChallenge.values()) {
      pairs += set.size * (set.size - 1);
    }
    participantFollowPairs = pairs;
    if (input.follows !== null) {
      const following = new Set<string>();
      for (const follow of input.follows) {
        if (follow.status !== 'active' || !follow.followerId
          || !follow.followedId
          || follow.followerId === follow.followedId) continue;
        following.add(`${follow.followerId}:${follow.followedId}`);
      }
      let followingPairs = 0;
      for (const set of byChallenge.values()) {
        for (const follower of set) {
          for (const followed of set) {
            if (follower !== followed
              && following.has(`${follower}:${followed}`)) {
              followingPairs += 1;
            }
          }
        }
      }
      participantFollowFollowingPairs = followingPairs;
    }
  }

  let myInterestMembers: number | null = null;
  let myInterestKinds: number | null = null;
  let myInterestPosts30d: number | null = null;
  if (input.profiles !== null && input.profileInterestKnown) {
    const kinds = new Set<string>();
    const interestsByMember = new Map<string, Set<string>>();
    let members = 0;
    for (const profile of input.profiles) {
      if (!profile.id) continue;
      const interests = new Set(
        dedupeTopics(profile.interests).map(([key]) => key));
      interestsByMember.set(profile.id, interests);
      if (profile.visibility === 'private') continue;
      if (interests.size === 0) continue;
      members += 1;
      for (const key of interests) kinds.add(key);
    }
    myInterestMembers = members;
    myInterestKinds = kinds.size;
    if (input.posts !== null && input.postTopics !== null) {
      const topicsByPost = new Map<string, Set<string>>();
      for (const row of input.postTopics) {
        if (!row.postId || norm(row.topic) === '') continue;
        const set = topicsByPost.get(row.postId) ?? new Set<string>();
        set.add(norm(row.topic));
        topicsByPost.set(row.postId, set);
      }
      let count = 0;
      for (const [postId, userId] of recentPosts) {
        const interests = interestsByMember.get(userId);
        const topics = topicsByPost.get(postId);
        if (!interests || !topics) continue;
        if ([...topics].some((topic) => interests.has(topic))) {
          count += 1;
        }
      }
      myInterestPosts30d = count;
    }
  }

  return {
    authorPosts30d,
    authorActive30d,
    authorReactions30d,
    regionRankMeetupsUpcoming,
    regionRankKindsUpcoming,
    regionRankGoingUpcoming,
    reviewTrendReviews90d,
    reviewTrendAverage90d,
    reviewTrendPositive90d,
    memberRoleActive,
    memberRoleManagers,
    memberRolePending,
    participantFollowParticipants,
    participantFollowPairs,
    participantFollowFollowingPairs,
    myInterestMembers,
    myInterestKinds,
    myInterestPosts30d,
  };
}
