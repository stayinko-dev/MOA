import { regionOfLocation } from '../explore/exploreBrowse';

/**
 * Batch unit 63 pure logic, six units in one PR, no migration:
 * 1. Feed new posts by topic: real posts from the last 7 days
 *    grouped by declared topic, my interests first, with the
 *    previous week for comparison. Samples and scheduled posts
 *    never count.
 * 2. Explore my-region meetups: upcoming real meetups in my
 *    declared city or a favorite region. Location is free text,
 *    so the region is derived the same way explore already does;
 *    with no city and no favorites nothing is guessed.
 * 3. Meetup review authors: who wrote this meetup's reviews,
 *    how they rated and whether they wrote text. Bodies are
 *    only measured, never read into the summary.
 * 4. Group member join trend: active members by join week over
 *    the last 30 days against the 30 before. Members whose join
 *    date cannot be read stay unknown, never bucketed.
 * 5. Challenge check-in time pattern: counted check-ins by
 *    local time of day. Rejected check-ins never count.
 * 6. My following activity: posts and comments from members I
 *    follow in the last 30 days, counts only.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles and bodies
 * are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function localDayOf(time: number): number {
  const date = new Date(time);
  return Math.floor(Date.UTC(
    date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}

// --- 1. Feed new posts by topic ---------------------------------------

export type TopicNewPostRow = {
  topic: string;
  posts7d: number;
  postsToday: number;
  authors7d: number;
  reactions7d: number;
  previous7d: number;
  mine: boolean;
  latestPostId: string;
  latestAuthor: string;
  latestAt: string;
};

export type TopicNewPosts = {
  rows: TopicNewPostRow[];
  total7d: number;
  topics: number;
  authors7d: number;
  today: number;
  myInterestTopics: number;
  quiet: boolean;
};

export function summarizeTopicNewPosts(input: {
  posts: {
    id: string; authorId: string; displayName: string;
    topics: string[]; createdAt: string; likeCount: number;
    commentCount: number; sample: boolean;
    scheduledAt?: string | null;
  }[];
  interests: string[];
  now?: Date;
}): TopicNewPosts {
  const now = input.now ?? new Date();
  const today = localDayOf(now.getTime());
  const interests = new Set(input.interests.map(norm).filter(Boolean));
  type Bucket = {
    label: string; posts7d: number; postsToday: number;
    authors: Set<string>; reactions7d: number; previous7d: number;
    latestPostId: string; latestAuthor: string; latestAt: string;
    latestTime: number;
  };
  const byTopic = new Map<string, Bucket>();
  const seenPosts = new Set<string>();
  const authors7d = new Set<string>();
  let total7d = 0;
  let todayCount = 0;
  for (const post of input.posts) {
    if (post.sample || !post.id || seenPosts.has(post.id)) continue;
    seenPosts.add(post.id);
    const time = timeOf(post.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()
      || time <= now.getTime() - 14 * DAY_MS) continue;
    if (post.scheduledAt
      && timeOf(post.scheduledAt) > now.getTime()) continue;
    const topics = [...new Map(post.topics
      .map((topic): [string, string] => [norm(topic), topic.trim()])
      .filter(([key]) => key !== '')).entries()];
    if (topics.length === 0) continue;
    const recent = time > now.getTime() - 7 * DAY_MS;
    if (recent) {
      total7d += 1;
      authors7d.add(post.authorId);
      if (localDayOf(time) === today) todayCount += 1;
    }
    for (const [key, label] of topics) {
      const bucket = byTopic.get(key) ?? {
        label, posts7d: 0, postsToday: 0, authors: new Set<string>(),
        reactions7d: 0, previous7d: 0, latestPostId: '',
        latestAuthor: '', latestAt: '', latestTime: 0,
      };
      if (recent) {
        bucket.posts7d += 1;
        bucket.authors.add(post.authorId);
        bucket.reactions7d += Math.max(0, post.likeCount)
          + Math.max(0, post.commentCount);
        if (localDayOf(time) === today) bucket.postsToday += 1;
        if (time > bucket.latestTime) {
          bucket.latestTime = time;
          bucket.latestPostId = post.id;
          bucket.latestAuthor = post.displayName;
          bucket.latestAt = post.createdAt;
        }
      } else {
        bucket.previous7d += 1;
      }
      byTopic.set(key, bucket);
    }
  }
  const rows = [...byTopic.entries()]
    .filter(([, bucket]) => bucket.posts7d > 0)
    .map(([key, bucket]) => ({
      topic: bucket.label,
      posts7d: bucket.posts7d,
      postsToday: bucket.postsToday,
      authors7d: bucket.authors.size,
      reactions7d: bucket.reactions7d,
      previous7d: bucket.previous7d,
      mine: interests.has(key),
      latestPostId: bucket.latestPostId,
      latestAuthor: bucket.latestAuthor,
      latestAt: bucket.latestAt,
    }))
    .sort((a, b) => Number(b.mine) - Number(a.mine)
      || b.posts7d - a.posts7d
      || b.reactions7d - a.reactions7d
      || a.topic.localeCompare(b.topic))
    .slice(0, 5);
  return {
    rows,
    total7d,
    topics: [...byTopic.values()]
      .filter((bucket) => bucket.posts7d > 0).length,
    authors7d: authors7d.size,
    today: todayCount,
    myInterestTopics: rows.filter((row) => row.mine).length,
    quiet: total7d === 0,
  };
}

// --- 2. Explore my-region meetups -------------------------------------

export type MyRegionMeetupRow = {
  id: string;
  title: string;
  topic: string;
  startsAt: string;
  region: string;
  source: 'mine' | 'favorite';
  goingCount: number;
  free: boolean;
  seatsLeft: number | null;
  rsvpedByMe: boolean;
};

export type MyRegionMeetups = {
  rows: MyRegionMeetupRow[];
  total: number;
  within7d: number;
  free: number;
  going: number;
  regions: number;
  myCityKnown: boolean;
  quiet: boolean;
};

export function summarizeMyRegionMeetups(input: {
  meetups: {
    id: string; title: string; topic: string; startsAt: string;
    location: string | null; goingCount: number;
    capacity: number | null; priceKrw: number;
    rsvpedByMe: boolean; sample: boolean; seed?: boolean;
  }[];
  myCity: string;
  favoriteRegions: string[];
  now?: Date;
}): MyRegionMeetups {
  const now = input.now ?? new Date();
  const myCity = norm(input.myCity);
  const favorites = new Set(
    input.favoriteRegions.map(norm).filter(Boolean));
  const rows: MyRegionMeetupRow[] = [];
  if (myCity !== '' || favorites.size > 0) {
    for (const meetup of input.meetups) {
      if (meetup.sample || meetup.seed) continue;
      const starts = timeOf(meetup.startsAt);
      if (!Number.isFinite(starts) || starts < now.getTime()) continue;
      const region = regionOfLocation(meetup.location);
      if (!region) continue;
      const location = norm(meetup.location ?? '');
      const isMine = myCity !== ''
        && (norm(region) === myCity || location.includes(myCity));
      const isFavorite = favorites.has(norm(region));
      if (!isMine && !isFavorite) continue;
      rows.push({
        id: meetup.id,
        title: meetup.title,
        topic: meetup.topic,
        startsAt: meetup.startsAt,
        region,
        source: isMine ? 'mine' : 'favorite',
        goingCount: Math.max(0, meetup.goingCount),
        free: meetup.priceKrw <= 0,
        seatsLeft: meetup.capacity === null ? null
          : Math.max(0, meetup.capacity - Math.max(0, meetup.goingCount)),
        rsvpedByMe: meetup.rsvpedByMe,
      });
    }
  }
  rows.sort((a, b) => timeOf(a.startsAt) - timeOf(b.startsAt)
    || b.goingCount - a.goingCount);
  return {
    rows: rows.slice(0, 4),
    total: rows.length,
    within7d: rows.filter(
      (row) => timeOf(row.startsAt) <= now.getTime() + 7 * DAY_MS).length,
    free: rows.filter((row) => row.free).length,
    going: rows.reduce((sum, row) => sum + row.goingCount, 0),
    regions: new Set(rows.map((row) => norm(row.region))).size,
    myCityKnown: myCity !== '',
    quiet: rows.length === 0,
  };
}

// --- 3. Meetup review authors -----------------------------------------

export type ReviewAuthorRow = {
  userId: string;
  displayName: string;
  reviews: number;
  average: number;
  withText: number;
  latestAt: string;
  mine: boolean;
};

export type ReviewAuthors = {
  rows: ReviewAuthorRow[];
  reviews: number;
  authors: number;
  average: number | null;
  withText: number;
  positive: number;
  recent30d: number;
  repeatAuthors: number;
  quiet: boolean;
};

export function summarizeReviewAuthors(input: {
  reviews: {
    userId: string; displayName: string; rating: number;
    body: string; createdAt: string; mine: boolean;
  }[];
  now?: Date;
}): ReviewAuthors {
  const now = input.now ?? new Date();
  type Bucket = {
    displayName: string; reviews: number; ratingTotal: number;
    withText: number; latestAt: string; latestTime: number;
    mine: boolean;
  };
  const byAuthor = new Map<string, Bucket>();
  let ratingTotal = 0;
  let withText = 0;
  let positive = 0;
  let recent30d = 0;
  let counted = 0;
  for (const review of input.reviews) {
    if (!review.userId) continue;
    const time = timeOf(review.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    const rating = Math.min(5, Math.max(1, review.rating));
    counted += 1;
    ratingTotal += rating;
    if (review.body.trim() !== '') withText += 1;
    if (rating >= 4) positive += 1;
    if (time > now.getTime() - 30 * DAY_MS) recent30d += 1;
    const bucket = byAuthor.get(review.userId) ?? {
      displayName: review.displayName, reviews: 0, ratingTotal: 0,
      withText: 0, latestAt: '', latestTime: 0, mine: false,
    };
    bucket.reviews += 1;
    bucket.ratingTotal += rating;
    if (review.body.trim() !== '') bucket.withText += 1;
    if (review.mine) bucket.mine = true;
    if (time > bucket.latestTime) {
      bucket.latestTime = time;
      bucket.latestAt = review.createdAt;
      bucket.displayName = review.displayName;
    }
    byAuthor.set(review.userId, bucket);
  }
  const rows = [...byAuthor.entries()]
    .map(([userId, bucket]) => ({
      userId,
      displayName: bucket.displayName,
      reviews: bucket.reviews,
      average: Math.round((bucket.ratingTotal / bucket.reviews) * 10) / 10,
      withText: bucket.withText,
      latestAt: bucket.latestAt,
      mine: bucket.mine,
      latestTime: bucket.latestTime,
    }))
    .sort((a, b) => b.reviews - a.reviews
      || b.withText - a.withText
      || b.latestTime - a.latestTime)
    .slice(0, 4)
    .map(({ latestTime: _latest, ...row }) => row);
  return {
    rows,
    reviews: counted,
    authors: byAuthor.size,
    average: counted === 0 ? null
      : Math.round((ratingTotal / counted) * 10) / 10,
    withText,
    positive,
    recent30d,
    repeatAuthors: [...byAuthor.values()]
      .filter((bucket) => bucket.reviews > 1).length,
    quiet: counted === 0,
  };
}

// --- 4. Group member join trend ---------------------------------------

export type MemberJoinTrend = {
  /** Oldest week first; index 3 is the last 7 days. */
  weeks: { weeksAgo: number; count: number }[];
  activeMembers: number;
  knownDates: number;
  unknownDates: number;
  joined7d: number;
  joined30d: number;
  previous30d: number;
  newest: { userId: string; displayName: string; joinedAt: string }[];
  quiet: boolean;
};

export function summarizeMemberJoinTrend(input: {
  members: {
    userId: string; displayName: string; status: string;
    joinedAt?: string | null;
  }[];
  now?: Date;
}): MemberJoinTrend {
  const now = input.now ?? new Date();
  const seen = new Set<string>();
  const weeks = [3, 2, 1, 0].map((weeksAgo) => ({ weeksAgo, count: 0 }));
  let activeMembers = 0;
  let knownDates = 0;
  let joined30d = 0;
  let previous30d = 0;
  const dated: { userId: string; displayName: string; joinedAt: string; time: number }[] = [];
  for (const member of input.members) {
    if (member.status !== 'active' || !member.userId
      || seen.has(member.userId)) continue;
    seen.add(member.userId);
    activeMembers += 1;
    const time = member.joinedAt ? timeOf(member.joinedAt) : Number.NaN;
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    knownDates += 1;
    dated.push({
      userId: member.userId,
      displayName: member.displayName,
      joinedAt: member.joinedAt as string,
      time,
    });
    const age = now.getTime() - time;
    if (age <= 30 * DAY_MS) {
      joined30d += 1;
      const weeksAgo = Math.min(3, Math.floor(age / (7 * DAY_MS)));
      const bucket = weeks.find((week) => week.weeksAgo === weeksAgo);
      if (bucket) bucket.count += 1;
    } else if (age <= 60 * DAY_MS) {
      previous30d += 1;
    }
  }
  dated.sort((a, b) => b.time - a.time);
  return {
    weeks,
    activeMembers,
    knownDates,
    unknownDates: activeMembers - knownDates,
    joined7d: weeks[3].count,
    joined30d,
    previous30d,
    newest: dated.slice(0, 3).map(({ time: _time, ...row }) => row),
    quiet: knownDates === 0,
  };
}

// --- 5. Challenge check-in time pattern -------------------------------

export type CheckinTimeBucket = 'morning' | 'afternoon' | 'evening' | 'night';

export type CheckinTimePattern = {
  buckets: {
    bucket: CheckinTimeBucket; count: number; sharePercent: number;
  }[];
  total: number;
  members: number;
  peak: CheckinTimeBucket | null;
  peakSharePercent: number;
  myTotal: number;
  myPeak: CheckinTimeBucket | null;
  today: number;
  quiet: boolean;
};

const TIME_BUCKETS: CheckinTimeBucket[] =
  ['morning', 'afternoon', 'evening', 'night'];

function bucketOfHour(hour: number): CheckinTimeBucket {
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

export function summarizeCheckinTimePattern(input: {
  checkins: {
    userId: string; createdAt: string;
    reviewStatus?: string | null; mine?: boolean;
  }[];
  now?: Date;
}): CheckinTimePattern {
  const now = input.now ?? new Date();
  const today = localDayOf(now.getTime());
  const counts = new Map<CheckinTimeBucket, number>(
    TIME_BUCKETS.map((bucket) => [bucket, 0]));
  const myCounts = new Map<CheckinTimeBucket, number>(
    TIME_BUCKETS.map((bucket) => [bucket, 0]));
  const members = new Set<string>();
  let total = 0;
  let myTotal = 0;
  let todayCount = 0;
  for (const checkin of input.checkins) {
    if (checkin.reviewStatus === 'rejected') continue;
    const time = timeOf(checkin.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    const bucket = bucketOfHour(new Date(time).getHours());
    counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
    total += 1;
    if (checkin.userId) members.add(checkin.userId);
    if (localDayOf(time) === today) todayCount += 1;
    if (checkin.mine) {
      myCounts.set(bucket, (myCounts.get(bucket) ?? 0) + 1);
      myTotal += 1;
    }
  }
  const peakOf = (map: Map<CheckinTimeBucket, number>) =>
    TIME_BUCKETS.reduce<CheckinTimeBucket | null>((best, bucket) =>
      (map.get(bucket) ?? 0) > (best ? map.get(best) ?? 0 : 0)
        ? bucket : best, null);
  const peak = total === 0 ? null : peakOf(counts);
  return {
    buckets: TIME_BUCKETS.map((bucket) => ({
      bucket,
      count: counts.get(bucket) ?? 0,
      sharePercent: total === 0 ? 0
        : Math.round(((counts.get(bucket) ?? 0) / total) * 100),
    })),
    total,
    members: members.size,
    peak,
    peakSharePercent: peak === null || total === 0 ? 0
      : Math.round(((counts.get(peak) ?? 0) / total) * 100),
    myTotal,
    myPeak: myTotal === 0 ? null : peakOf(myCounts),
    today: todayCount,
    quiet: total === 0,
  };
}

// --- 6. My following activity -----------------------------------------

export type MyFollowingActivityRow = {
  userId: string;
  displayName: string;
  posts30d: number;
  comments30d: number;
  total30d: number;
  latestAt: string;
};

export type MyFollowingActivity = {
  rows: MyFollowingActivityRow[];
  following: number;
  active7d: number;
  active30d: number;
  posts7d: number;
  comments7d: number;
  quietFollowing: number;
  quiet: boolean;
};

export function summarizeMyFollowingActivity(input: {
  followingIds: string[];
  names: Record<string, string>;
  posts: { userId: string; createdAt: string }[];
  comments: { userId: string; createdAt: string }[];
  now?: Date;
}): MyFollowingActivity {
  const now = input.now ?? new Date();
  const following = new Set(input.followingIds.filter(Boolean));
  type Bucket = {
    posts30d: number; comments30d: number; latestAt: string;
    latestTime: number;
  };
  const byAuthor = new Map<string, Bucket>();
  let posts7d = 0;
  let comments7d = 0;
  const bump = (userId: string, createdAt: string, kind: 'posts' | 'comments') => {
    if (!following.has(userId)) return;
    const time = timeOf(createdAt);
    if (!Number.isFinite(time) || time > now.getTime()
      || time <= now.getTime() - 30 * DAY_MS) return;
    if (time > now.getTime() - 7 * DAY_MS) {
      if (kind === 'posts') posts7d += 1;
      else comments7d += 1;
    }
    const bucket = byAuthor.get(userId) ?? {
      posts30d: 0, comments30d: 0, latestAt: '', latestTime: 0,
    };
    if (kind === 'posts') bucket.posts30d += 1;
    else bucket.comments30d += 1;
    if (time > bucket.latestTime) {
      bucket.latestTime = time;
      bucket.latestAt = createdAt;
    }
    byAuthor.set(userId, bucket);
  };
  for (const post of input.posts) bump(post.userId, post.createdAt, 'posts');
  for (const comment of input.comments) {
    bump(comment.userId, comment.createdAt, 'comments');
  }
  const rows = [...byAuthor.entries()]
    .map(([userId, bucket]) => ({
      userId,
      displayName: input.names[userId] ?? '',
      posts30d: bucket.posts30d,
      comments30d: bucket.comments30d,
      total30d: bucket.posts30d + bucket.comments30d,
      latestAt: bucket.latestAt,
      latestTime: bucket.latestTime,
    }))
    .sort((a, b) => b.total30d - a.total30d
      || b.latestTime - a.latestTime)
    .slice(0, 4)
    .map(({ latestTime: _latest, ...row }) => row);
  const active7d = [...byAuthor.values()].filter(
    (bucket) => bucket.latestTime > now.getTime() - 7 * DAY_MS).length;
  return {
    rows,
    following: following.size,
    active7d,
    active30d: byAuthor.size,
    posts7d,
    comments7d,
    quietFollowing: following.size - byAuthor.size,
    quiet: following.size === 0 || byAuthor.size === 0,
  };
}

// --- Admin aggregates -------------------------------------------------

export type Batch63AdminMetrics = {
  topicNewPosts7d: number | null;
  topicNewKinds7d: number | null;
  topicNewAuthors7d: number | null;
  myRegionMeetupsUpcoming: number | null;
  myRegionKindsUpcoming: number | null;
  myRegionGoingUpcoming: number | null;
  reviewAuthors90d: number | null;
  reviewAuthorReviews90d: number | null;
  reviewAuthorEvents90d: number | null;
  memberJoins30d: number | null;
  memberJoinsPrev30d: number | null;
  memberJoinGroups30d: number | null;
  checkinTime30d: number | null;
  checkinTimeMembers30d: number | null;
  checkinTimePeakShare30d: number | null;
  followingPairsActive: number | null;
  followingMembersActive: number | null;
  followingActivityPosts7d: number | null;
};

export const BATCH63_ADMIN_UNAVAILABLE: Batch63AdminMetrics = {
  topicNewPosts7d: null,
  topicNewKinds7d: null,
  topicNewAuthors7d: null,
  myRegionMeetupsUpcoming: null,
  myRegionKindsUpcoming: null,
  myRegionGoingUpcoming: null,
  reviewAuthors90d: null,
  reviewAuthorReviews90d: null,
  reviewAuthorEvents90d: null,
  memberJoins30d: null,
  memberJoinsPrev30d: null,
  memberJoinGroups30d: null,
  checkinTime30d: null,
  checkinTimeMembers30d: null,
  checkinTimePeakShare30d: null,
  followingPairsActive: null,
  followingMembersActive: null,
  followingActivityPosts7d: null,
};

export function summarizeBatch63AdminMetrics(input: {
  posts: { id: string; userId: string; createdAt: string }[] | null;
  postTopics: { postId: string; topic: string }[] | null;
  events: {
    id: string; startsAt: string; location: string | null;
    seed?: boolean;
  }[] | null;
  /** False when event locations could not be read. */
  eventLocationKnown: boolean;
  rsvps: {
    eventId: string; userId: string; status: string;
  }[] | null;
  reviews: {
    eventId: string; userId: string; createdAt: string;
  }[] | null;
  members: {
    communityId: string; userId: string; status: string;
    createdAt: string | null;
  }[] | null;
  /** False when member join dates could not be read. */
  memberDateKnown: boolean;
  checkins: {
    userId: string; createdAt: string; reviewStatus: string | null;
  }[] | null;
  /** False when check-in review status could not be read. */
  checkinStatusKnown: boolean;
  follows: {
    followerId: string; followedId: string; status: string;
  }[] | null;
  now?: Date;
}): Batch63AdminMetrics {
  const now = input.now ?? new Date();
  const since7 = now.getTime() - 7 * DAY_MS;
  const since30 = now.getTime() - 30 * DAY_MS;
  const since60 = now.getTime() - 60 * DAY_MS;
  const since90 = now.getTime() - 90 * DAY_MS;
  const inWindow = (value: string, since: number) =>
    timeOf(value) > since && timeOf(value) <= now.getTime();

  let topicNewPosts7d: number | null = null;
  let topicNewKinds7d: number | null = null;
  let topicNewAuthors7d: number | null = null;
  if (input.posts && input.postTopics) {
    const recent = new Map(input.posts
      .filter((post) => inWindow(post.createdAt, since7))
      .map((post) => [post.id, post]));
    const tagged = input.postTopics.filter(
      (row) => recent.has(row.postId) && norm(row.topic) !== '');
    topicNewPosts7d = new Set(tagged.map((row) => row.postId)).size;
    topicNewKinds7d = new Set(tagged.map((row) => norm(row.topic))).size;
    topicNewAuthors7d = new Set(tagged.map(
      (row) => recent.get(row.postId)?.userId).filter(Boolean)).size;
  }

  let myRegionMeetupsUpcoming: number | null = null;
  let myRegionKindsUpcoming: number | null = null;
  let myRegionGoingUpcoming: number | null = null;
  if (input.events && input.eventLocationKnown) {
    const located = input.events
      .filter((event) => !event.seed
        && timeOf(event.startsAt) >= now.getTime())
      .map((event) => ({ event, region: regionOfLocation(event.location) }))
      .filter((row) => row.region !== null);
    myRegionMeetupsUpcoming = located.length;
    myRegionKindsUpcoming = new Set(
      located.map((row) => norm(row.region as string))).size;
    if (input.rsvps) {
      const ids = new Set(located.map((row) => row.event.id));
      myRegionGoingUpcoming = new Set(input.rsvps
        .filter((rsvp) => rsvp.status === 'going' && ids.has(rsvp.eventId))
        .map((rsvp) => `${rsvp.eventId}:${rsvp.userId}`)).size;
    }
  }

  let reviewAuthors90d: number | null = null;
  let reviewAuthorReviews90d: number | null = null;
  let reviewAuthorEvents90d: number | null = null;
  if (input.reviews) {
    const recent = input.reviews.filter(
      (review) => inWindow(review.createdAt, since90));
    reviewAuthorReviews90d = recent.length;
    reviewAuthors90d = new Set(
      recent.map((review) => review.userId).filter(Boolean)).size;
    reviewAuthorEvents90d = new Set(
      recent.map((review) => review.eventId).filter(Boolean)).size;
  }

  let memberJoins30d: number | null = null;
  let memberJoinsPrev30d: number | null = null;
  let memberJoinGroups30d: number | null = null;
  if (input.members && input.memberDateKnown) {
    const active = input.members.filter((member) =>
      member.status === 'active' && member.createdAt !== null);
    const joined30 = active.filter(
      (member) => inWindow(member.createdAt as string, since30));
    memberJoins30d = new Set(joined30.map(
      (member) => `${member.communityId}:${member.userId}`)).size;
    memberJoinsPrev30d = new Set(active
      .filter((member) => timeOf(member.createdAt as string) > since60
        && timeOf(member.createdAt as string) <= since30)
      .map((member) => `${member.communityId}:${member.userId}`)).size;
    memberJoinGroups30d = new Set(
      joined30.map((member) => member.communityId)).size;
  }

  let checkinTime30d: number | null = null;
  let checkinTimeMembers30d: number | null = null;
  let checkinTimePeakShare30d: number | null = null;
  if (input.checkins && input.checkinStatusKnown) {
    const recent = input.checkins.filter((checkin) =>
      checkin.reviewStatus !== 'rejected'
      && inWindow(checkin.createdAt, since30));
    checkinTime30d = recent.length;
    checkinTimeMembers30d = new Set(
      recent.map((checkin) => checkin.userId).filter(Boolean)).size;
    if (recent.length === 0) {
      checkinTimePeakShare30d = 0;
    } else {
      const counts = new Map<CheckinTimeBucket, number>();
      for (const checkin of recent) {
        const bucket = bucketOfHour(new Date(checkin.createdAt).getHours());
        counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
      }
      checkinTimePeakShare30d = Math.round(
        (Math.max(...counts.values()) / recent.length) * 100);
    }
  }

  let followingPairsActive: number | null = null;
  let followingMembersActive: number | null = null;
  let followingActivityPosts7d: number | null = null;
  if (input.follows) {
    const active = input.follows.filter(
      (follow) => follow.status === 'active'
        && follow.followerId && follow.followedId
        && follow.followerId !== follow.followedId);
    followingPairsActive = new Set(active.map(
      (follow) => `${follow.followerId}:${follow.followedId}`)).size;
    followingMembersActive = new Set(
      active.map((follow) => follow.followerId)).size;
    if (input.posts) {
      const followed = new Set(active.map((follow) => follow.followedId));
      followingActivityPosts7d = input.posts.filter((post) =>
        followed.has(post.userId)
        && inWindow(post.createdAt, since7)).length;
    }
  }

  return {
    topicNewPosts7d,
    topicNewKinds7d,
    topicNewAuthors7d,
    myRegionMeetupsUpcoming,
    myRegionKindsUpcoming,
    myRegionGoingUpcoming,
    reviewAuthors90d,
    reviewAuthorReviews90d,
    reviewAuthorEvents90d,
    memberJoins30d,
    memberJoinsPrev30d,
    memberJoinGroups30d,
    checkinTime30d,
    checkinTimeMembers30d,
    checkinTimePeakShare30d,
    followingPairsActive,
    followingMembersActive,
    followingActivityPosts7d,
  };
}
