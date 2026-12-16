import { extractHashtags } from '../feed/composeTools';
import { regionOfLocation } from '../explore/exploreBrowse';

/**
 * Batch unit 91, six units in one PR, no migration:
 * 1. Feed topic x hashtag summary: topic and hashtag pairs
 *    on real posts of the last 30 days. Sample and scheduled
 *    posts and internal #MOA markers never count; a post
 *    with several topics or tags counts once per pair.
 * 2. Explore group topic x region follow summary: groups
 *    placed by where their next 28 days of meetups happen,
 *    with how many of each topic-region pair I already
 *    belong to. There is no group-follow table, so my
 *    membership is the connection and the panel says so.
 *    Groups without a located upcoming meetup stay
 *    unplaced, never guessed.
 * 3. Meetup attendee region follow summary: declared cities
 *    of going attendees with how many of each city I am
 *    connected to. Only my own follow links are read;
 *    private or undeclared cities stay unknown.
 * 4. Group member region follow summary: the same for
 *    active group members; private profiles stay unknown.
 * 5. Challenge check-in photo rank trend: members ranked
 *    by photo check-ins of the last 14 days against the
 *    prior 14. Rejected check-ins never count.
 * 6. My post hashtag summary: hashtags on my posts of the
 *    last 90 days with reactions and photo posts.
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

// --- 1. Feed topic x hashtag summary -------------------------------------

export type ThsRow = {
  topic: string;
  tag: string;
  posts: number;
  authors: number;
  reactions: number;
  sharePercent: number;
  latestPostId: string;
};

export type Ths = {
  rows: ThsRow[];
  taggedPosts30d: number;
  pairs: number;
  topics: number;
  tags: number;
  untagged30d: number;
  quiet: boolean;
};

export function summarizeThs(input: {
  posts: {
    id: string; authorId: string; body: string; createdAt: string;
    topics: string[]; likeCount: number; commentCount: number;
    sample?: boolean; scheduledAt?: string | null;
  }[];
  now?: Date;
}): Ths {
  const now = input.now ?? new Date();
  type Entry = {
    topic: string; tag: string; posts: number;
    authorIds: Set<string>; reactions: number;
    latestPostId: string; latestAt: number;
  };
  const byPair = new Map<string, Entry>();
  const seen = new Set<string>();
  const topicKinds = new Set<string>();
  const tagKinds = new Set<string>();
  let taggedPosts30d = 0;
  let untagged30d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.sample
      || post.scheduledAt) continue;
    const created = timeOf(post.createdAt);
    if (!inPastWindow(created, now, 30)) continue;
    seen.add(post.id);
    const tags = publicTags(post.body);
    const topics = [...new Set(
      (post.topics ?? []).map(norm).filter(Boolean))];
    if (tags.length === 0 || topics.length === 0) {
      untagged30d += 1;
      continue;
    }
    taggedPosts30d += 1;
    const reactions = Math.max(0, post.likeCount ?? 0)
      + Math.max(0, post.commentCount ?? 0);
    for (const topic of topics) {
      topicKinds.add(topic);
      for (const tag of tags) {
        tagKinds.add(norm(tag));
        const key = `${topic}|${norm(tag)}`;
        const entry = byPair.get(key) ?? {
          topic, tag, posts: 0, authorIds: new Set<string>(),
          reactions: 0, latestPostId: '', latestAt: 0,
        };
        entry.posts += 1;
        if (post.authorId) entry.authorIds.add(post.authorId);
        entry.reactions += reactions;
        if (created >= entry.latestAt) {
          entry.latestAt = created;
          entry.latestPostId = post.id;
        }
        byPair.set(key, entry);
      }
    }
  }
  const rows = [...byPair.values()]
    .sort((a, b) => b.posts - a.posts
      || b.reactions - a.reactions
      || `${a.topic}|${norm(a.tag)}`
        .localeCompare(`${b.topic}|${norm(b.tag)}`))
    .slice(0, 5)
    .map((entry): ThsRow => ({
      topic: entry.topic,
      tag: entry.tag,
      posts: entry.posts,
      authors: entry.authorIds.size,
      reactions: entry.reactions,
      sharePercent: share(entry.posts, taggedPosts30d),
      latestPostId: entry.latestPostId,
    }));
  return {
    rows,
    taggedPosts30d,
    pairs: byPair.size,
    topics: topicKinds.size,
    tags: tagKinds.size,
    untagged30d,
    quiet: rows.length === 0,
  };
}

// --- 2. Explore group topic x region follow summary ----------------------

export type GtrfsRow = {
  topic: string;
  region: string;
  groups: number;
  meetups: number;
  going: number;
  myGroups: number;
  openJoin: number;
  connectedSharePercent: number;
  sharePercent: number;
  representativeGroupId: string;
  representativeName: string;
};

export type Gtrfs = {
  rows: GtrfsRow[];
  groups: number;
  myGroups: number;
  pairs: number;
  meetups28d: number;
  unplaced: number;
  connectedSharePercent: number;
  quiet: boolean;
};

export function summarizeGtrfs(input: {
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
}): Gtrfs {
  const now = input.now ?? new Date();
  const groupById = new Map<string, (typeof input.groups)[number]>();
  for (const group of input.groups) {
    if (!group.id || group.sample || group.seed
      || group.status === 'archived' || groupById.has(group.id)) continue;
    groupById.set(group.id, group);
  }
  type Entry = {
    topic: string; region: string; groupIds: Set<string>;
    meetups: number; going: number; myGroupIds: Set<string>;
    openJoinIds: Set<string>; byGroup: Map<string, number>;
  };
  const byPair = new Map<string, Entry>();
  const placedGroups = new Set<string>();
  const seen = new Set<string>();
  let meetups28d = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()
      || time >= now.getTime() + 28 * DAY_MS) continue;
    seen.add(meetup.id);
    const group = groupById.get(meetup.communityId);
    const region = regionOfLocation(meetup.location);
    if (!group || !region) continue;
    meetups28d += 1;
    placedGroups.add(group.id);
    const topic = norm(group.topic) || 'general';
    const key = `${topic}|${norm(region)}`;
    const entry = byPair.get(key) ?? {
      topic, region, groupIds: new Set<string>(), meetups: 0,
      going: 0, myGroupIds: new Set<string>(),
      openJoinIds: new Set<string>(), byGroup: new Map(),
    };
    entry.groupIds.add(group.id);
    entry.meetups += 1;
    entry.going += Math.max(0, meetup.goingCount || 0);
    if (group.member) entry.myGroupIds.add(group.id);
    if (group.joinPolicy === 'open') entry.openJoinIds.add(group.id);
    entry.byGroup.set(group.id,
      (entry.byGroup.get(group.id) ?? 0) + 1);
    byPair.set(key, entry);
  }
  const myPlaced = [...placedGroups]
    .filter((id) => groupById.get(id)?.member).length;
  const rows = [...byPair.values()]
    .sort((a, b) => b.groupIds.size - a.groupIds.size
      || b.meetups - a.meetups
      || `${a.topic}|${norm(a.region)}`
        .localeCompare(`${b.topic}|${norm(b.region)}`))
    .slice(0, 5)
    .map((entry): GtrfsRow => {
      const top = [...entry.byGroup.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      return {
        topic: entry.topic,
        region: entry.region,
        groups: entry.groupIds.size,
        meetups: entry.meetups,
        going: entry.going,
        myGroups: entry.myGroupIds.size,
        openJoin: entry.openJoinIds.size,
        connectedSharePercent: share(
          entry.myGroupIds.size, entry.groupIds.size),
        sharePercent: share(entry.groupIds.size, placedGroups.size),
        representativeGroupId: top?.[0] ?? '',
        representativeName: top
          ? groupById.get(top[0])?.name ?? '' : '',
      };
    });
  return {
    rows,
    groups: placedGroups.size,
    myGroups: myPlaced,
    pairs: byPair.size,
    meetups28d,
    unplaced: groupById.size - placedGroups.size,
    connectedSharePercent: share(myPlaced, placedGroups.size),
    quiet: rows.length === 0,
  };
}

// --- 3/4. Region follow summary (attendees / group members) --------------

export type RfsRow = {
  city: string;
  members: number;
  connected: number;
  mutual: number;
  following: number;
  follower: number;
  connectedSharePercent: number;
  sharePercent: number;
  mine: boolean;
};

export type Rfs = {
  rows: RfsRow[];
  members: number;
  connected: number;
  mutual: number;
  kinds: number;
  unknown: number;
  connectedSharePercent: number;
  quiet: boolean;
};

function summarizeRegionFollow(input: {
  people: { userId: string; city: string }[];
  myUserId: string | null;
  myCity: string;
  links: FollowLink[] | null;
}): Rfs {
  const tiers = followTiers(input.myUserId, input.links);
  const myCity = norm(input.myCity);
  type Entry = {
    city: string; memberIds: Set<string>;
    connectedIds: Set<string>; mutual: number;
    following: number; follower: number; mine: boolean;
  };
  const byCity = new Map<string, Entry>();
  const seen = new Set<string>();
  let members = 0;
  let connected = 0;
  let mutual = 0;
  let unknown = 0;
  for (const person of input.people) {
    if (!person.userId || seen.has(person.userId)
      || person.userId === input.myUserId) continue;
    seen.add(person.userId);
    members += 1;
    const tier = tiers?.get(person.userId) ?? 'none';
    if (tier !== 'none') connected += 1;
    if (tier === 'mutual') mutual += 1;
    const city = (person.city ?? '').trim();
    if (!city) {
      unknown += 1;
      continue;
    }
    const key = norm(city);
    const entry = byCity.get(key) ?? {
      city, memberIds: new Set<string>(),
      connectedIds: new Set<string>(), mutual: 0,
      following: 0, follower: 0,
      mine: myCity !== '' && key === myCity,
    };
    entry.memberIds.add(person.userId);
    if (tier !== 'none') {
      entry.connectedIds.add(person.userId);
      if (tier === 'mutual') entry.mutual += 1;
      else if (tier === 'following') entry.following += 1;
      else entry.follower += 1;
    }
    byCity.set(key, entry);
  }
  const rows = [...byCity.values()]
    .sort((a, b) => b.memberIds.size - a.memberIds.size
      || b.connectedIds.size - a.connectedIds.size
      || a.city.localeCompare(b.city))
    .slice(0, 5)
    .map((entry): RfsRow => ({
      city: entry.city,
      members: entry.memberIds.size,
      connected: entry.connectedIds.size,
      mutual: entry.mutual,
      following: entry.following,
      follower: entry.follower,
      connectedSharePercent: share(
        entry.connectedIds.size, entry.memberIds.size),
      sharePercent: share(entry.memberIds.size, members),
      mine: entry.mine,
    }));
  return {
    rows,
    members,
    connected,
    mutual,
    kinds: byCity.size,
    unknown,
    connectedSharePercent: share(connected, members),
    quiet: tiers === null || members === 0,
  };
}

export function summarizeArfs(input: {
  attendees: { userId: string }[];
  /** Declared city per member; private profiles are absent
   *  or empty here and stay unknown. */
  cities: Record<string, string>;
  myUserId: string | null;
  myCity: string;
  links: FollowLink[] | null;
}): Rfs {
  return summarizeRegionFollow({
    people: input.attendees.map((attendee) => ({
      userId: attendee.userId,
      city: input.cities[attendee.userId] ?? '',
    })),
    myUserId: input.myUserId,
    myCity: input.myCity,
    links: input.links,
  });
}

export function summarizeMrfs(input: {
  members: {
    userId: string; status: string; city?: string;
    visibility?: string | null; mine?: boolean;
  }[];
  myUserId: string | null;
  myCity: string;
  links: FollowLink[] | null;
}): Rfs {
  return summarizeRegionFollow({
    people: input.members
      .filter((member) => member.status === 'active')
      .map((member) => ({
        userId: member.userId,
        // Private profiles stay unknown even if a row was
        // readable; my own row keeps my declared city.
        city: member.visibility === 'private' && !member.mine
          ? '' : member.city ?? '',
      })),
    myUserId: input.myUserId,
    myCity: input.myCity,
    links: input.links,
  });
}

// --- 5. Challenge check-in photo rank trend ------------------------------

export type CprtRow = {
  userId: string;
  displayName: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  photoCheckins: number;
  priorScore: number;
  checkins: number;
  photoSharePercent: number;
  mine: boolean;
};

export type Cprt = {
  rows: CprtRow[];
  photo14d: number;
  prior14d: number;
  checkins14d: number;
  authors: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeCprt(input: {
  checkins: {
    id: string; userId: string; displayName?: string;
    photoUrl?: string | null; createdAt: string;
    reviewStatus?: string | null; mine?: boolean;
  }[];
  now?: Date;
}): Cprt {
  const now = input.now ?? new Date();
  type Entry = {
    userId: string; displayName: string;
    photoCheckins: number; priorScore: number;
    checkins: number; mine: boolean;
  };
  const byAuthor = new Map<string, Entry>();
  const seen = new Set<string>();
  let photo14d = 0;
  let prior14d = 0;
  let checkins14d = 0;
  for (const checkin of input.checkins) {
    if (!checkin.id || seen.has(checkin.id) || !checkin.userId
      || checkin.reviewStatus === 'rejected') continue;
    const time = timeOf(checkin.createdAt);
    const recent = inPastWindow(time, now, 14);
    const prior = inPriorWindow(time, now, 14, 28);
    if (!recent && !prior) continue;
    seen.add(checkin.id);
    const entry = byAuthor.get(checkin.userId) ?? {
      userId: checkin.userId,
      displayName: checkin.displayName ?? '',
      photoCheckins: 0, priorScore: 0, checkins: 0, mine: false,
    };
    if (!entry.displayName && checkin.displayName) {
      entry.displayName = checkin.displayName;
    }
    if (checkin.mine) entry.mine = true;
    if (recent) {
      checkins14d += 1;
      entry.checkins += 1;
      if (checkin.photoUrl) {
        photo14d += 1;
        entry.photoCheckins += 1;
      }
    } else if (checkin.photoUrl) {
      prior14d += 1;
      entry.priorScore += 1;
    }
    byAuthor.set(checkin.userId, entry);
  }
  const all = [...byAuthor.values()]
    .filter((entry) => entry.photoCheckins > 0 || entry.priorScore > 0)
    .map((entry) => ({
      ...entry,
      photoSharePercent: share(entry.photoCheckins, entry.checkins),
    }));
  const rows = rankRows(all, (row) => row.photoCheckins,
    (row) => row.userId);
  return {
    rows,
    photo14d,
    prior14d,
    checkins14d,
    authors: all.filter((row) => row.photoCheckins > 0).length,
    direction: directionOf(photo14d, prior14d),
    quiet: photo14d === 0 && prior14d === 0,
  };
}

// --- 6. My post hashtag summary ------------------------------------------

export type MphsRow = {
  tag: string;
  posts: number;
  reactions: number;
  photoPosts: number;
  recent30d: number;
  sharePercent: number;
  latestPostId: string;
};

export type Mphs = {
  rows: MphsRow[];
  taggedPosts90d: number;
  posts90d: number;
  kinds: number;
  untagged90d: number;
  quiet: boolean;
};

export function summarizeMphs(input: {
  posts: {
    id: string; body: string; createdAt: string;
    likeCount: number; commentCount: number;
    imageUrls: string[];
  }[];
  now?: Date;
}): Mphs {
  const now = input.now ?? new Date();
  type Entry = {
    tag: string; posts: number; reactions: number;
    photoPosts: number; recent30d: number;
    latestPostId: string; latestAt: number;
  };
  const byTag = new Map<string, Entry>();
  const seen = new Set<string>();
  let taggedPosts90d = 0;
  let posts90d = 0;
  let untagged90d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id)) continue;
    const created = timeOf(post.createdAt);
    if (!inPastWindow(created, now, 90)) continue;
    seen.add(post.id);
    posts90d += 1;
    const tags = publicTags(post.body);
    if (tags.length === 0) {
      untagged90d += 1;
      continue;
    }
    taggedPosts90d += 1;
    const reactions = Math.max(0, post.likeCount ?? 0)
      + Math.max(0, post.commentCount ?? 0);
    for (const tag of tags) {
      const key = norm(tag);
      const entry = byTag.get(key) ?? {
        tag, posts: 0, reactions: 0, photoPosts: 0,
        recent30d: 0, latestPostId: '', latestAt: 0,
      };
      entry.posts += 1;
      entry.reactions += reactions;
      if ((post.imageUrls ?? []).length > 0) entry.photoPosts += 1;
      if (inPastWindow(created, now, 30)) entry.recent30d += 1;
      if (created >= entry.latestAt) {
        entry.latestAt = created;
        entry.latestPostId = post.id;
      }
      byTag.set(key, entry);
    }
  }
  const rows = [...byTag.values()]
    .sort((a, b) => b.posts - a.posts
      || b.reactions - a.reactions
      || norm(a.tag).localeCompare(norm(b.tag)))
    .slice(0, 5)
    .map((entry): MphsRow => ({
      tag: entry.tag,
      posts: entry.posts,
      reactions: entry.reactions,
      photoPosts: entry.photoPosts,
      recent30d: entry.recent30d,
      sharePercent: share(entry.posts, taggedPosts90d),
      latestPostId: entry.latestPostId,
    }));
  return {
    rows,
    taggedPosts90d,
    posts90d,
    kinds: byTag.size,
    untagged90d,
    quiet: rows.length === 0,
  };
}

// --- Admin aggregates ----------------------------------------------------

export type Batch91AdminMetrics = {
  thsPosts30d: number | null;
  thsPairs30d: number | null;
  thsAuthors30d: number | null;
  gtrfsGroups: number | null;
  gtrfsPairs: number | null;
  gtrfsMeetups28d: number | null;
  arfsAttendeesUpcoming: number | null;
  arfsCityKindsUpcoming: number | null;
  arfsPairsUpcoming: number | null;
  mrfsMembersActive: number | null;
  mrfsCityKindsActive: number | null;
  mrfsPairsActive: number | null;
  cprtPhoto14d: number | null;
  cprtPrior14d: number | null;
  cprtAuthors14d: number | null;
  mphsPosts90d: number | null;
  mphsTags90d: number | null;
  mphsAuthors90d: number | null;
};

export const BATCH91_ADMIN_UNAVAILABLE: Batch91AdminMetrics = {
  thsPosts30d: null, thsPairs30d: null, thsAuthors30d: null,
  gtrfsGroups: null, gtrfsPairs: null, gtrfsMeetups28d: null,
  arfsAttendeesUpcoming: null, arfsCityKindsUpcoming: null,
  arfsPairsUpcoming: null,
  mrfsMembersActive: null, mrfsCityKindsActive: null,
  mrfsPairsActive: null,
  cprtPhoto14d: null, cprtPrior14d: null, cprtAuthors14d: null,
  mphsPosts90d: null, mphsTags90d: null, mphsAuthors90d: null,
};

/** Active follow pairs whose both ends sit in one shared
 *  bucket (same meetup or same group). */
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

export function summarizeBatch91AdminMetrics(input: {
  posts: {
    id: string; authorId: string; body: string;
    createdAt: string; topics: string[];
  }[] | null;
  postTopicsKnown: boolean;
  groups: {
    id: string; name: string; topic: string; status: string;
    seed?: boolean;
  }[] | null;
  groupTopicKnown: boolean;
  meetups: {
    id: string; communityId: string; startsAt: string;
    location: string | null; seed?: boolean;
  }[] | null;
  rsvps: {
    eventId: string; userId: string; status: string;
  }[] | null;
  profiles: {
    id: string; city: string; visibility?: string | null;
  }[] | null;
  profileCityKnown: boolean;
  follows: {
    followerId: string; followedId: string; status: string;
  }[] | null;
  members: {
    communityId: string; userId: string; status: string;
  }[] | null;
  checkins: {
    id: string; userId: string; createdAt: string;
    photoPath: string | null; reviewStatus?: string | null;
  }[] | null;
  checkinPhotoKnown: boolean;
  now?: Date;
}): Batch91AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch91AdminMetrics = { ...BATCH91_ADMIN_UNAVAILABLE };

  // 1 + 6. Topic x hashtag posts of the last 30 days and
  // hashtagged posts of the last 90 days. Bodies are
  // scanned for hashtags only, never reported.
  if (input.posts !== null) {
    const authors90d = new Set<string>();
    const tags90d = new Set<string>();
    let posts90d = 0;
    for (const post of input.posts) {
      const created = timeOf(post.createdAt);
      if (!inPastWindow(created, now, 90)) continue;
      const tags = publicTags(post.body);
      if (tags.length === 0) continue;
      posts90d += 1;
      if (post.authorId) authors90d.add(post.authorId);
      for (const tag of tags) tags90d.add(norm(tag));
    }
    metrics.mphsPosts90d = posts90d;
    metrics.mphsTags90d = tags90d.size;
    metrics.mphsAuthors90d = authors90d.size;
    if (input.postTopicsKnown) {
      const summary = summarizeThs({
        posts: input.posts.map((post) => ({
          ...post, likeCount: 0, commentCount: 0,
          sample: false, scheduledAt: null,
        })),
        now,
      });
      metrics.thsPosts30d = summary.taggedPosts30d;
      metrics.thsPairs30d = summary.pairs;
      const authors30d = new Set<string>();
      for (const post of input.posts) {
        if (!inPastWindow(timeOf(post.createdAt), now, 30)) continue;
        if (publicTags(post.body).length === 0) continue;
        if ((post.topics ?? []).filter((t) => norm(t)).length === 0) {
          continue;
        }
        if (post.authorId) authors30d.add(post.authorId);
      }
      metrics.thsAuthors30d = authors30d.size;
    }
  }

  // 2. Groups placed by a located meetup in the next
  // 28 days, their topic-region pairs and those meetups.
  if (input.groups !== null && input.groupTopicKnown
    && input.meetups !== null) {
    const summary = summarizeGtrfs({
      groups: input.groups.map((group) => ({
        id: group.id, name: '', topic: group.topic,
        joinPolicy: '', member: false,
        sample: /^\[(Sample|샘플)\]/.test(group.name ?? ''),
        seed: group.seed, status: group.status,
      })),
      meetups: input.meetups.map((meetup) => ({
        ...meetup, goingCount: 0, sample: false,
      })),
      now,
    });
    metrics.gtrfsGroups = summary.groups;
    metrics.gtrfsPairs = summary.pairs;
    metrics.gtrfsMeetups28d = summary.meetups28d;
  }

  const cityOf = new Map<string, string>();
  if (input.profiles !== null && input.profileCityKnown) {
    for (const profile of input.profiles) {
      if (profile.visibility === 'private') continue;
      cityOf.set(profile.id, profile.city ?? '');
    }
  }

  // 3. Going attendees of upcoming meetups, their declared
  // city kinds and follow pairs inside one meetup.
  if (input.meetups !== null && input.rsvps !== null) {
    const upcoming = new Set(input.meetups
      .filter((meetup) => !meetup.seed
        && timeOf(meetup.startsAt) >= now.getTime())
      .map((meetup) => meetup.id));
    const buckets = new Map<string, Set<string>>();
    const people = new Set<string>();
    for (const rsvp of input.rsvps) {
      if (rsvp.status !== 'going' || !rsvp.userId
        || !upcoming.has(rsvp.eventId)) continue;
      people.add(rsvp.userId);
      const bucket = buckets.get(rsvp.eventId) ?? new Set<string>();
      bucket.add(rsvp.userId);
      buckets.set(rsvp.eventId, bucket);
    }
    metrics.arfsAttendeesUpcoming = people.size;
    if (input.profiles !== null && input.profileCityKnown) {
      const kinds = new Set<string>();
      for (const id of people) {
        const city = norm(cityOf.get(id) ?? '');
        if (city) kinds.add(city);
      }
      metrics.arfsCityKindsUpcoming = kinds.size;
    }
    if (input.follows !== null) {
      metrics.arfsPairsUpcoming = sharedPairs(buckets, input.follows);
    }
  }

  // 4. Active group members, their declared city kinds
  // and follow pairs inside one group.
  if (input.members !== null) {
    const buckets = new Map<string, Set<string>>();
    const people = new Set<string>();
    for (const member of input.members) {
      if (member.status !== 'active' || !member.userId) continue;
      people.add(member.userId);
      const bucket = buckets.get(member.communityId)
        ?? new Set<string>();
      bucket.add(member.userId);
      buckets.set(member.communityId, bucket);
    }
    metrics.mrfsMembersActive = people.size;
    if (input.profiles !== null && input.profileCityKnown) {
      const kinds = new Set<string>();
      for (const id of people) {
        const city = norm(cityOf.get(id) ?? '');
        if (city) kinds.add(city);
      }
      metrics.mrfsCityKindsActive = kinds.size;
    }
    if (input.follows !== null) {
      metrics.mrfsPairsActive = sharedPairs(buckets, input.follows);
    }
  }

  // 5. Photo check-ins of the last 14 days against the
  // prior 14, and their authors.
  if (input.checkins !== null && input.checkinPhotoKnown) {
    const summary = summarizeCprt({
      checkins: input.checkins.map((checkin) => ({
        id: checkin.id, userId: checkin.userId,
        photoUrl: checkin.photoPath,
        createdAt: checkin.createdAt,
        reviewStatus: checkin.reviewStatus,
      })),
      now,
    });
    metrics.cprtPhoto14d = summary.photo14d;
    metrics.cprtPrior14d = summary.prior14d;
    metrics.cprtAuthors14d = summary.authors;
  }

  return metrics;
}
