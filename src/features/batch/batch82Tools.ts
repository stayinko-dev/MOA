import { regionOfLocation } from '../explore/exploreBrowse';

/**
 * Batch unit 82, six units in one PR, no migration:
 * 1. Home my groups this month: meetups of my active groups
 *    in this calendar month against last month. Home does
 *    not load board posts, so this is meetup-based and says
 *    so. Sample, seed and archived groups never count.
 * 2. Explore group topic x region ranking: real groups
 *    placed by the region of their next located upcoming
 *    meetup (groups have no region column), ranked by
 *    topic and region. Groups without one stay unplaced.
 * 3. Meetup review follow summary: how this meetup's
 *    review authors connect to me (following / follower /
 *    mutual / none) and the average rating of connected
 *    against unconnected authors. Only my own follow links
 *    are read; links between other members are not shown.
 * 4. Group board category ranking: board posts of the last
 *    30 days by category with tied ranks, share, authors,
 *    photo posts and my posts. Announcements never count.
 * 5. Challenge participant region rank trend: declared
 *    cities ranked by check-ins of the last 28 days with
 *    the prior 28 days rank and movement. Private profiles
 *    stay unknown, rejected check-ins never count.
 * 6. My message monthly summary: conversations whose last
 *    message falls in this calendar month against last
 *    month. This is last-message based, not a message
 *    count, and says so. Bodies are never read here.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles, topics,
 * city names and bodies are never reported.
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

function average(total: number, count: number): number | null {
  return count === 0 ? null : Math.round((total / count) * 10) / 10;
}

export type TrendDirection = 'up' | 'down' | 'flat' | 'new';

function directionOf(current: number, prior: number): TrendDirection {
  if (current > 0 && prior === 0) return 'new';
  if (current > prior) return 'up';
  if (current < prior) return 'down';
  return 'flat';
}

function inWindow(time: number, now: Date, days: number): boolean {
  return Number.isFinite(time) && time <= now.getTime()
    && time >= now.getTime() - days * DAY_MS;
}

/** 0 = this calendar month, 1 = last month, -1 = neither. */
function monthBucket(time: number, now: Date): number {
  if (!Number.isFinite(time)) return -1;
  const date = new Date(time);
  const diff = (now.getFullYear() - date.getFullYear()) * 12
    + (now.getMonth() - date.getMonth());
  return diff === 0 || diff === 1 ? diff : -1;
}

// --- 1. Home my groups this month --------------------------------------

export type HomeGroupMonthRow = {
  communityId: string;
  communityName: string;
  topic: string;
  meetupsMonth: number;
  meetupsPrior: number;
  goingMonth: number;
  myGoingMonth: number;
  nextMeetupId: string;
  nextTitle: string;
  nextStartsAt: string;
  direction: TrendDirection;
};

export type HomeGroupMonth = {
  rows: HomeGroupMonthRow[];
  myGroups: number;
  activeGroups: number;
  quietGroups: number;
  meetupsMonth: number;
  meetupsPrior: number;
  goingMonth: number;
  myGoingMonth: number;
  upcomingMonth: number;
  heldMonth: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeHomeGroupMonth(input: {
  groups: {
    id: string; name: string; topic: string; member: boolean;
    sample: boolean; seed?: boolean; status?: string;
  }[];
  meetups: {
    id: string; communityId: string; title: string;
    startsAt: string; goingCount: number; rsvpedByMe: boolean;
    mine: boolean; sample: boolean; seed?: boolean;
  }[];
  now?: Date;
}): HomeGroupMonth {
  const now = input.now ?? new Date();
  type Entry = {
    communityId: string; communityName: string; topic: string;
    meetupsMonth: number; meetupsPrior: number; goingMonth: number;
    myGoingMonth: number; nextMeetupId: string; nextTitle: string;
    nextStartsAt: string;
  };
  const byGroup = new Map<string, Entry>();
  for (const group of input.groups) {
    if (!group.id || !group.member || group.sample || group.seed
      || group.status === 'archived' || byGroup.has(group.id)) continue;
    byGroup.set(group.id, {
      communityId: group.id, communityName: group.name,
      topic: group.topic, meetupsMonth: 0, meetupsPrior: 0,
      goingMonth: 0, myGoingMonth: 0, nextMeetupId: '',
      nextTitle: '', nextStartsAt: '',
    });
  }
  const seen = new Set<string>();
  let meetupsMonth = 0;
  let meetupsPrior = 0;
  let goingMonth = 0;
  let myGoingMonth = 0;
  let upcomingMonth = 0;
  let heldMonth = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    const entry = byGroup.get(meetup.communityId);
    if (!entry) continue;
    seen.add(meetup.id);
    const time = timeOf(meetup.startsAt);
    const bucket = monthBucket(time, now);
    if (bucket === 0) {
      entry.meetupsMonth += 1;
      meetupsMonth += 1;
      entry.goingMonth += Math.max(0, meetup.goingCount || 0);
      goingMonth += Math.max(0, meetup.goingCount || 0);
      if (meetup.rsvpedByMe || meetup.mine) {
        entry.myGoingMonth += 1;
        myGoingMonth += 1;
      }
      if (time >= now.getTime()) upcomingMonth += 1;
      else heldMonth += 1;
    } else if (bucket === 1) {
      entry.meetupsPrior += 1;
      meetupsPrior += 1;
    }
    if (Number.isFinite(time) && time >= now.getTime()
      && (!entry.nextStartsAt || meetup.startsAt < entry.nextStartsAt)) {
      entry.nextStartsAt = meetup.startsAt;
      entry.nextMeetupId = meetup.id;
      entry.nextTitle = meetup.title;
    }
  }
  const rows = [...byGroup.values()]
    .filter((entry) => entry.meetupsMonth > 0 || entry.meetupsPrior > 0)
    .sort((a, b) => b.meetupsMonth - a.meetupsMonth
      || b.goingMonth - a.goingMonth
      || a.communityName.localeCompare(b.communityName))
    .slice(0, 5)
    .map((entry): HomeGroupMonthRow => ({
      ...entry,
      direction: directionOf(entry.meetupsMonth, entry.meetupsPrior),
    }));
  const activeGroups = [...byGroup.values()]
    .filter((entry) => entry.meetupsMonth > 0).length;
  return {
    rows,
    myGroups: byGroup.size,
    activeGroups,
    quietGroups: byGroup.size - activeGroups,
    meetupsMonth,
    meetupsPrior,
    goingMonth,
    myGoingMonth,
    upcomingMonth,
    heldMonth,
    direction: directionOf(meetupsMonth, meetupsPrior),
    quiet: byGroup.size === 0
      || (meetupsMonth === 0 && meetupsPrior === 0),
  };
}

// --- 2. Explore group topic x region ranking ---------------------------

export type GroupTopicRegionRow = {
  rank: number;
  topic: string;
  region: string;
  groups: number;
  meetups: number;
  going: number;
  openJoin: number;
  myGroups: number;
  sharePercent: number;
  topGroupId: string;
  topGroupName: string;
  nextStartsAt: string;
};

export type GroupTopicRegionRank = {
  rows: GroupTopicRegionRow[];
  placed: number;
  unplaced: number;
  pairs: number;
  meetups: number;
  going: number;
  quiet: boolean;
};

export function summarizeGroupTopicRegionRank(input: {
  groups: {
    id: string; name: string; topic: string; joinPolicy: string;
    member: boolean; sample: boolean; seed?: boolean;
    status?: string;
  }[];
  meetups: {
    id: string; communityId: string; startsAt: string;
    location: string | null; goingCount: number;
    sample: boolean; seed?: boolean;
  }[];
  now?: Date;
}): GroupTopicRegionRank {
  const now = input.now ?? new Date();
  const groupById = new Map<string, (typeof input.groups)[number]>();
  for (const group of input.groups) {
    if (!group.id || group.sample || group.seed
      || group.status === 'archived' || groupById.has(group.id)) continue;
    groupById.set(group.id, group);
  }
  type Placed = {
    region: string; nextStartsAt: string;
    meetups: number; going: number;
  };
  const placed = new Map<string, Placed>();
  const upcoming = input.meetups
    .filter((meetup) => meetup.id && !meetup.sample && !meetup.seed
      && groupById.has(meetup.communityId)
      && Number.isFinite(timeOf(meetup.startsAt))
      && timeOf(meetup.startsAt) >= now.getTime())
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const seen = new Set<string>();
  for (const meetup of upcoming) {
    if (seen.has(meetup.id)) continue;
    seen.add(meetup.id);
    const region = regionOfLocation(meetup.location);
    const entry = placed.get(meetup.communityId);
    if (!entry) {
      if (!region) continue;
      placed.set(meetup.communityId, {
        region, nextStartsAt: meetup.startsAt,
        meetups: 1, going: Math.max(0, meetup.goingCount || 0),
      });
    } else if (region && norm(region) === norm(entry.region)) {
      entry.meetups += 1;
      entry.going += Math.max(0, meetup.goingCount || 0);
    }
  }
  type Pair = {
    topic: string; region: string; groups: number;
    meetups: number; going: number; openJoin: number;
    myGroups: number; topGroupId: string; topGroupName: string;
    topMeetups: number; nextStartsAt: string;
  };
  const byPair = new Map<string, Pair>();
  let meetups = 0;
  let going = 0;
  for (const [groupId, entry] of placed) {
    const group = groupById.get(groupId)!;
    const topic = norm(group.topic) || 'general';
    const key = `${topic}:${norm(entry.region)}`;
    const pair = byPair.get(key) ?? {
      topic, region: entry.region, groups: 0, meetups: 0, going: 0,
      openJoin: 0, myGroups: 0, topGroupId: groupId,
      topGroupName: group.name, topMeetups: 0,
      nextStartsAt: entry.nextStartsAt,
    };
    pair.groups += 1;
    pair.meetups += entry.meetups;
    pair.going += entry.going;
    meetups += entry.meetups;
    going += entry.going;
    if (group.joinPolicy === 'open') pair.openJoin += 1;
    if (group.member) pair.myGroups += 1;
    if (entry.meetups > pair.topMeetups
      || (entry.meetups === pair.topMeetups
        && entry.nextStartsAt < pair.nextStartsAt)) {
      pair.topGroupId = groupId;
      pair.topGroupName = group.name;
      pair.topMeetups = entry.meetups;
    }
    if (entry.nextStartsAt < pair.nextStartsAt) {
      pair.nextStartsAt = entry.nextStartsAt;
    }
    byPair.set(key, pair);
  }
  const sorted = [...byPair.values()]
    .sort((a, b) => b.groups - a.groups
      || b.meetups - a.meetups
      || b.going - a.going
      || a.nextStartsAt.localeCompare(b.nextStartsAt));
  let lastKey = '';
  let lastRank = 0;
  const rows = sorted.slice(0, 5)
    .map((pair, index): GroupTopicRegionRow => {
      const key = `${pair.groups}:${pair.meetups}`;
      if (key !== lastKey) {
        lastKey = key;
        lastRank = index + 1;
      }
      return {
        rank: lastRank,
        topic: pair.topic,
        region: pair.region,
        groups: pair.groups,
        meetups: pair.meetups,
        going: pair.going,
        openJoin: pair.openJoin,
        myGroups: pair.myGroups,
        sharePercent: share(pair.groups, placed.size),
        topGroupId: pair.topGroupId,
        topGroupName: pair.topGroupName,
        nextStartsAt: pair.nextStartsAt,
      };
    });
  return {
    rows,
    placed: placed.size,
    unplaced: groupById.size - placed.size,
    pairs: byPair.size,
    meetups,
    going,
    quiet: placed.size === 0,
  };
}

// --- 3. Meetup review follow summary -----------------------------------

export type ReviewFollowRelation =
  'mutual' | 'following' | 'follower' | 'none';

export type ReviewFollowRow = {
  userId: string;
  displayName: string;
  username: string;
  relation: ReviewFollowRelation;
  reviews: number;
  average: number;
  latestAt: string;
};

export type ReviewFollowSummary = {
  rows: ReviewFollowRow[];
  reviews: number;
  authors: number;
  following: number;
  followers: number;
  mutual: number;
  unconnected: number;
  connectedSharePercent: number;
  connectedAverage: number | null;
  unconnectedAverage: number | null;
  myReview: boolean;
  quiet: boolean;
};

export function summarizeReviewFollowSummary(input: {
  reviews: {
    id: string; userId: string; displayName: string;
    username: string; rating: number; createdAt: string;
    mine: boolean;
  }[];
  myUserId: string | null;
  followingIds: string[];
  followerIds: string[];
}): ReviewFollowSummary {
  const following = new Set(input.followingIds);
  const followers = new Set(input.followerIds);
  type Entry = {
    userId: string; displayName: string; username: string;
    reviews: number; ratingTotal: number; latestAt: string;
  };
  const byAuthor = new Map<string, Entry>();
  const seen = new Set<string>();
  let reviews = 0;
  let myReview = false;
  for (const review of input.reviews) {
    if (!review.id || seen.has(review.id) || !review.userId) continue;
    seen.add(review.id);
    if (review.mine || review.userId === input.myUserId) {
      myReview = true;
      continue;
    }
    if (!(review.rating >= 1 && review.rating <= 5)) continue;
    reviews += 1;
    const entry = byAuthor.get(review.userId) ?? {
      userId: review.userId, displayName: review.displayName,
      username: review.username, reviews: 0, ratingTotal: 0,
      latestAt: review.createdAt,
    };
    entry.reviews += 1;
    entry.ratingTotal += review.rating;
    if (review.createdAt > entry.latestAt) {
      entry.latestAt = review.createdAt;
      entry.displayName = review.displayName;
      entry.username = review.username;
    }
    byAuthor.set(review.userId, entry);
  }
  const relationOf = (userId: string): ReviewFollowRelation => {
    const isFollowing = following.has(userId);
    const isFollower = followers.has(userId);
    return isFollowing && isFollower ? 'mutual'
      : isFollowing ? 'following'
        : isFollower ? 'follower' : 'none';
  };
  let followingCount = 0;
  let followerCount = 0;
  let mutual = 0;
  let unconnected = 0;
  let connectedTotal = 0;
  let connectedReviews = 0;
  let unconnectedTotal = 0;
  let unconnectedReviews = 0;
  for (const entry of byAuthor.values()) {
    const relation = relationOf(entry.userId);
    if (relation === 'mutual') mutual += 1;
    else if (relation === 'following') followingCount += 1;
    else if (relation === 'follower') followerCount += 1;
    else unconnected += 1;
    if (relation === 'none') {
      unconnectedTotal += entry.ratingTotal;
      unconnectedReviews += entry.reviews;
    } else {
      connectedTotal += entry.ratingTotal;
      connectedReviews += entry.reviews;
    }
  }
  const rows = [...byAuthor.values()]
    .sort((a, b) => b.reviews - a.reviews
      || b.ratingTotal / b.reviews - a.ratingTotal / a.reviews
      || b.latestAt.localeCompare(a.latestAt))
    .slice(0, 5)
    .map((entry): ReviewFollowRow => ({
      userId: entry.userId,
      displayName: entry.displayName,
      username: entry.username,
      relation: relationOf(entry.userId),
      reviews: entry.reviews,
      average: average(entry.ratingTotal, entry.reviews) ?? 0,
      latestAt: entry.latestAt,
    }));
  const connected = byAuthor.size - unconnected;
  return {
    rows,
    reviews,
    authors: byAuthor.size,
    following: followingCount,
    followers: followerCount,
    mutual,
    unconnected,
    connectedSharePercent: share(connected, byAuthor.size),
    connectedAverage: average(connectedTotal, connectedReviews),
    unconnectedAverage: average(unconnectedTotal, unconnectedReviews),
    myReview,
    quiet: byAuthor.size === 0,
  };
}

// --- 4. Group board category ranking -----------------------------------

export type BoardCategoryRankRow = {
  rank: number;
  category: string;
  posts30d: number;
  postsPrior30d: number;
  authors30d: number;
  photo30d: number;
  myPosts30d: number;
  sharePercent: number;
  latestPostId: string;
  latestAt: string;
  direction: TrendDirection;
};

export type BoardCategoryRank = {
  rows: BoardCategoryRankRow[];
  posts30d: number;
  postsPrior30d: number;
  authors30d: number;
  kinds30d: number;
  announcements30d: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeBoardCategoryRank(input: {
  posts: {
    id: string; userId: string; kind: string; category: string;
    photoUrl: string | null; createdAt: string; mine: boolean;
  }[];
  now?: Date;
}): BoardCategoryRank {
  const now = input.now ?? new Date();
  type Entry = {
    category: string; posts30d: number; postsPrior30d: number;
    authors: Set<string>; photo30d: number; myPosts30d: number;
    latestPostId: string; latestAt: string;
  };
  const byCategory = new Map<string, Entry>();
  const authors30d = new Set<string>();
  const seen = new Set<string>();
  let posts30d = 0;
  let postsPrior30d = 0;
  let announcements30d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id)) continue;
    seen.add(post.id);
    const time = timeOf(post.createdAt);
    const recent = inWindow(time, now, 30);
    const prior = !recent && inWindow(time, now, 60);
    if (!recent && !prior) continue;
    if (post.kind === 'announcement') {
      if (recent) announcements30d += 1;
      continue;
    }
    const category = norm(post.category) || 'general';
    const entry = byCategory.get(category) ?? {
      category, posts30d: 0, postsPrior30d: 0,
      authors: new Set<string>(), photo30d: 0, myPosts30d: 0,
      latestPostId: '', latestAt: '',
    };
    if (recent) {
      entry.posts30d += 1;
      posts30d += 1;
      if (post.userId) {
        entry.authors.add(post.userId);
        authors30d.add(post.userId);
      }
      if (post.photoUrl) entry.photo30d += 1;
      if (post.mine) entry.myPosts30d += 1;
      if (post.createdAt > entry.latestAt) {
        entry.latestAt = post.createdAt;
        entry.latestPostId = post.id;
      }
    } else {
      entry.postsPrior30d += 1;
      postsPrior30d += 1;
    }
    byCategory.set(category, entry);
  }
  const sorted = [...byCategory.values()]
    .filter((entry) => entry.posts30d > 0)
    .sort((a, b) => b.posts30d - a.posts30d
      || b.authors.size - a.authors.size
      || b.latestAt.localeCompare(a.latestAt)
      || a.category.localeCompare(b.category));
  let lastKey = '';
  let lastRank = 0;
  const rows = sorted.map((entry, index): BoardCategoryRankRow => {
    const key = `${entry.posts30d}:${entry.authors.size}`;
    if (key !== lastKey) {
      lastKey = key;
      lastRank = index + 1;
    }
    return {
      rank: lastRank,
      category: entry.category,
      posts30d: entry.posts30d,
      postsPrior30d: entry.postsPrior30d,
      authors30d: entry.authors.size,
      photo30d: entry.photo30d,
      myPosts30d: entry.myPosts30d,
      sharePercent: share(entry.posts30d, posts30d),
      latestPostId: entry.latestPostId,
      latestAt: entry.latestAt,
      direction: directionOf(entry.posts30d, entry.postsPrior30d),
    };
  });
  return {
    rows,
    posts30d,
    postsPrior30d,
    authors30d: authors30d.size,
    kinds30d: sorted.length,
    announcements30d,
    direction: directionOf(posts30d, postsPrior30d),
    quiet: posts30d === 0,
  };
}

// --- 5. Challenge participant region rank trend -------------------------

export type ParticipantRegionRankTrendRow = {
  rank: number;
  priorRank: number | null;
  movement: number | null;
  city: string;
  participants: number;
  active28d: number;
  checkins28d: number;
  checkinsPrior28d: number;
  sharePercent: number;
  averageProgress: number;
  completed: number;
  mine: boolean;
  direction: TrendDirection;
};

export type ParticipantRegionRankTrend = {
  rows: ParticipantRegionRankTrendRow[];
  checkins28d: number;
  checkinsPrior28d: number;
  kinds: number;
  unknown28d: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeParticipantRegionRankTrend(input: {
  participants: {
    userId: string; progress: number; completed: boolean;
    mine: boolean;
  }[];
  cities: Record<string, string>;
  myCity?: string;
  checkins: {
    id: string; userId: string; createdAt: string;
    reviewStatus: string;
  }[];
  now?: Date;
}): ParticipantRegionRankTrend {
  const now = input.now ?? new Date();
  type Entry = {
    city: string; participants: number; progressTotal: number;
    completed: number; active: Set<string>;
    checkins28d: number; checkinsPrior28d: number;
  };
  const byCity = new Map<string, Entry>();
  const cityOf = new Map<string, string>();
  const seenUsers = new Set<string>();
  for (const participant of input.participants) {
    if (!participant.userId || seenUsers.has(participant.userId)) {
      continue;
    }
    seenUsers.add(participant.userId);
    const city = (input.cities[participant.userId] ?? '').trim();
    if (!city) continue;
    cityOf.set(participant.userId, norm(city));
    const entry = byCity.get(norm(city)) ?? {
      city, participants: 0, progressTotal: 0, completed: 0,
      active: new Set<string>(), checkins28d: 0,
      checkinsPrior28d: 0,
    };
    entry.participants += 1;
    entry.progressTotal += Math.max(0, Math.min(100,
      participant.progress || 0));
    if (participant.completed) entry.completed += 1;
    byCity.set(norm(city), entry);
  }
  const seen = new Set<string>();
  let checkins28d = 0;
  let checkinsPrior28d = 0;
  let unknown28d = 0;
  for (const checkin of input.checkins) {
    if (!checkin.id || seen.has(checkin.id)
      || checkin.reviewStatus === 'rejected') continue;
    seen.add(checkin.id);
    const time = timeOf(checkin.createdAt);
    const recent = inWindow(time, now, 28);
    const prior = !recent && inWindow(time, now, 56);
    if (!recent && !prior) continue;
    const entry = byCity.get(cityOf.get(checkin.userId) ?? '');
    if (!entry) {
      if (recent) unknown28d += 1;
      continue;
    }
    if (recent) {
      entry.checkins28d += 1;
      entry.active.add(checkin.userId);
      checkins28d += 1;
    } else {
      entry.checkinsPrior28d += 1;
      checkinsPrior28d += 1;
    }
  }
  const entries = [...byCity.values()]
    .filter((entry) => entry.checkins28d > 0
      || entry.checkinsPrior28d > 0);
  const rankOf = (
    list: Entry[],
    score: (entry: Entry) => string,
  ) => {
    const ranks = new Map<string, number>();
    let lastKey = '';
    let lastRank = 0;
    list.forEach((entry, index) => {
      const key = score(entry);
      if (key !== lastKey) {
        lastKey = key;
        lastRank = index + 1;
      }
      ranks.set(norm(entry.city), lastRank);
    });
    return ranks;
  };
  const currentSorted = [...entries]
    .sort((a, b) => b.checkins28d - a.checkins28d
      || b.active.size - a.active.size
      || a.city.localeCompare(b.city));
  const currentRanks = rankOf(currentSorted,
    (entry) => `${entry.checkins28d}:${entry.active.size}`);
  const priorSorted = entries
    .filter((entry) => entry.checkinsPrior28d > 0)
    .sort((a, b) => b.checkinsPrior28d - a.checkinsPrior28d
      || a.city.localeCompare(b.city));
  const priorRanks = rankOf(priorSorted,
    (entry) => String(entry.checkinsPrior28d));
  const myCity = norm(input.myCity ?? '');
  const rows = currentSorted.slice(0, 5)
    .map((entry): ParticipantRegionRankTrendRow => {
      const rank = currentRanks.get(norm(entry.city)) ?? 0;
      const priorRank = priorRanks.get(norm(entry.city)) ?? null;
      return {
        rank,
        priorRank,
        movement: priorRank === null ? null : priorRank - rank,
        city: entry.city,
        participants: entry.participants,
        active28d: entry.active.size,
        checkins28d: entry.checkins28d,
        checkinsPrior28d: entry.checkinsPrior28d,
        sharePercent: share(entry.checkins28d, checkins28d),
        averageProgress: entry.participants === 0 ? 0
          : Math.round(entry.progressTotal / entry.participants),
        completed: entry.completed,
        mine: myCity !== '' && norm(entry.city) === myCity,
        direction: directionOf(
          entry.checkins28d, entry.checkinsPrior28d),
      };
    });
  return {
    rows,
    checkins28d,
    checkinsPrior28d,
    kinds: entries.length,
    unknown28d,
    direction: directionOf(checkins28d, checkinsPrior28d),
    quiet: entries.length === 0,
  };
}

// --- 6. My message monthly summary -------------------------------------

export type MyMessageMonthRow = {
  conversationId: string;
  title: string;
  kind: string;
  unreadCount: number;
  lastMessageAt: string;
  lastMessageMine: boolean;
};

export type MyMessageMonth = {
  rows: MyMessageMonthRow[];
  activeMonth: number;
  activePrior: number;
  directMonth: number;
  groupMonth: number;
  unread: number;
  unreadConversations: number;
  today: number;
  mineLastMonth: number;
  activeDaysMonth: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeMyMessageMonth(input: {
  conversations: {
    id: string; kind: string; title: string;
    lastMessageAt: string | null; lastMessageMine: boolean;
    unreadCount: number;
  }[];
  now?: Date;
}): MyMessageMonth {
  const now = input.now ?? new Date();
  const todayStart = new Date(
    now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const seen = new Set<string>();
  const activeDays = new Set<string>();
  const rows: MyMessageMonthRow[] = [];
  let activeMonth = 0;
  let activePrior = 0;
  let directMonth = 0;
  let groupMonth = 0;
  let unread = 0;
  let unreadConversations = 0;
  let today = 0;
  let mineLastMonth = 0;
  for (const conversation of input.conversations) {
    if (!conversation.id || seen.has(conversation.id)) continue;
    seen.add(conversation.id);
    if (conversation.unreadCount > 0) {
      unread += conversation.unreadCount;
      unreadConversations += 1;
    }
    if (!conversation.lastMessageAt) continue;
    const time = timeOf(conversation.lastMessageAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    const bucket = monthBucket(time, now);
    if (bucket === 1) {
      activePrior += 1;
      continue;
    }
    if (bucket !== 0) continue;
    activeMonth += 1;
    if (conversation.kind === 'community') groupMonth += 1;
    else directMonth += 1;
    if (time >= todayStart) today += 1;
    if (conversation.lastMessageMine) mineLastMonth += 1;
    const date = new Date(time);
    activeDays.add(
      `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`);
    rows.push({
      conversationId: conversation.id,
      title: conversation.title,
      kind: conversation.kind,
      unreadCount: Math.max(0, conversation.unreadCount || 0),
      lastMessageAt: conversation.lastMessageAt,
      lastMessageMine: conversation.lastMessageMine,
    });
  }
  rows.sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
  return {
    rows: rows.slice(0, 3),
    activeMonth,
    activePrior,
    directMonth,
    groupMonth,
    unread,
    unreadConversations,
    today,
    mineLastMonth,
    activeDaysMonth: activeDays.size,
    direction: directionOf(activeMonth, activePrior),
    quiet: activeMonth === 0 && activePrior === 0,
  };
}

// --- Admin aggregates --------------------------------------------------

export type Batch82AdminMetrics = {
  homeGroupMonthMeetups: number | null;
  homeGroupMonthGroups: number | null;
  homeGroupMonthGoing: number | null;
  groupTopicRegionPairs: number | null;
  groupTopicRegionGroups: number | null;
  groupTopicRegionMeetups: number | null;
  reviewFollowReviews90d: number | null;
  reviewFollowAuthors90d: number | null;
  reviewFollowPairs90d: number | null;
  boardCategoryRankPosts30d: number | null;
  boardCategoryRankAuthors30d: number | null;
  boardCategoryRankGroups30d: number | null;
  participantRegionRankTrendCheckins28d: number | null;
  participantRegionRankTrendPrior28d: number | null;
  participantRegionRankTrendKinds28d: number | null;
  messageMonthConversations: number | null;
  messageMonthMessages: number | null;
  messageMonthSenders: number | null;
};

export const BATCH82_ADMIN_UNAVAILABLE: Batch82AdminMetrics = {
  homeGroupMonthMeetups: null,
  homeGroupMonthGroups: null,
  homeGroupMonthGoing: null,
  groupTopicRegionPairs: null,
  groupTopicRegionGroups: null,
  groupTopicRegionMeetups: null,
  reviewFollowReviews90d: null,
  reviewFollowAuthors90d: null,
  reviewFollowPairs90d: null,
  boardCategoryRankPosts30d: null,
  boardCategoryRankAuthors30d: null,
  boardCategoryRankGroups30d: null,
  participantRegionRankTrendCheckins28d: null,
  participantRegionRankTrendPrior28d: null,
  participantRegionRankTrendKinds28d: null,
  messageMonthConversations: null,
  messageMonthMessages: null,
  messageMonthSenders: null,
};

export function summarizeBatch82AdminMetrics(input: {
  groups: {
    id: string; topic: string; status: string; seed: boolean;
  }[] | null;
  groupTopicKnown: boolean;
  events: {
    id: string; communityId: string; startsAt: string;
    location: string | null; seed: boolean;
  }[] | null;
  rsvps: {
    eventId: string; userId: string; status: string;
  }[] | null;
  reviews: {
    id: string; userId: string; createdAt: string;
  }[] | null;
  follows: {
    followerId: string; followedId: string; status: string;
  }[] | null;
  boardPosts: {
    id: string; communityId: string; userId: string;
    kind: string; category: string; createdAt: string;
  }[] | null;
  boardCategoryKnown: boolean;
  participants: {
    challengeId: string; userId: string;
  }[] | null;
  profiles: {
    id: string; city: string; visibility: string | null;
  }[] | null;
  profileCityKnown: boolean;
  checkins: {
    id: string; userId: string; createdAt: string;
    reviewStatus: string;
  }[] | null;
  messages: {
    id: string; conversationId: string; senderId: string;
    createdAt: string;
  }[] | null;
  now?: Date;
}): Batch82AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch82AdminMetrics = { ...BATCH82_ADMIN_UNAVAILABLE };

  const realGroups = input.groups === null ? null
    : new Map(input.groups
      .filter((group) => group.id && !group.seed
        && group.status !== 'archived')
      .map((group) => [group.id, group]));
  const realEvents = input.events === null ? null
    : input.events.filter((event) => event.id && !event.seed
      && (realGroups === null || realGroups.has(event.communityId)));

  // 1. Group meetups this calendar month (supply side of the
  //    home panel; going counts need the RSVP rows).
  if (realEvents !== null) {
    const monthEvents = realEvents.filter(
      (event) => monthBucket(timeOf(event.startsAt), now) === 0);
    metrics.homeGroupMonthMeetups = monthEvents.length;
    metrics.homeGroupMonthGroups = new Set(
      monthEvents.map((event) => event.communityId)).size;
    if (input.rsvps !== null) {
      const monthIds = new Set(monthEvents.map((event) => event.id));
      metrics.homeGroupMonthGoing = input.rsvps.filter(
        (rsvp) => monthIds.has(rsvp.eventId)
          && rsvp.status === 'going').length;
    }
  }

  // 2. Topic x region pairs from placed groups.
  if (realGroups !== null && realEvents !== null
    && input.groupTopicKnown) {
    const summary = summarizeGroupTopicRegionRank({
      groups: [...realGroups.values()].map((group) => ({
        id: group.id, name: '', topic: group.topic,
        joinPolicy: '', member: false, sample: false,
        seed: group.seed, status: group.status,
      })),
      meetups: realEvents.map((event) => ({
        id: event.id, communityId: event.communityId,
        startsAt: event.startsAt, location: event.location,
        goingCount: 0, sample: false, seed: event.seed,
      })),
      now,
    });
    metrics.groupTopicRegionPairs = summary.pairs;
    metrics.groupTopicRegionGroups = summary.placed;
    metrics.groupTopicRegionMeetups = summary.meetups;
  }

  // 3. Reviews of the last 90 days and follow links between
  //    distinct review authors.
  if (input.reviews !== null) {
    const recent = input.reviews.filter((review) => review.id
      && review.userId && inWindow(timeOf(review.createdAt), now, 90));
    metrics.reviewFollowReviews90d = recent.length;
    const authors = new Set(recent.map((review) => review.userId));
    metrics.reviewFollowAuthors90d = authors.size;
    if (input.follows !== null) {
      const pairs = new Set<string>();
      for (const follow of input.follows) {
        if (follow.status !== 'active'
          || follow.followerId === follow.followedId
          || !authors.has(follow.followerId)
          || !authors.has(follow.followedId)) continue;
        pairs.add(`${follow.followerId}:${follow.followedId}`);
      }
      metrics.reviewFollowPairs90d = pairs.size;
    }
  }

  // 4. Board category supply of the last 30 days.
  if (input.boardPosts !== null && input.boardCategoryKnown) {
    const recent = input.boardPosts.filter((post) => post.id
      && post.kind !== 'announcement'
      && inWindow(timeOf(post.createdAt), now, 30));
    metrics.boardCategoryRankPosts30d = recent.length;
    metrics.boardCategoryRankAuthors30d = new Set(
      recent.map((post) => post.userId).filter(Boolean)).size;
    metrics.boardCategoryRankGroups30d = new Set(
      recent.map((post) => post.communityId).filter(Boolean)).size;
  }

  // 5. Participant region rank trend supply.
  if (input.participants !== null && input.profiles !== null
    && input.profileCityKnown && input.checkins !== null) {
    const cities: Record<string, string> = {};
    for (const profile of input.profiles) {
      if (profile.visibility === 'private') continue;
      if (profile.city) cities[profile.id] = profile.city;
    }
    const participantIds = [...new Set(
      input.participants.map((p) => p.userId).filter(Boolean))];
    const summary = summarizeParticipantRegionRankTrend({
      participants: participantIds.map((userId) => ({
        userId, progress: 0, completed: false, mine: false,
      })),
      cities,
      checkins: input.checkins,
      now,
    });
    metrics.participantRegionRankTrendCheckins28d =
      summary.checkins28d;
    metrics.participantRegionRankTrendPrior28d =
      summary.checkinsPrior28d;
    metrics.participantRegionRankTrendKinds28d = summary.kinds;
  }

  // 6. Actual messages of this calendar month (the panel is
  //    last-message based; admin counts real message rows).
  if (input.messages !== null) {
    const month = input.messages.filter((message) => message.id
      && monthBucket(timeOf(message.createdAt), now) === 0
      && timeOf(message.createdAt) <= now.getTime());
    metrics.messageMonthMessages = month.length;
    metrics.messageMonthConversations = new Set(
      month.map((message) => message.conversationId)
        .filter(Boolean)).size;
    metrics.messageMonthSenders = new Set(
      month.map((message) => message.senderId).filter(Boolean)).size;
  }

  return metrics;
}
