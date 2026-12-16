import { extractHashtags } from '../feed/composeTools';
import { regionOfLocation } from '../explore/exploreBrowse';

/**
 * Batch unit 92, six units in one PR, no migration:
 * 1. Home my posts this week: my real posts of the last
 *    7 days against the prior 7, with reactions, photo
 *    posts and topics. Sample and scheduled posts never
 *    count; reactions are the cumulative likes and
 *    comments those posts have so far.
 * 2. Explore meetup topic x region follow summary: meetups
 *    of the next 28 days by host topic and place region,
 *    with how many of each pair I already RSVPed to or
 *    host. There is no meetup-follow table, so my RSVP is
 *    the connection and the panel says so. Meetups without
 *    a readable place stay unplaced, never guessed.
 * 3. Meetup review region follow summary: declared cities
 *    of review authors with how many of each city I am
 *    connected to and the average rating. Only my own
 *    follow links are read; private or undeclared cities
 *    stay unknown.
 * 4. Group board hashtag rank trend: hashtags on board
 *    posts of the last 14 days ranked against the prior
 *    14. Announcements and internal #MOA markers never
 *    count.
 * 5. Challenge participant region rank follow: declared
 *    cities ranked by check-ins of the last 14 days
 *    against the prior 14, with participants and how many
 *    of each city I am connected to. Rejected check-ins
 *    never count; private cities stay unknown.
 * 6. My comment hashtag summary: hashtags in my comments
 *    of the last 90 days. Comment bodies are scanned for
 *    hashtags only, never quoted.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles, topics,
 * tags, city names and bodies are never reported.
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

function publicTags(body: string): string[] {
  const seen = new Map<string, string>();
  for (const tag of extractHashtags(body ?? '')) {
    const key = norm(tag);
    if (key && !key.startsWith('moa') && !seen.has(key)) {
      seen.set(key, tag);
    }
  }
  return [...seen.values()];
}

// --- Shared follow links -------------------------------------------------

export type FollowLink = {
  followerId: string; followedId: string;
  status: string; createdAt?: string;
};

export type FollowTier = 'mutual' | 'following' | 'follower' | 'none';

/** My connection tier per other member, from my links only.
 *  Pending links never count as a connection. */
export function followTiers(
  myUserId: string | null,
  links: FollowLink[] | null,
): Map<string, FollowTier> | null {
  if (!myUserId || links === null) return null;
  const outgoing = new Set<string>();
  const incoming = new Set<string>();
  for (const link of links) {
    if (link.status && link.status !== 'active'
      && link.status !== 'accepted') continue;
    if (link.followerId === myUserId && link.followedId
      && link.followedId !== myUserId) {
      outgoing.add(link.followedId);
    }
    if (link.followedId === myUserId && link.followerId
      && link.followerId !== myUserId) {
      incoming.add(link.followerId);
    }
  }
  const tiers = new Map<string, FollowTier>();
  for (const id of new Set([...outgoing, ...incoming])) {
    tiers.set(id, outgoing.has(id) && incoming.has(id) ? 'mutual'
      : outgoing.has(id) ? 'following' : 'follower');
  }
  return tiers;
}

// --- 1. Home my posts this week ------------------------------------------

export type HpwRow = {
  topic: string;
  posts: number;
  reactions: number;
  sharePercent: number;
  latestPostId: string;
};

export type Hpw = {
  rows: HpwRow[];
  posts7d: number;
  prior7d: number;
  reactions7d: number;
  photoPosts7d: number;
  today: number;
  activeDays7d: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeHpw(input: {
  posts: {
    id: string; mine: boolean; body: string; createdAt: string;
    topics: string[]; likeCount: number; commentCount: number;
    imageUrls: string[]; sample?: boolean;
    scheduledAt?: string | null;
  }[];
  now?: Date;
}): Hpw {
  const now = input.now ?? new Date();
  type Entry = {
    topic: string; posts: number; reactions: number;
    latestPostId: string; latestAt: number;
  };
  const byTopic = new Map<string, Entry>();
  const seen = new Set<string>();
  const activeDays = new Set<string>();
  let posts7d = 0;
  let prior7d = 0;
  let reactions7d = 0;
  let photoPosts7d = 0;
  let today = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || !post.mine
      || post.sample || post.scheduledAt) continue;
    const created = timeOf(post.createdAt);
    const recent = inPastWindow(created, now, 7);
    const prior = inPriorWindow(created, now, 7, 14);
    if (!recent && !prior) continue;
    seen.add(post.id);
    if (prior) {
      prior7d += 1;
      continue;
    }
    posts7d += 1;
    const reactions = Math.max(0, post.likeCount ?? 0)
      + Math.max(0, post.commentCount ?? 0);
    reactions7d += reactions;
    if ((post.imageUrls ?? []).length > 0) photoPosts7d += 1;
    activeDays.add(new Date(created).toISOString().slice(0, 10));
    if (inPastWindow(created, now, 1)) today += 1;
    for (const topic of new Set(
      (post.topics ?? []).map(norm).filter(Boolean))) {
      const entry = byTopic.get(topic) ?? {
        topic, posts: 0, reactions: 0,
        latestPostId: '', latestAt: 0,
      };
      entry.posts += 1;
      entry.reactions += reactions;
      if (created >= entry.latestAt) {
        entry.latestAt = created;
        entry.latestPostId = post.id;
      }
      byTopic.set(topic, entry);
    }
  }
  const rows = [...byTopic.values()]
    .sort((a, b) => b.posts - a.posts
      || b.reactions - a.reactions
      || a.topic.localeCompare(b.topic))
    .slice(0, 5)
    .map((entry): HpwRow => ({
      topic: entry.topic,
      posts: entry.posts,
      reactions: entry.reactions,
      sharePercent: share(entry.posts, posts7d),
      latestPostId: entry.latestPostId,
    }));
  return {
    rows,
    posts7d,
    prior7d,
    reactions7d,
    photoPosts7d,
    today,
    activeDays7d: activeDays.size,
    direction: directionOf(posts7d, prior7d),
    quiet: posts7d === 0 && prior7d === 0,
  };
}

// --- 2. Explore meetup topic x region follow summary ---------------------

export type MtrfsRow = {
  topic: string;
  region: string;
  meetups: number;
  going: number;
  free: number;
  myMeetups: number;
  connectedSharePercent: number;
  sharePercent: number;
  representativeMeetupId: string;
  representativeTitle: string;
};

export type Mtrfs = {
  rows: MtrfsRow[];
  meetups28d: number;
  myMeetups: number;
  pairs: number;
  going28d: number;
  unplaced: number;
  connectedSharePercent: number;
  quiet: boolean;
};

export function summarizeMtrfs(input: {
  meetups: {
    id: string; title: string; topic: string; startsAt: string;
    location: string | null; goingCount: number;
    priceKrw: number; rsvpedByMe: boolean; mine: boolean;
    sample: boolean; seed?: boolean;
  }[];
  now?: Date;
}): Mtrfs {
  const now = input.now ?? new Date();
  type Entry = {
    topic: string; region: string; meetups: number;
    going: number; free: number; myMeetups: number;
    byMeetup: Map<string, { title: string; startsAt: number }>;
  };
  const byPair = new Map<string, Entry>();
  const seen = new Set<string>();
  let meetups28d = 0;
  let myMeetups = 0;
  let going28d = 0;
  let unplaced = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()
      || time >= now.getTime() + 28 * DAY_MS) continue;
    seen.add(meetup.id);
    const region = regionOfLocation(meetup.location);
    if (!region) {
      unplaced += 1;
      continue;
    }
    meetups28d += 1;
    const going = Math.max(0, meetup.goingCount || 0);
    going28d += going;
    const mine = meetup.rsvpedByMe || meetup.mine;
    if (mine) myMeetups += 1;
    const topic = norm(meetup.topic) || 'general';
    const key = `${topic}|${norm(region)}`;
    const entry = byPair.get(key) ?? {
      topic, region, meetups: 0, going: 0, free: 0,
      myMeetups: 0, byMeetup: new Map(),
    };
    entry.meetups += 1;
    entry.going += going;
    if ((meetup.priceKrw ?? 0) === 0) entry.free += 1;
    if (mine) entry.myMeetups += 1;
    entry.byMeetup.set(meetup.id,
      { title: meetup.title ?? '', startsAt: time });
    byPair.set(key, entry);
  }
  const rows = [...byPair.values()]
    .sort((a, b) => b.meetups - a.meetups
      || b.going - a.going
      || `${a.topic}|${norm(a.region)}`
        .localeCompare(`${b.topic}|${norm(b.region)}`))
    .slice(0, 5)
    .map((entry): MtrfsRow => {
      const top = [...entry.byMeetup.entries()]
        .sort((a, b) => a[1].startsAt - b[1].startsAt
          || a[0].localeCompare(b[0]))[0];
      return {
        topic: entry.topic,
        region: entry.region,
        meetups: entry.meetups,
        going: entry.going,
        free: entry.free,
        myMeetups: entry.myMeetups,
        connectedSharePercent: share(entry.myMeetups, entry.meetups),
        sharePercent: share(entry.meetups, meetups28d),
        representativeMeetupId: top?.[0] ?? '',
        representativeTitle: top?.[1].title ?? '',
      };
    });
  return {
    rows,
    meetups28d,
    myMeetups,
    pairs: byPair.size,
    going28d,
    unplaced,
    connectedSharePercent: share(myMeetups, meetups28d),
    quiet: rows.length === 0,
  };
}

// --- 3. Meetup review region follow summary ------------------------------

export type RrfsRow = {
  city: string;
  reviews: number;
  authors: number;
  connected: number;
  mutual: number;
  averageRating: number;
  connectedSharePercent: number;
  sharePercent: number;
  mine: boolean;
};

export type Rrfs = {
  rows: RrfsRow[];
  reviews: number;
  authors: number;
  connected: number;
  mutual: number;
  kinds: number;
  unknown: number;
  connectedSharePercent: number;
  quiet: boolean;
};

export function summarizeRrfs(input: {
  reviews: {
    id: string; userId: string; rating: number;
    createdAt: string; mine?: boolean;
  }[];
  /** Declared city per member; private profiles are absent
   *  or empty here and stay unknown. */
  cities: Record<string, string>;
  myUserId: string | null;
  myCity: string;
  links: FollowLink[] | null;
}): Rrfs {
  const tiers = followTiers(input.myUserId, input.links);
  const myCity = norm(input.myCity);
  type Entry = {
    city: string; reviews: number; authorIds: Set<string>;
    connectedIds: Set<string>; mutualIds: Set<string>;
    ratingSum: number; mine: boolean;
  };
  const byCity = new Map<string, Entry>();
  const seen = new Set<string>();
  const authorIds = new Set<string>();
  const connectedIds = new Set<string>();
  const mutualIds = new Set<string>();
  let reviews = 0;
  let unknown = 0;
  for (const review of input.reviews) {
    if (!review.id || seen.has(review.id) || !review.userId
      || review.userId === input.myUserId) continue;
    seen.add(review.id);
    reviews += 1;
    authorIds.add(review.userId);
    const tier = tiers?.get(review.userId) ?? 'none';
    if (tier !== 'none') connectedIds.add(review.userId);
    if (tier === 'mutual') mutualIds.add(review.userId);
    const city = (input.cities[review.userId] ?? '').trim();
    if (!city) {
      unknown += 1;
      continue;
    }
    const key = norm(city);
    const entry = byCity.get(key) ?? {
      city, reviews: 0, authorIds: new Set<string>(),
      connectedIds: new Set<string>(), mutualIds: new Set<string>(),
      ratingSum: 0, mine: myCity !== '' && key === myCity,
    };
    entry.reviews += 1;
    entry.authorIds.add(review.userId);
    entry.ratingSum += Math.max(0, Math.min(5, review.rating || 0));
    if (tier !== 'none') entry.connectedIds.add(review.userId);
    if (tier === 'mutual') entry.mutualIds.add(review.userId);
    byCity.set(key, entry);
  }
  const rows = [...byCity.values()]
    .sort((a, b) => b.reviews - a.reviews
      || b.connectedIds.size - a.connectedIds.size
      || a.city.localeCompare(b.city))
    .slice(0, 5)
    .map((entry): RrfsRow => ({
      city: entry.city,
      reviews: entry.reviews,
      authors: entry.authorIds.size,
      connected: entry.connectedIds.size,
      mutual: entry.mutualIds.size,
      averageRating: entry.reviews === 0 ? 0
        : Math.round((entry.ratingSum / entry.reviews) * 10) / 10,
      connectedSharePercent: share(
        entry.connectedIds.size, entry.authorIds.size),
      sharePercent: share(entry.reviews, reviews),
      mine: entry.mine,
    }));
  return {
    rows,
    reviews,
    authors: authorIds.size,
    connected: connectedIds.size,
    mutual: mutualIds.size,
    kinds: byCity.size,
    unknown,
    connectedSharePercent: share(connectedIds.size, authorIds.size),
    quiet: tiers === null || reviews === 0,
  };
}

// --- 4. Group board hashtag rank trend -----------------------------------

export type BhrtRow = {
  tag: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  posts: number;
  priorScore: number;
  authors: number;
  photoPosts: number;
  latestPostId: string;
};

export type Bhrt = {
  rows: BhrtRow[];
  tagged14d: number;
  prior14d: number;
  tags: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeBhrt(input: {
  posts: {
    id: string; userId: string; body: string; createdAt: string;
    kind: string; photoUrl?: string | null; mine?: boolean;
  }[];
  now?: Date;
}): Bhrt {
  const now = input.now ?? new Date();
  type Entry = {
    tag: string; posts: number; priorScore: number;
    authorIds: Set<string>; photoPosts: number;
    latestPostId: string; latestAt: number;
  };
  const byTag = new Map<string, Entry>();
  const seen = new Set<string>();
  let tagged14d = 0;
  let prior14d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id)
      || post.kind === 'announcement') continue;
    const created = timeOf(post.createdAt);
    const recent = inPastWindow(created, now, 14);
    const prior = inPriorWindow(created, now, 14, 28);
    if (!recent && !prior) continue;
    const tags = publicTags(post.body);
    if (tags.length === 0) continue;
    seen.add(post.id);
    if (recent) tagged14d += 1;
    else prior14d += 1;
    for (const tag of tags) {
      const key = norm(tag);
      const entry = byTag.get(key) ?? {
        tag, posts: 0, priorScore: 0,
        authorIds: new Set<string>(), photoPosts: 0,
        latestPostId: '', latestAt: 0,
      };
      if (recent) {
        entry.posts += 1;
        if (post.userId) entry.authorIds.add(post.userId);
        if (post.photoUrl) entry.photoPosts += 1;
        if (created >= entry.latestAt) {
          entry.latestAt = created;
          entry.latestPostId = post.id;
        }
      } else {
        entry.priorScore += 1;
      }
      byTag.set(key, entry);
    }
  }
  const all = [...byTag.values()].map((entry) => ({
    tag: entry.tag,
    posts: entry.posts,
    priorScore: entry.priorScore,
    authors: entry.authorIds.size,
    photoPosts: entry.photoPosts,
    latestPostId: entry.latestPostId,
  }));
  const rows = rankRows(all, (row) => row.posts,
    (row) => norm(row.tag));
  return {
    rows,
    tagged14d,
    prior14d,
    tags: all.filter((row) => row.posts > 0).length,
    direction: directionOf(tagged14d, prior14d),
    quiet: tagged14d === 0 && prior14d === 0,
  };
}

// --- 5. Challenge participant region rank follow -------------------------

export type PrrfRow = {
  city: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  checkins: number;
  priorScore: number;
  participants: number;
  connected: number;
  connectedSharePercent: number;
  mine: boolean;
};

export type Prrf = {
  rows: PrrfRow[];
  checkins14d: number;
  prior14d: number;
  participants: number;
  connected: number;
  kinds: number;
  unknown: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizePrrf(input: {
  participants: { userId: string; mine?: boolean }[];
  checkins: {
    id: string; userId: string; createdAt: string;
    reviewStatus?: string | null;
  }[];
  cities: Record<string, string>;
  myUserId: string | null;
  myCity: string;
  links: FollowLink[] | null;
  now?: Date;
}): Prrf {
  const now = input.now ?? new Date();
  const tiers = followTiers(input.myUserId, input.links);
  const myCity = norm(input.myCity);
  const participantIds = new Set<string>();
  for (const participant of input.participants) {
    if (participant.userId
      && participant.userId !== input.myUserId) {
      participantIds.add(participant.userId);
    }
  }
  type Entry = {
    city: string; checkins: number; priorScore: number;
    participantIds: Set<string>; connectedIds: Set<string>;
    mine: boolean;
  };
  const byCity = new Map<string, Entry>();
  const seen = new Set<string>();
  let checkins14d = 0;
  let prior14d = 0;
  let unknown = 0;
  for (const checkin of input.checkins) {
    if (!checkin.id || seen.has(checkin.id) || !checkin.userId
      || checkin.reviewStatus === 'rejected') continue;
    const time = timeOf(checkin.createdAt);
    const recent = inPastWindow(time, now, 14);
    const prior = inPriorWindow(time, now, 14, 28);
    if (!recent && !prior) continue;
    seen.add(checkin.id);
    if (recent) checkins14d += 1;
    else prior14d += 1;
    const city = (input.cities[checkin.userId] ?? '').trim();
    if (!city) {
      if (recent) unknown += 1;
      continue;
    }
    const key = norm(city);
    const entry = byCity.get(key) ?? {
      city, checkins: 0, priorScore: 0,
      participantIds: new Set<string>(),
      connectedIds: new Set<string>(),
      mine: myCity !== '' && key === myCity,
    };
    if (recent) entry.checkins += 1;
    else entry.priorScore += 1;
    byCity.set(key, entry);
  }
  // Participants and my connections per city come from the
  // participant list, not only from who checked in.
  const connectedIds = new Set<string>();
  for (const userId of participantIds) {
    const tier = tiers?.get(userId) ?? 'none';
    if (tier !== 'none') connectedIds.add(userId);
    const city = (input.cities[userId] ?? '').trim();
    if (!city) continue;
    const key = norm(city);
    const entry = byCity.get(key) ?? {
      city, checkins: 0, priorScore: 0,
      participantIds: new Set<string>(),
      connectedIds: new Set<string>(),
      mine: myCity !== '' && key === myCity,
    };
    entry.participantIds.add(userId);
    if (tier !== 'none') entry.connectedIds.add(userId);
    byCity.set(key, entry);
  }
  const all = [...byCity.values()]
    .filter((entry) => entry.checkins > 0 || entry.priorScore > 0)
    .map((entry) => ({
      city: entry.city,
      checkins: entry.checkins,
      priorScore: entry.priorScore,
      participants: entry.participantIds.size,
      connected: entry.connectedIds.size,
      connectedSharePercent: share(
        entry.connectedIds.size, entry.participantIds.size),
      mine: entry.mine,
    }));
  const rows = rankRows(all, (row) => row.checkins,
    (row) => norm(row.city));
  return {
    rows,
    checkins14d,
    prior14d,
    participants: participantIds.size,
    connected: connectedIds.size,
    kinds: all.filter((row) => row.checkins > 0).length,
    unknown,
    direction: directionOf(checkins14d, prior14d),
    quiet: tiers === null || (checkins14d === 0 && prior14d === 0),
  };
}

// --- 6. My comment hashtag summary ---------------------------------------

export type MchsRow = {
  tag: string;
  comments: number;
  replies: number;
  posts: number;
  recent30d: number;
  sharePercent: number;
};

export type Mchs = {
  rows: MchsRow[];
  tagged90d: number;
  comments90d: number;
  kinds: number;
  untagged90d: number;
  quiet: boolean;
};

export function summarizeMchs(input: {
  comments: {
    id: string; postId: string; parentId: string | null;
    body: string; createdAt: string;
  }[];
  now?: Date;
}): Mchs {
  const now = input.now ?? new Date();
  type Entry = {
    tag: string; comments: number; replies: number;
    postIds: Set<string>; recent30d: number;
  };
  const byTag = new Map<string, Entry>();
  const seen = new Set<string>();
  let tagged90d = 0;
  let comments90d = 0;
  let untagged90d = 0;
  for (const comment of input.comments) {
    if (!comment.id || seen.has(comment.id)) continue;
    const created = timeOf(comment.createdAt);
    if (!inPastWindow(created, now, 90)) continue;
    seen.add(comment.id);
    comments90d += 1;
    const tags = publicTags(comment.body);
    if (tags.length === 0) {
      untagged90d += 1;
      continue;
    }
    tagged90d += 1;
    for (const tag of tags) {
      const key = norm(tag);
      const entry = byTag.get(key) ?? {
        tag, comments: 0, replies: 0,
        postIds: new Set<string>(), recent30d: 0,
      };
      entry.comments += 1;
      if (comment.parentId) entry.replies += 1;
      if (comment.postId) entry.postIds.add(comment.postId);
      if (inPastWindow(created, now, 30)) entry.recent30d += 1;
      byTag.set(key, entry);
    }
  }
  const rows = [...byTag.values()]
    .sort((a, b) => b.comments - a.comments
      || b.postIds.size - a.postIds.size
      || norm(a.tag).localeCompare(norm(b.tag)))
    .slice(0, 5)
    .map((entry): MchsRow => ({
      tag: entry.tag,
      comments: entry.comments,
      replies: entry.replies,
      posts: entry.postIds.size,
      recent30d: entry.recent30d,
      sharePercent: share(entry.comments, tagged90d),
    }));
  return {
    rows,
    tagged90d,
    comments90d,
    kinds: byTag.size,
    untagged90d,
    quiet: rows.length === 0,
  };
}

// --- Admin aggregates ----------------------------------------------------

export type Batch92AdminMetrics = {
  hpwPosts7d: number | null;
  hpwPrior7d: number | null;
  hpwAuthors7d: number | null;
  mtrfsMeetups28d: number | null;
  mtrfsPairs28d: number | null;
  mtrfsGoing28d: number | null;
  rrfsReviews90d: number | null;
  rrfsKinds90d: number | null;
  rrfsPairs90d: number | null;
  bhrtPosts14d: number | null;
  bhrtPrior14d: number | null;
  bhrtTags14d: number | null;
  prrfCheckins14d: number | null;
  prrfPrior14d: number | null;
  prrfKinds14d: number | null;
  mchsComments90d: number | null;
  mchsTags90d: number | null;
  mchsAuthors90d: number | null;
};

export const BATCH92_ADMIN_UNAVAILABLE: Batch92AdminMetrics = {
  hpwPosts7d: null, hpwPrior7d: null, hpwAuthors7d: null,
  mtrfsMeetups28d: null, mtrfsPairs28d: null, mtrfsGoing28d: null,
  rrfsReviews90d: null, rrfsKinds90d: null, rrfsPairs90d: null,
  bhrtPosts14d: null, bhrtPrior14d: null, bhrtTags14d: null,
  prrfCheckins14d: null, prrfPrior14d: null, prrfKinds14d: null,
  mchsComments90d: null, mchsTags90d: null, mchsAuthors90d: null,
};

/** Active follow pairs whose both ends sit in one shared
 *  bucket (same meetup review list). */
function sharedPairs(
  buckets: Map<string, Set<string>>,
  follows: { followerId: string; followedId: string;
    status: string }[],
): number {
  const pairs = new Set<string>();
  for (const link of follows) {
    if (link.status && link.status !== 'active'
      && link.status !== 'accepted') continue;
    if (!link.followerId || !link.followedId
      || link.followerId === link.followedId) continue;
    for (const members of buckets.values()) {
      if (members.has(link.followerId)
        && members.has(link.followedId)) {
        pairs.add([link.followerId, link.followedId]
          .sort().join('|'));
        break;
      }
    }
  }
  return pairs.size;
}

export function summarizeBatch92AdminMetrics(input: {
  posts: {
    id: string; authorId: string; createdAt: string;
  }[] | null;
  meetups: {
    id: string; topic: string; startsAt: string;
    location: string | null; seed?: boolean;
  }[] | null;
  meetupTopicKnown: boolean;
  rsvps: {
    eventId: string; userId: string; status: string;
  }[] | null;
  reviews: {
    id: string; eventId: string; userId: string;
    createdAt: string;
  }[] | null;
  profiles: {
    id: string; city: string; visibility?: string | null;
  }[] | null;
  profileCityKnown: boolean;
  follows: {
    followerId: string; followedId: string; status: string;
  }[] | null;
  boardPosts: {
    id: string; body: string; createdAt: string; kind: string;
  }[] | null;
  boardKindKnown: boolean;
  checkins: {
    id: string; userId: string; createdAt: string;
    reviewStatus?: string | null;
  }[] | null;
  comments: {
    id: string; authorId: string; body: string;
    createdAt: string;
  }[] | null;
  now?: Date;
}): Batch92AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch92AdminMetrics = { ...BATCH92_ADMIN_UNAVAILABLE };

  // 1. Real posts of the last 7 days against the prior 7
  // and their authors.
  if (input.posts !== null) {
    const authors = new Set<string>();
    let posts7d = 0;
    let prior7d = 0;
    for (const post of input.posts) {
      const created = timeOf(post.createdAt);
      if (inPastWindow(created, now, 7)) {
        posts7d += 1;
        if (post.authorId) authors.add(post.authorId);
      } else if (inPriorWindow(created, now, 7, 14)) {
        prior7d += 1;
      }
    }
    metrics.hpwPosts7d = posts7d;
    metrics.hpwPrior7d = prior7d;
    metrics.hpwAuthors7d = authors.size;
  }

  // 2. Located meetups of the next 28 days, their
  // topic-region pairs and going RSVPs.
  if (input.meetups !== null && input.meetupTopicKnown) {
    const summary = summarizeMtrfs({
      meetups: input.meetups.map((meetup) => ({
        id: meetup.id, title: '', topic: meetup.topic,
        startsAt: meetup.startsAt, location: meetup.location,
        goingCount: 0, priceKrw: 0, rsvpedByMe: false,
        mine: false, sample: false, seed: meetup.seed,
      })),
      now,
    });
    metrics.mtrfsMeetups28d = summary.meetups28d;
    metrics.mtrfsPairs28d = summary.pairs;
    if (input.rsvps !== null) {
      const placed = new Set(input.meetups
        .filter((meetup) => !meetup.seed
          && regionOfLocation(meetup.location)
          && timeOf(meetup.startsAt) >= now.getTime()
          && timeOf(meetup.startsAt) < now.getTime() + 28 * DAY_MS)
        .map((meetup) => meetup.id));
      metrics.mtrfsGoing28d = input.rsvps.filter(
        (rsvp) => rsvp.status === 'going'
          && placed.has(rsvp.eventId)).length;
    }
  }

  const cityOf = new Map<string, string>();
  if (input.profiles !== null && input.profileCityKnown) {
    for (const profile of input.profiles) {
      if (profile.visibility === 'private') continue;
      cityOf.set(profile.id, profile.city ?? '');
    }
  }

  // 3. Reviews of the last 90 days, their declared city
  // kinds and follow pairs among one meetup's reviewers.
  if (input.reviews !== null) {
    const buckets = new Map<string, Set<string>>();
    const authors = new Set<string>();
    let reviews90d = 0;
    for (const review of input.reviews) {
      if (!inPastWindow(timeOf(review.createdAt), now, 90)) continue;
      reviews90d += 1;
      if (review.userId) authors.add(review.userId);
      const bucket = buckets.get(review.eventId) ?? new Set<string>();
      if (review.userId) bucket.add(review.userId);
      buckets.set(review.eventId, bucket);
    }
    metrics.rrfsReviews90d = reviews90d;
    if (input.profiles !== null && input.profileCityKnown) {
      const kinds = new Set<string>();
      for (const id of authors) {
        const city = norm(cityOf.get(id) ?? '');
        if (city) kinds.add(city);
      }
      metrics.rrfsKinds90d = kinds.size;
    }
    if (input.follows !== null) {
      metrics.rrfsPairs90d = sharedPairs(buckets, input.follows);
    }
  }

  // 4. Hashtagged board posts of the last 14 days against
  // the prior 14 and their tag kinds. Bodies are scanned
  // for hashtags only, never reported.
  if (input.boardPosts !== null && input.boardKindKnown) {
    const summary = summarizeBhrt({
      posts: input.boardPosts.map((post) => ({
        id: post.id, userId: '', body: post.body,
        createdAt: post.createdAt, kind: post.kind,
      })),
      now,
    });
    metrics.bhrtPosts14d = summary.tagged14d;
    metrics.bhrtPrior14d = summary.prior14d;
    metrics.bhrtTags14d = summary.tags;
  }

  // 5. Check-ins of the last 14 days against the prior 14
  // and their declared city kinds.
  if (input.checkins !== null) {
    let checkins14d = 0;
    let prior14d = 0;
    const authors = new Set<string>();
    for (const checkin of input.checkins) {
      if (checkin.reviewStatus === 'rejected') continue;
      const time = timeOf(checkin.createdAt);
      if (inPastWindow(time, now, 14)) {
        checkins14d += 1;
        if (checkin.userId) authors.add(checkin.userId);
      } else if (inPriorWindow(time, now, 14, 28)) {
        prior14d += 1;
      }
    }
    metrics.prrfCheckins14d = checkins14d;
    metrics.prrfPrior14d = prior14d;
    if (input.profiles !== null && input.profileCityKnown) {
      const kinds = new Set<string>();
      for (const id of authors) {
        const city = norm(cityOf.get(id) ?? '');
        if (city) kinds.add(city);
      }
      metrics.prrfKinds14d = kinds.size;
    }
  }

  // 6. Hashtagged comments of the last 90 days, their tag
  // kinds and authors. Bodies are scanned for hashtags
  // only, never reported.
  if (input.comments !== null) {
    const tags = new Set<string>();
    const authors = new Set<string>();
    let comments90d = 0;
    for (const comment of input.comments) {
      if (!inPastWindow(timeOf(comment.createdAt), now, 90)) continue;
      const found = publicTags(comment.body);
      if (found.length === 0) continue;
      comments90d += 1;
      if (comment.authorId) authors.add(comment.authorId);
      for (const tag of found) tags.add(norm(tag));
    }
    metrics.mchsComments90d = comments90d;
    metrics.mchsTags90d = tags.size;
    metrics.mchsAuthors90d = authors.size;
  }

  return metrics;
}
