import { regionOfLocation } from '../explore/exploreBrowse';

/**
 * Batch unit 86, six units in one PR, no migration:
 * 1. Home my followers this week: new active followers of
 *    the last 7 days against the prior 7 days, with mutual
 *    state. Pending requests are counted separately.
 * 2. Explore meetup topic x region ranking: meetups of
 *    the next 28 days ranked by going + waitlist demand.
 *    Scheduled supply, not search demand; unlocated or
 *    untopiced meetups stay unplaced.
 * 3. Meetup review region rank trend: declared cities
 *    ranked by reviews of the last 28 days with the prior
 *    28 days rank. Private or undeclared cities stay unknown.
 * 4. Group board author rank trend: authors ranked by
 *    board posts of the last 28 days with the prior rank.
 *    Announcements never count.
 * 5. Challenge participant follow ranking: participants
 *    ranked by my own connection to them (mutual, then
 *    following, then follower). Other members' follow
 *    graphs are never read.
 * 6. My challenge weekly trend: my check-ins in the last
 *    four weeks against the prior 28 days. Rejected
 *    check-ins and seed challenges never count.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles, topics,
 * city names and bodies are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function norm(value: string): string {
  return (value ?? '').trim().toLowerCase();
}

function share(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
}

export type TrendDirection = 'up' | 'down' | 'flat' | 'new';

function directionOf(current: number, prior: number): TrendDirection {
  if (current > 0 && prior === 0) return 'new';
  if (current > prior) return 'up';
  if (current < prior) return 'down';
  return 'flat';
}

function inPastWindow(time: number, now: Date, days: number): boolean {
  return Number.isFinite(time) && time <= now.getTime()
    && time >= now.getTime() - days * DAY_MS;
}

function inPriorWindow(
  time: number, now: Date, recentDays: number, totalDays: number,
): boolean {
  return Number.isFinite(time)
    && time >= now.getTime() - totalDays * DAY_MS
    && time < now.getTime() - recentDays * DAY_MS;
}

export type RankMovement = 'up' | 'down' | 'same' | 'new';

function tiedRanks<T>(rows: T[], score: (row: T) => number): Map<T, number> {
  const ranks = new Map<T, number>();
  let rank = 0;
  let lastScore = Number.NaN;
  rows.forEach((row, index) => {
    const value = score(row);
    if (value !== lastScore) {
      rank = index + 1;
      lastScore = value;
    }
    ranks.set(row, rank);
  });
  return ranks;
}

function movementOf(rank: number, priorRank: number | null): RankMovement {
  if (priorRank === null) return 'new';
  if (rank < priorRank) return 'up';
  if (rank > priorRank) return 'down';
  return 'same';
}

function rankRows<T extends { priorScore: number }>(
  rows: T[],
  score: (row: T) => number,
  keyOf: (row: T) => string,
): (T & { rank: number; priorRank: number | null;
  movement: RankMovement })[] {
  const recentSorted = rows.filter((row) => score(row) > 0)
    .sort((a, b) => score(b) - score(a)
      || b.priorScore - a.priorScore
      || keyOf(a).localeCompare(keyOf(b)));
  const priorSorted = rows.filter((row) => row.priorScore > 0)
    .sort((a, b) => b.priorScore - a.priorScore
      || keyOf(a).localeCompare(keyOf(b)));
  const ranks = tiedRanks(recentSorted, score);
  const priorRanks = tiedRanks(priorSorted, (row) => row.priorScore);
  const priorByKey = new Map(priorSorted.map((row) => [keyOf(row), row]));
  return recentSorted.slice(0, 5).map((row) => {
    const rank = ranks.get(row) ?? 0;
    const priorRow = priorByKey.get(keyOf(row));
    const priorRank = priorRow
      ? priorRanks.get(priorRow) ?? null : null;
    return {
      ...row, rank, priorRank,
      movement: movementOf(rank, priorRank),
    };
  });
}

// --- 1. Home my followers this week -------------------------------------

export type FwRow = {
  followerId: string;
  displayName: string;
  username: string;
  mutual: boolean;
  today: boolean;
  createdAt: string;
};

export type Fw = {
  rows: FwRow[];
  new7d: number;
  prior7d: number;
  total: number;
  today: number;
  mutualNew7d: number;
  pending: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeFw(input: {
  followers: {
    followerId: string; displayName?: string; username?: string;
    status: string; createdAt: string;
  }[] | null;
  followingIds: string[] | null;
  now?: Date;
}): Fw {
  const empty: Fw = {
    rows: [], new7d: 0, prior7d: 0, total: 0, today: 0,
    mutualNew7d: 0, pending: 0, direction: 'flat', quiet: true,
  };
  if (input.followers === null) return empty;
  const now = input.now ?? new Date();
  const following = new Set(input.followingIds ?? []);
  const seen = new Set<string>();
  const rows: FwRow[] = [];
  let new7d = 0;
  let prior7d = 0;
  let total = 0;
  let today = 0;
  let mutualNew7d = 0;
  let pending = 0;
  const todayKey = now.toDateString();
  for (const follower of input.followers) {
    if (!follower.followerId || seen.has(follower.followerId)) continue;
    seen.add(follower.followerId);
    if (follower.status === 'pending') {
      pending += 1;
      continue;
    }
    if (follower.status !== 'active') continue;
    total += 1;
    const time = timeOf(follower.createdAt);
    if (inPriorWindow(time, now, 7, 14)) prior7d += 1;
    if (!inPastWindow(time, now, 7)) continue;
    new7d += 1;
    const mutual = following.has(follower.followerId);
    if (mutual) mutualNew7d += 1;
    const isToday = new Date(time).toDateString() === todayKey;
    if (isToday) today += 1;
    rows.push({
      followerId: follower.followerId,
      displayName: follower.displayName ?? '',
      username: follower.username ?? '',
      mutual,
      today: isToday,
      createdAt: follower.createdAt,
    });
  }
  rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    rows: rows.slice(0, 5),
    new7d, prior7d, total, today, mutualNew7d, pending,
    direction: directionOf(new7d, prior7d),
    quiet: new7d === 0 && pending === 0,
  };
}

// --- 2. Explore meetup topic x region ranking ---------------------------

export type MtrRow = {
  topic: string;
  region: string;
  rank: number;
  meetups: number;
  demand: number;
  going: number;
  waitlisted: number;
  groups: number;
  free: number;
  soon7d: number;
  sharePercent: number;
  nextMeetupId: string;
  nextTitle: string;
  nextStartsAt: string;
};

export type Mtr = {
  rows: MtrRow[];
  meetups: number;
  demand: number;
  pairs: number;
  unplaced: number;
  quiet: boolean;
};

export function summarizeMtr(input: {
  meetups: {
    id: string; communityId: string; topic: string; title: string;
    startsAt: string; location: string | null;
    goingCount?: number; waitlistCount?: number;
    priceKrw?: number; sample?: boolean; seed?: boolean;
    past?: boolean;
  }[];
  now?: Date;
}): Mtr {
  const now = input.now ?? new Date();
  type Entry = Omit<MtrRow,
    'rank' | 'groups' | 'sharePercent'> & { groupIds: Set<string> };
  const byPair = new Map<string, Entry>();
  const seen = new Set<string>();
  let meetups = 0;
  let demand = 0;
  let unplaced = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed || meetup.past) continue;
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()
      || time > now.getTime() + 28 * DAY_MS) continue;
    seen.add(meetup.id);
    const topic = norm(meetup.topic);
    const region = regionOfLocation(meetup.location);
    if (!topic || !region) {
      unplaced += 1;
      continue;
    }
    meetups += 1;
    const going = Math.max(0, meetup.goingCount || 0);
    const waitlisted = Math.max(0, meetup.waitlistCount || 0);
    demand += going + waitlisted;
    const key = `${topic}\n${norm(region)}`;
    const entry = byPair.get(key) ?? {
      topic, region, meetups: 0, demand: 0, going: 0,
      waitlisted: 0, groupIds: new Set<string>(), free: 0,
      soon7d: 0, nextMeetupId: '', nextTitle: '', nextStartsAt: '',
    };
    entry.meetups += 1;
    entry.going += going;
    entry.waitlisted += waitlisted;
    entry.demand += going + waitlisted;
    if (meetup.communityId) entry.groupIds.add(meetup.communityId);
    if ((meetup.priceKrw ?? 0) === 0) entry.free += 1;
    if (time <= now.getTime() + 7 * DAY_MS) entry.soon7d += 1;
    if (!entry.nextStartsAt || meetup.startsAt < entry.nextStartsAt) {
      entry.nextStartsAt = meetup.startsAt;
      entry.nextMeetupId = meetup.id;
      entry.nextTitle = meetup.title ?? '';
    }
    byPair.set(key, entry);
  }
  const sorted = [...byPair.values()]
    .map(({ groupIds, ...row }) => ({
      ...row,
      groups: groupIds.size,
      sharePercent: share(row.demand, demand),
    }))
    .sort((a, b) => b.demand - a.demand || b.meetups - a.meetups
      || a.nextStartsAt.localeCompare(b.nextStartsAt)
      || `${a.topic}-${a.region}`.localeCompare(`${b.topic}-${b.region}`));
  const ranks = tiedRanks(sorted, (row) => row.demand);
  return {
    rows: sorted.slice(0, 5).map((row) => ({
      ...row, rank: ranks.get(row) ?? 0,
    })),
    meetups,
    demand,
    pairs: byPair.size,
    unplaced,
    quiet: meetups === 0,
  };
}

// --- 3. Meetup review region rank trend ---------------------------------

export type RrrRow = {
  city: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  recent: number;
  priorScore: number;
  recentSharePercent: number;
  priorSharePercent: number;
  averageRating: number;
  positive: number;
  authors: number;
  mine: boolean;
};

export type Rrr = {
  rows: RrrRow[];
  recent: number;
  prior: number;
  knownRecent: number;
  knownPrior: number;
  kinds: number;
  unknown: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeRrr(input: {
  reviews: {
    id: string; userId: string; rating: number;
    createdAt: string; mine?: boolean;
  }[];
  cities: Record<string, string>;
  now?: Date;
}): Rrr {
  const now = input.now ?? new Date();
  type Entry = {
    city: string; recent: number; priorScore: number;
    ratingSum: number; positive: number;
    authorIds: Set<string>; mine: boolean;
  };
  const byCity = new Map<string, Entry>();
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
    const isPrior = inPriorWindow(time, now, 28, 56);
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
      city, recent: 0, priorScore: 0, ratingSum: 0,
      positive: 0, authorIds: new Set<string>(), mine: false,
    };
    if (isRecent) {
      entry.recent += 1;
      entry.ratingSum += Math.min(5, Math.max(0, review.rating || 0));
      if (review.rating >= 4) entry.positive += 1;
      if (review.userId) entry.authorIds.add(review.userId);
    } else {
      entry.priorScore += 1;
    }
    if (review.mine) entry.mine = true;
    byCity.set(city, entry);
  }
  const rows = rankRows(
    [...byCity.values()].map((entry) => ({
      city: entry.city,
      recent: entry.recent,
      priorScore: entry.priorScore,
      recentSharePercent: share(entry.recent, knownRecent),
      priorSharePercent: share(entry.priorScore, knownPrior),
      averageRating: entry.recent === 0 ? 0
        : Math.round((entry.ratingSum / entry.recent) * 10) / 10,
      positive: entry.positive,
      authors: entry.authorIds.size,
      mine: entry.mine,
    })),
    (row) => row.recent,
    (row) => row.city,
  );
  return {
    rows,
    recent, prior, knownRecent, knownPrior,
    kinds: byCity.size,
    unknown,
    direction: directionOf(recent, prior),
    quiet: knownRecent === 0,
  };
}

// --- 4. Group board author rank trend -----------------------------------

export type BarRow = {
  userId: string;
  displayName: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  posts: number;
  priorScore: number;
  sharePercent: number;
  photoPosts: number;
  categories: number;
  latestPostId: string;
  mine: boolean;
};

export type Bar = {
  rows: BarRow[];
  posts28d: number;
  priorPosts28d: number;
  authors28d: number;
  photoPosts28d: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeBar(input: {
  posts: {
    id: string; userId: string; displayName?: string;
    createdAt: string; kind?: string; category?: string;
    photoUrl?: string | null; mine?: boolean;
  }[];
  now?: Date;
}): Bar {
  const now = input.now ?? new Date();
  type Entry = {
    userId: string; displayName: string; posts: number;
    priorScore: number; photoPosts: number;
    categorySet: Set<string>; latestPostId: string;
    latestAt: string; mine: boolean;
  };
  const byAuthor = new Map<string, Entry>();
  const seen = new Set<string>();
  let posts28d = 0;
  let priorPosts28d = 0;
  let photoPosts28d = 0;
  for (const post of input.posts) {
    if (!post.id || !post.userId || seen.has(post.id)
      || post.kind === 'announcement') continue;
    const time = timeOf(post.createdAt);
    const isRecent = inPastWindow(time, now, 28);
    const isPrior = inPriorWindow(time, now, 28, 56);
    if (!isRecent && !isPrior) continue;
    seen.add(post.id);
    const entry = byAuthor.get(post.userId) ?? {
      userId: post.userId,
      displayName: post.displayName ?? '',
      posts: 0, priorScore: 0, photoPosts: 0,
      categorySet: new Set<string>(), latestPostId: '',
      latestAt: '', mine: false,
    };
    if (post.displayName) entry.displayName = post.displayName;
    if (post.mine) entry.mine = true;
    if (isRecent) {
      posts28d += 1;
      entry.posts += 1;
      if (post.photoUrl) {
        entry.photoPosts += 1;
        photoPosts28d += 1;
      }
      if (post.category) entry.categorySet.add(norm(post.category));
      if (post.createdAt > entry.latestAt) {
        entry.latestAt = post.createdAt;
        entry.latestPostId = post.id;
      }
    } else {
      priorPosts28d += 1;
      entry.priorScore += 1;
    }
    byAuthor.set(post.userId, entry);
  }
  const rows = rankRows(
    [...byAuthor.values()].map((entry) => ({
      userId: entry.userId,
      displayName: entry.displayName,
      posts: entry.posts,
      priorScore: entry.priorScore,
      sharePercent: share(entry.posts, posts28d),
      photoPosts: entry.photoPosts,
      categories: entry.categorySet.size,
      latestPostId: entry.latestPostId,
      mine: entry.mine,
    })),
    (row) => row.posts,
    (row) => row.userId,
  );
  return {
    rows,
    posts28d,
    priorPosts28d,
    authors28d: [...byAuthor.values()]
      .filter((entry) => entry.posts > 0).length,
    photoPosts28d,
    direction: directionOf(posts28d, priorPosts28d),
    quiet: posts28d === 0,
  };
}

// --- 5. Challenge participant follow ranking ----------------------------

export type PfrRow = {
  userId: string;
  displayName: string;
  rank: number;
  score: number;
  relation: 'mutual' | 'following' | 'follower';
  recentLink: boolean;
  checkinCount: number;
  progress: number;
  completed: boolean;
  isCreator: boolean;
};

export type Pfr = {
  rows: PfrRow[];
  participants: number;
  connected: number;
  mutual: number;
  followingOnly: number;
  followerOnly: number;
  unconnected: number;
  connectedSharePercent: number;
  recentLinks28d: number;
  quiet: boolean;
};

export function summarizePfr(input: {
  participants: {
    userId: string; displayName: string; checkinCount?: number;
    progress?: number; completed?: boolean; mine?: boolean;
    isCreator?: boolean;
  }[];
  myUserId: string | null;
  links: {
    followerId: string; followedId: string;
    status: string; createdAt: string;
  }[] | null;
  now?: Date;
}): Pfr {
  const empty: Pfr = {
    rows: [], participants: 0, connected: 0, mutual: 0,
    followingOnly: 0, followerOnly: 0, unconnected: 0,
    connectedSharePercent: 0, recentLinks28d: 0, quiet: true,
  };
  if (input.links === null || !input.myUserId) return empty;
  const now = input.now ?? new Date();
  const others = input.participants
    .filter((p) => p.userId && p.userId !== input.myUserId && !p.mine);
  const otherIds = new Set(others.map((p) => p.userId));
  const outgoing = new Map<string, string>();
  const incoming = new Map<string, string>();
  for (const link of input.links) {
    if (link.status !== 'active') continue;
    if (link.followerId === input.myUserId
      && otherIds.has(link.followedId)) {
      outgoing.set(link.followedId, link.createdAt);
    }
    if (link.followedId === input.myUserId
      && otherIds.has(link.followerId)) {
      incoming.set(link.followerId, link.createdAt);
    }
  }
  let mutual = 0;
  let followingOnly = 0;
  let followerOnly = 0;
  let recentLinks28d = 0;
  const scored = others.flatMap((participant) => {
    const out = outgoing.get(participant.userId);
    const inc = incoming.get(participant.userId);
    if (out === undefined && inc === undefined) return [];
    const relation = out !== undefined && inc !== undefined
      ? 'mutual' as const
      : out !== undefined ? 'following' as const : 'follower' as const;
    if (relation === 'mutual') mutual += 1;
    else if (relation === 'following') followingOnly += 1;
    else followerOnly += 1;
    const recentLink = [out, inc].some((createdAt) =>
      createdAt !== undefined
      && inPastWindow(timeOf(createdAt), now, 28));
    if (recentLink) recentLinks28d += 1;
    return [{
      userId: participant.userId,
      displayName: participant.displayName,
      score: relation === 'mutual' ? 3
        : relation === 'following' ? 2 : 1,
      relation,
      recentLink,
      checkinCount: Math.max(0, participant.checkinCount || 0),
      progress: Math.max(0, participant.progress || 0),
      completed: participant.completed === true,
      isCreator: participant.isCreator === true,
    }];
  }).sort((a, b) => b.score - a.score
    || Number(b.recentLink) - Number(a.recentLink)
    || b.checkinCount - a.checkinCount
    || b.progress - a.progress
    || a.userId.localeCompare(b.userId));
  const ranks = tiedRanks(scored, (row) => row.score);
  const connected = scored.length;
  return {
    rows: scored.slice(0, 5).map((row) => ({
      ...row, rank: ranks.get(row) ?? 0,
    })),
    participants: others.length,
    connected,
    mutual,
    followingOnly,
    followerOnly,
    unconnected: others.length - connected,
    connectedSharePercent: share(connected, others.length),
    recentLinks28d,
    quiet: connected === 0,
  };
}

// --- 6. My challenge weekly trend ---------------------------------------

export type MyChallengeWeekLabel =
  'thisWeek' | 'weeksAgo1' | 'weeksAgo2' | 'weeksAgo3';

const WEEK_LABELS: MyChallengeWeekLabel[] = [
  'thisWeek', 'weeksAgo1', 'weeksAgo2', 'weeksAgo3',
];

export type Mcw = {
  weeks: {
    label: MyChallengeWeekLabel; checkins: number;
    photoCheckins: number; challenges: number;
  }[];
  rows: {
    id: string; title: string; topic: string;
    checkins28d: number; progress: number; completed: boolean;
  }[];
  checkins28d: number;
  priorCheckins28d: number;
  photoCheckins28d: number;
  activeDays28d: number;
  challenges28d: number;
  today: number;
  bestWeek: MyChallengeWeekLabel | '';
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeMcw(input: {
  challenges: {
    id: string; title: string; topic: string;
    totalDays: number; seed?: boolean;
  }[] | null;
  checkins: {
    id: string; challengeId: string; createdAt: string;
    checkinDate?: string; photoUrl?: string | null;
    reviewStatus?: string;
  }[] | null;
  now?: Date;
}): Mcw {
  const empty: Mcw = {
    weeks: WEEK_LABELS.map((label) => ({
      label, checkins: 0, photoCheckins: 0, challenges: 0,
    })),
    rows: [], checkins28d: 0, priorCheckins28d: 0,
    photoCheckins28d: 0, activeDays28d: 0, challenges28d: 0,
    today: 0, bestWeek: '', direction: 'flat', quiet: true,
  };
  if (input.challenges === null || input.checkins === null) return empty;
  const now = input.now ?? new Date();
  const challengeById = new Map(input.challenges
    .filter((challenge) => challenge.id && !challenge.seed)
    .map((challenge) => [challenge.id, challenge]));
  const buckets = WEEK_LABELS.map(() => ({
    checkins: 0, photoCheckins: 0, challengeIds: new Set<string>(),
  }));
  const seen = new Set<string>();
  const days = new Set<string>();
  const recentByChallenge = new Map<string, number>();
  const totalByChallenge = new Map<string, number>();
  let checkins28d = 0;
  let priorCheckins28d = 0;
  let photoCheckins28d = 0;
  let today = 0;
  const todayKey = now.toDateString();
  for (const checkin of input.checkins) {
    if (!checkin.id || seen.has(checkin.id)
      || checkin.reviewStatus === 'rejected'
      || !challengeById.has(checkin.challengeId)) continue;
    seen.add(checkin.id);
    totalByChallenge.set(checkin.challengeId,
      (totalByChallenge.get(checkin.challengeId) ?? 0) + 1);
    const time = timeOf(checkin.createdAt || checkin.checkinDate || '');
    if (!inPastWindow(time, now, 56)) continue;
    if (!inPastWindow(time, now, 28)) {
      priorCheckins28d += 1;
      continue;
    }
    checkins28d += 1;
    const ageDays = (now.getTime() - time) / DAY_MS;
    const bucket = buckets[Math.min(3, Math.floor(ageDays / 7))];
    bucket.checkins += 1;
    bucket.challengeIds.add(checkin.challengeId);
    if (checkin.photoUrl) {
      bucket.photoCheckins += 1;
      photoCheckins28d += 1;
    }
    days.add(new Date(time).toDateString());
    if (new Date(time).toDateString() === todayKey) today += 1;
    recentByChallenge.set(checkin.challengeId,
      (recentByChallenge.get(checkin.challengeId) ?? 0) + 1);
  }
  const weeks = buckets.map((bucket, index) => ({
    label: WEEK_LABELS[index],
    checkins: bucket.checkins,
    photoCheckins: bucket.photoCheckins,
    challenges: bucket.challengeIds.size,
  }));
  const best = [...weeks].sort((a, b) => b.checkins - a.checkins
    || b.photoCheckins - a.photoCheckins)[0];
  const rows = [...recentByChallenge.entries()]
    .map(([id, recent]) => {
      const challenge = challengeById.get(id);
      const totalDays = Math.max(1, challenge?.totalDays || 1);
      const progress = Math.min(100, Math.round(
        ((totalByChallenge.get(id) ?? 0) / totalDays) * 100));
      return {
        id,
        title: challenge?.title ?? '',
        topic: challenge?.topic ?? '',
        checkins28d: recent,
        progress,
        completed: progress >= 100,
      };
    })
    .sort((a, b) => b.checkins28d - a.checkins28d
      || b.progress - a.progress || a.id.localeCompare(b.id))
    .slice(0, 5);
  return {
    weeks,
    rows,
    checkins28d,
    priorCheckins28d,
    photoCheckins28d,
    activeDays28d: days.size,
    challenges28d: recentByChallenge.size,
    today,
    bestWeek: best && best.checkins > 0 ? best.label : '',
    direction: directionOf(checkins28d, priorCheckins28d),
    quiet: checkins28d === 0 && priorCheckins28d === 0,
  };
}

// --- Admin aggregates (counts only) ------------------------------------

export type Batch86AdminMetrics = {
  fwNew7d: number | null;
  fwPrior7d: number | null;
  fwMembers7d: number | null;
  mtrMeetups28d: number | null;
  mtrPairs28d: number | null;
  mtrGoing28d: number | null;
  rrrRecent28d: number | null;
  rrrPrior28d: number | null;
  rrrKinds: number | null;
  barPosts28d: number | null;
  barPrior28d: number | null;
  barAuthors28d: number | null;
  pfrPairsActive: number | null;
  pfrMembersActive: number | null;
  pfrChallengesActive: number | null;
  mcwCheckins28d: number | null;
  mcwPrior28d: number | null;
  mcwMembers28d: number | null;
};

export const BATCH86_ADMIN_UNAVAILABLE: Batch86AdminMetrics = {
  fwNew7d: null,
  fwPrior7d: null,
  fwMembers7d: null,
  mtrMeetups28d: null,
  mtrPairs28d: null,
  mtrGoing28d: null,
  rrrRecent28d: null,
  rrrPrior28d: null,
  rrrKinds: null,
  barPosts28d: null,
  barPrior28d: null,
  barAuthors28d: null,
  pfrPairsActive: null,
  pfrMembersActive: null,
  pfrChallengesActive: null,
  mcwCheckins28d: null,
  mcwPrior28d: null,
  mcwMembers28d: null,
};

export function summarizeBatch86AdminMetrics(input: {
  follows: {
    followerId: string; followedId: string;
    status: string; createdAt: string;
  }[] | null;
  groups: {
    id: string; topic: string; status: string; seed: boolean;
  }[] | null;
  groupTopicKnown: boolean;
  events: {
    id: string; communityId: string; startsAt: string;
    location: string | null; seed: boolean;
  }[] | null;
  rsvps: {
    eventId: string; status: string;
  }[] | null;
  reviews: {
    id: string; userId: string; createdAt: string;
    city: string; visibility: string | null;
  }[] | null;
  reviewCityKnown: boolean;
  boardPosts: {
    id: string; communityId: string; userId: string;
    createdAt: string; kind: string;
  }[] | null;
  boardKindKnown: boolean;
  participants: {
    challengeId: string; userId: string;
  }[] | null;
  challenges: { id: string; seed: boolean }[] | null;
  checkins: {
    id: string; userId: string; challengeId: string;
    createdAt: string; reviewStatus: string;
  }[] | null;
  now?: Date;
}): Batch86AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch86AdminMetrics = { ...BATCH86_ADMIN_UNAVAILABLE };
  const seedGroups = new Set((input.groups ?? [])
    .filter((group) => group.seed).map((group) => group.id));
  const seedChallenges = new Set((input.challenges ?? [])
    .filter((challenge) => challenge.seed)
    .map((challenge) => challenge.id));

  // 1. New active followers, last 7 days against prior 7.
  if (input.follows !== null) {
    const seen = new Set<string>();
    const members = new Set<string>();
    let recent = 0;
    let prior = 0;
    for (const follow of input.follows) {
      const key = `${follow.followerId}:${follow.followedId}`;
      if (!follow.followerId || !follow.followedId
        || seen.has(key) || follow.status !== 'active') continue;
      seen.add(key);
      const time = timeOf(follow.createdAt);
      if (inPastWindow(time, now, 7)) {
        recent += 1;
        members.add(follow.followedId);
      } else if (inPriorWindow(time, now, 7, 14)) {
        prior += 1;
      }
    }
    metrics.fwNew7d = recent;
    metrics.fwPrior7d = prior;
    metrics.fwMembers7d = members.size;
  }

  // 2. Topic x region meetup supply of the next 28 days.
  //    Going counts come from RSVP rows when readable.
  if (input.groups !== null && input.events !== null
    && input.groupTopicKnown) {
    const topicByGroup = new Map(input.groups
      .filter((group) => !group.seed && group.status !== 'archived')
      .map((group) => [group.id, group.topic]));
    const goingByEvent = new Map<string, number>();
    for (const rsvp of input.rsvps ?? []) {
      if (rsvp.status !== 'going') continue;
      goingByEvent.set(rsvp.eventId,
        (goingByEvent.get(rsvp.eventId) ?? 0) + 1);
    }
    const summary = summarizeMtr({
      meetups: input.events
        .filter((event) => topicByGroup.has(event.communityId))
        .map((event) => ({
          id: event.id,
          communityId: event.communityId,
          topic: topicByGroup.get(event.communityId) ?? '',
          title: '',
          startsAt: event.startsAt,
          location: event.location,
          goingCount: goingByEvent.get(event.id) ?? 0,
          seed: event.seed,
        })),
      now,
    });
    metrics.mtrMeetups28d = summary.meetups;
    metrics.mtrPairs28d = summary.pairs;
    // Rows are capped at five, so count going over all
    // placed meetups instead of trusting the row sum.
    if (input.rsvps !== null) {
      let going = 0;
      const seenEvents = new Set<string>();
      for (const event of input.events) {
        if (seenEvents.has(event.id) || event.seed
          || !topicByGroup.has(event.communityId)) continue;
        const time = timeOf(event.startsAt);
        if (!Number.isFinite(time) || time < now.getTime()
          || time > now.getTime() + 28 * DAY_MS) continue;
        if (!norm(topicByGroup.get(event.communityId) ?? '')
          || !regionOfLocation(event.location)) continue;
        seenEvents.add(event.id);
        going += goingByEvent.get(event.id) ?? 0;
      }
      metrics.mtrGoing28d = going;
    }
  }

  // 3. Reviews by declared city, last 28 days vs prior 28.
  if (input.reviews !== null && input.reviewCityKnown) {
    const cities: Record<string, string> = {};
    for (const review of input.reviews) {
      if (review.userId && review.visibility !== 'private') {
        cities[review.userId] = review.city;
      }
    }
    const summary = summarizeRrr({
      reviews: input.reviews.map((review) => ({
        id: review.id, userId: review.userId, rating: 0,
        createdAt: review.createdAt,
      })),
      cities,
      now,
    });
    metrics.rrrRecent28d = summary.knownRecent;
    metrics.rrrPrior28d = summary.knownPrior;
    metrics.rrrKinds = summary.kinds;
  }

  // 4. Board posts of the last 28 days against prior 28.
  //    Seed groups excluded when the flag is readable.
  if (input.boardPosts !== null && input.boardKindKnown) {
    const summary = summarizeBar({
      posts: input.boardPosts
        .filter((post) => !seedGroups.has(post.communityId))
        .map((post) => ({
          id: post.id, userId: post.userId,
          createdAt: post.createdAt, kind: post.kind,
        })),
      now,
    });
    metrics.barPosts28d = summary.posts28d;
    metrics.barPrior28d = summary.priorPosts28d;
    metrics.barAuthors28d = summary.authors28d;
  }

  // 5. Active follow pairs sharing a challenge. Seed
  //    challenges excluded when the flag is readable.
  if (input.follows !== null && input.participants !== null) {
    const challengesByUser = new Map<string, Set<string>>();
    for (const participant of input.participants) {
      if (!participant.userId || !participant.challengeId
        || seedChallenges.has(participant.challengeId)) continue;
      const set = challengesByUser.get(participant.userId)
        ?? new Set<string>();
      set.add(participant.challengeId);
      challengesByUser.set(participant.userId, set);
    }
    const seen = new Set<string>();
    const members = new Set<string>();
    const challenges = new Set<string>();
    let pairs = 0;
    for (const follow of input.follows) {
      const key = `${follow.followerId}:${follow.followedId}`;
      if (follow.status !== 'active' || seen.has(key)
        || follow.followerId === follow.followedId) continue;
      seen.add(key);
      const mine = challengesByUser.get(follow.followerId);
      const theirs = challengesByUser.get(follow.followedId);
      if (!mine || !theirs) continue;
      const shared = [...mine].filter((id) => theirs.has(id));
      if (shared.length === 0) continue;
      pairs += 1;
      members.add(follow.followerId);
      members.add(follow.followedId);
      for (const id of shared) challenges.add(id);
    }
    metrics.pfrPairsActive = pairs;
    metrics.pfrMembersActive = members.size;
    metrics.pfrChallengesActive = challenges.size;
  }

  // 6. Check-ins of the last 28 days against prior 28.
  //    Rejected and seed-challenge check-ins excluded.
  if (input.checkins !== null) {
    const seen = new Set<string>();
    const members = new Set<string>();
    let recent = 0;
    let prior = 0;
    for (const checkin of input.checkins) {
      if (!checkin.id || seen.has(checkin.id)
        || checkin.reviewStatus === 'rejected'
        || seedChallenges.has(checkin.challengeId)) continue;
      const time = timeOf(checkin.createdAt);
      if (!inPastWindow(time, now, 56)) continue;
      seen.add(checkin.id);
      if (inPastWindow(time, now, 28)) {
        recent += 1;
        if (checkin.userId) members.add(checkin.userId);
      } else {
        prior += 1;
      }
    }
    metrics.mcwCheckins28d = recent;
    metrics.mcwPrior28d = prior;
    metrics.mcwMembers28d = members.size;
  }

  return metrics;
}
