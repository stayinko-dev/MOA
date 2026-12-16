import { extractHashtags } from '../feed/composeTools';

/**
 * Batch unit 81, six units in one PR, no migration:
 * 1. Feed hashtag author ranking: (hashtag, author) pairs
 *    from the last 30 days with tied ranks. Sample and
 *    scheduled posts never count.
 * 2. Explore challenge region trend: participations joined
 *    in the last 28 days against the prior 28, by the
 *    participant's declared city. Challenges have no region
 *    field, so this is declared cities only; private
 *    profiles stay unknown, never guessed.
 * 3. Meetup attendee follow trend: follow links between me
 *    and other attendees created in the last 28 days
 *    against the prior 28. Only my own links are read;
 *    links between other members are never shown.
 * 4. Group member region trend: active members who joined
 *    in the last 28 days against the prior 28, by declared
 *    region, plus board posts by region. Private regions
 *    stay unknown except my own row.
 * 5. Challenge check-in weekly ranking: participants ranked
 *    by check-ins in the last 7 days with the prior 7 days
 *    and rank movement. Rejected check-ins never count.
 * 6. My notification weekly trend: the last 4 weeks against
 *    the prior 4, by kind. Reading is never changed here.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles, tags and
 * city names are never reported.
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

// --- 1. Feed hashtag author ranking ------------------------------------

export type HashtagAuthorRankRow = {
  rank: number;
  tag: string;
  authorId: string;
  displayName: string;
  username: string;
  posts: number;
  reactions: number;
  recent7d: number;
  sharePercent: number;
  latestAt: string;
  mine: boolean;
};

export type HashtagAuthorRank = {
  rows: HashtagAuthorRankRow[];
  taggedPosts: number;
  pairs: number;
  authors: number;
  tags: number;
  myPairs: number;
  quiet: boolean;
};

export function summarizeHashtagAuthorRank(input: {
  posts: {
    id: string; authorId: string; displayName: string;
    username: string; body: string; createdAt: string;
    likeCount: number; commentCount: number; mine: boolean;
    sample: boolean; scheduledAt?: string | null;
  }[];
  now?: Date;
}): HashtagAuthorRank {
  const now = input.now ?? new Date();
  type Entry = {
    tag: string; authorId: string; displayName: string;
    username: string; posts: number; reactions: number;
    recent7d: number; latestAt: string; mine: boolean;
  };
  const byPair = new Map<string, Entry>();
  const tagPosts = new Map<string, number>();
  const authors = new Set<string>();
  const seen = new Set<string>();
  let taggedPosts = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.sample
      || post.scheduledAt || !post.authorId) continue;
    seen.add(post.id);
    const time = timeOf(post.createdAt);
    if (!inWindow(time, now, 30)) continue;
    const tags = extractHashtags(post.body ?? '');
    if (tags.length === 0) continue;
    taggedPosts += 1;
    authors.add(post.authorId);
    const reactions = Math.max(0, post.likeCount || 0)
      + Math.max(0, post.commentCount || 0);
    for (const tag of tags) {
      const tagKey = tag.toLowerCase();
      tagPosts.set(tagKey, (tagPosts.get(tagKey) ?? 0) + 1);
      const key = `${tagKey}:${post.authorId}`;
      const entry = byPair.get(key) ?? {
        tag, authorId: post.authorId,
        displayName: post.displayName, username: post.username,
        posts: 0, reactions: 0, recent7d: 0,
        latestAt: post.createdAt, mine: post.mine,
      };
      entry.posts += 1;
      entry.reactions += reactions;
      if (inWindow(time, now, 7)) entry.recent7d += 1;
      if (post.createdAt > entry.latestAt) {
        entry.latestAt = post.createdAt;
        entry.displayName = post.displayName;
        entry.username = post.username;
        entry.tag = tag;
      }
      byPair.set(key, entry);
    }
  }
  const sorted = [...byPair.values()]
    .sort((a, b) => b.posts - a.posts
      || b.reactions - a.reactions
      || b.latestAt.localeCompare(a.latestAt)
      || a.tag.localeCompare(b.tag));
  let lastKey = '';
  let lastRank = 0;
  const rows = sorted.map((entry, index): HashtagAuthorRankRow => {
    const key = `${entry.posts}:${entry.reactions}`;
    if (key !== lastKey) {
      lastKey = key;
      lastRank = index + 1;
    }
    return {
      rank: lastRank,
      tag: entry.tag,
      authorId: entry.authorId,
      displayName: entry.displayName,
      username: entry.username,
      posts: entry.posts,
      reactions: entry.reactions,
      recent7d: entry.recent7d,
      sharePercent: share(entry.posts,
        tagPosts.get(entry.tag.toLowerCase()) ?? 0),
      latestAt: entry.latestAt,
      mine: entry.mine,
    };
  }).slice(0, 5);
  return {
    rows,
    taggedPosts,
    pairs: byPair.size,
    authors: authors.size,
    tags: tagPosts.size,
    myPairs: sorted.filter((entry) => entry.mine).length,
    quiet: taggedPosts === 0,
  };
}

// --- 2. Explore challenge region trend ---------------------------------

export type ChallengeRegionTrendRow = {
  city: string;
  joins28d: number;
  joinsPrior28d: number;
  members28d: number;
  challenges28d: number;
  sharePercent: number;
  direction: TrendDirection;
  topChallengeId: string;
  topTitle: string;
  myRegion: boolean;
};

export type ChallengeRegionTrend = {
  rows: ChallengeRegionTrendRow[];
  joins28d: number;
  joinsPrior28d: number;
  kinds: number;
  unknownCity28d: number;
  unknownDates: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeChallengeRegionTrend(input: {
  challenges: {
    id: string; title: string; seed?: boolean;
  }[];
  participants: {
    challengeId: string; userId: string; joinedAt: string;
  }[];
  cities: Record<string, string>;
  myCity?: string;
  now?: Date;
}): ChallengeRegionTrend {
  const now = input.now ?? new Date();
  const real = new Map<string, string>();
  for (const challenge of input.challenges) {
    if (challenge.id && !challenge.seed) {
      real.set(challenge.id, challenge.title);
    }
  }
  type Entry = {
    city: string; joins28d: number; joinsPrior28d: number;
    members: Set<string>; challenges: Set<string>;
    byChallenge: Map<string, number>;
  };
  const byCity = new Map<string, Entry>();
  const seen = new Set<string>();
  let joins28d = 0;
  let joinsPrior28d = 0;
  let unknownCity28d = 0;
  let unknownDates = 0;
  for (const participant of input.participants) {
    if (!real.has(participant.challengeId) || !participant.userId) {
      continue;
    }
    const key = `${participant.challengeId}:${participant.userId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const time = timeOf(participant.joinedAt);
    if (!Number.isFinite(time) || time > now.getTime()) {
      unknownDates += 1;
      continue;
    }
    const recent = inWindow(time, now, 28);
    const prior = !recent && inWindow(time, now, 56);
    if (!recent && !prior) continue;
    const city = (input.cities[participant.userId] ?? '').trim();
    if (!city) {
      if (recent) unknownCity28d += 1;
      continue;
    }
    if (recent) joins28d += 1;
    else joinsPrior28d += 1;
    const cityKey = norm(city);
    const entry = byCity.get(cityKey) ?? {
      city, joins28d: 0, joinsPrior28d: 0,
      members: new Set<string>(), challenges: new Set<string>(),
      byChallenge: new Map<string, number>(),
    };
    if (recent) {
      entry.joins28d += 1;
      entry.members.add(participant.userId);
      entry.challenges.add(participant.challengeId);
      entry.byChallenge.set(participant.challengeId,
        (entry.byChallenge.get(participant.challengeId) ?? 0) + 1);
    } else {
      entry.joinsPrior28d += 1;
    }
    byCity.set(cityKey, entry);
  }
  const myCity = norm(input.myCity ?? '');
  const rows = [...byCity.entries()]
    .map(([key, entry]): ChallengeRegionTrendRow => {
      const top = [...entry.byChallenge.entries()]
        .sort((a, b) => b[1] - a[1])[0];
      return {
        city: entry.city,
        joins28d: entry.joins28d,
        joinsPrior28d: entry.joinsPrior28d,
        members28d: entry.members.size,
        challenges28d: entry.challenges.size,
        sharePercent: share(entry.joins28d, joins28d),
        direction: directionOf(entry.joins28d, entry.joinsPrior28d),
        topChallengeId: top?.[0] ?? '',
        topTitle: top ? real.get(top[0]) ?? '' : '',
        myRegion: myCity !== '' && key === myCity,
      };
    })
    .filter((row) => row.joins28d > 0)
    .sort((a, b) => b.joins28d - a.joins28d
      || b.joinsPrior28d - a.joinsPrior28d
      || a.city.localeCompare(b.city))
    .slice(0, 5);
  return {
    rows,
    joins28d,
    joinsPrior28d,
    kinds: rows.length === 0 ? 0
      : [...byCity.values()].filter((e) => e.joins28d > 0).length,
    unknownCity28d,
    unknownDates,
    direction: directionOf(joins28d, joinsPrior28d),
    quiet: joins28d === 0,
  };
}

// --- 3. Meetup attendee follow trend -----------------------------------

export type AttendeeFollowTrendRow = {
  userId: string;
  displayName: string;
  relation: 'mutual' | 'following' | 'follower' | 'none';
  newestLink: 'recent' | 'prior' | 'older' | 'unknown' | 'none';
  sharedInterests: string[];
};

export type AttendeeFollowTrend = {
  rows: AttendeeFollowTrendRow[];
  attendees: number;
  connected: number;
  connectedSharePercent: number;
  linksRecent: number;
  linksPrior: number;
  followingRecent: number;
  followerRecent: number;
  mutualRecent: number;
  direction: TrendDirection;
  unknownDates: number;
  quiet: boolean;
};

export function summarizeAttendeeFollowTrend(input: {
  attendees: {
    userId: string; displayName: string; username?: string;
    interests?: string[];
  }[];
  myUserId: string | null;
  myInterests: string[];
  links: {
    followerId: string; followedId: string;
    status: string; createdAt: string;
  }[] | null;
  now?: Date;
}): AttendeeFollowTrend {
  const empty: AttendeeFollowTrend = {
    rows: [], attendees: 0, connected: 0,
    connectedSharePercent: 0, linksRecent: 0, linksPrior: 0,
    followingRecent: 0, followerRecent: 0, mutualRecent: 0,
    direction: 'flat', unknownDates: 0, quiet: true,
  };
  if (input.links === null || !input.myUserId) return empty;
  const now = input.now ?? new Date();
  const myId = input.myUserId;
  const others = new Map<string, (typeof input.attendees)[number]>();
  for (const attendee of input.attendees) {
    if (!attendee.userId || attendee.userId === myId
      || others.has(attendee.userId)) continue;
    others.set(attendee.userId, attendee);
  }
  type LinkState = {
    iFollow: boolean; followsMe: boolean;
    newest: number; recentDirections: Set<string>;
  };
  const byUser = new Map<string, LinkState>();
  const seenLinks = new Set<string>();
  let linksRecent = 0;
  let linksPrior = 0;
  let followingRecent = 0;
  let followerRecent = 0;
  let unknownDates = 0;
  for (const link of input.links) {
    if (link.status !== 'active') continue;
    const iFollow = link.followerId === myId
      && others.has(link.followedId);
    const followsMe = link.followedId === myId
      && others.has(link.followerId);
    if (!iFollow && !followsMe) continue;
    const otherId = iFollow ? link.followedId : link.followerId;
    const key = `${link.followerId}->${link.followedId}`;
    if (seenLinks.has(key)) continue;
    seenLinks.add(key);
    const entry = byUser.get(otherId) ?? {
      iFollow: false, followsMe: false, newest: NaN,
      recentDirections: new Set<string>(),
    };
    if (iFollow) entry.iFollow = true;
    if (followsMe) entry.followsMe = true;
    const time = timeOf(link.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) {
      unknownDates += 1;
    } else {
      if (!Number.isFinite(entry.newest) || time > entry.newest) {
        entry.newest = time;
      }
      if (inWindow(time, now, 28)) {
        linksRecent += 1;
        entry.recentDirections.add(iFollow ? 'out' : 'in');
        if (iFollow) followingRecent += 1;
        else followerRecent += 1;
      } else if (inWindow(time, now, 56)) {
        linksPrior += 1;
      }
    }
    byUser.set(otherId, entry);
  }
  const mine = new Set(input.myInterests.map(norm));
  let mutualRecent = 0;
  const rows: AttendeeFollowTrendRow[] = [];
  for (const [userId, attendee] of others) {
    const entry = byUser.get(userId);
    if (entry && entry.recentDirections.size === 2) mutualRecent += 1;
    const newestLink: AttendeeFollowTrendRow['newestLink'] = !entry
      ? 'none'
      : !Number.isFinite(entry.newest) ? 'unknown'
        : inWindow(entry.newest, now, 28) ? 'recent'
          : inWindow(entry.newest, now, 56) ? 'prior' : 'older';
    rows.push({
      userId,
      displayName: attendee.displayName || attendee.username || '',
      relation: entry?.iFollow && entry?.followsMe ? 'mutual'
        : entry?.iFollow ? 'following'
          : entry?.followsMe ? 'follower' : 'none',
      newestLink,
      sharedInterests: (attendee.interests ?? [])
        .filter((topic) => mine.has(norm(topic))),
    });
  }
  const linkRank = { recent: 0, prior: 1, older: 2, unknown: 3, none: 4 };
  rows.sort((a, b) => linkRank[a.newestLink] - linkRank[b.newestLink]
    || b.sharedInterests.length - a.sharedInterests.length
    || a.displayName.localeCompare(b.displayName));
  const connected = rows.filter((row) => row.relation !== 'none').length;
  return {
    rows: rows.slice(0, 5),
    attendees: rows.length,
    connected,
    connectedSharePercent: share(connected, rows.length),
    linksRecent,
    linksPrior,
    followingRecent,
    followerRecent,
    mutualRecent,
    direction: directionOf(linksRecent, linksPrior),
    unknownDates,
    quiet: rows.length === 0,
  };
}

// --- 4. Group member region trend --------------------------------------

export type MemberRegionTrendRow = {
  region: string;
  joins28d: number;
  joinsPrior28d: number;
  members: number;
  boardPosts28d: number;
  boardPostsPrior28d: number;
  activeAuthors28d: number;
  sharePercent: number;
  direction: TrendDirection;
  mine: boolean;
};

export type MemberRegionTrend = {
  rows: MemberRegionTrendRow[];
  joins28d: number;
  joinsPrior28d: number;
  kinds: number;
  unknown: number;
  unknownDates: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeMemberRegionTrend(input: {
  members: {
    userId: string; city?: string; status?: string;
    joinedAt?: string | null; mine?: boolean;
    visibility?: string | null;
  }[];
  posts: {
    id: string; userId: string; createdAt: string; kind?: string;
  }[];
  now?: Date;
}): MemberRegionTrend {
  const now = input.now ?? new Date();
  type Entry = {
    region: string; joins28d: number; joinsPrior28d: number;
    members: number; boardPosts28d: number;
    boardPostsPrior28d: number; activeAuthors: Set<string>;
    mine: boolean;
  };
  const byRegion = new Map<string, Entry>();
  const regionByUser = new Map<string, string>();
  const seen = new Set<string>();
  let joins28d = 0;
  let joinsPrior28d = 0;
  let unknown = 0;
  let unknownDates = 0;
  const entryOf = (region: string): Entry => {
    const key = norm(region);
    const entry = byRegion.get(key) ?? {
      region, joins28d: 0, joinsPrior28d: 0, members: 0,
      boardPosts28d: 0, boardPostsPrior28d: 0,
      activeAuthors: new Set<string>(), mine: false,
    };
    byRegion.set(key, entry);
    return entry;
  };
  for (const member of input.members) {
    if (!member.userId || seen.has(member.userId)
      || (member.status && member.status !== 'active')) continue;
    seen.add(member.userId);
    const city = member.visibility === 'private' && !member.mine
      ? '' : (member.city ?? '').trim();
    if (!city) {
      unknown += 1;
      continue;
    }
    regionByUser.set(member.userId, city);
    const entry = entryOf(city);
    entry.members += 1;
    if (member.mine) entry.mine = true;
    const time = member.joinedAt ? timeOf(member.joinedAt) : NaN;
    if (!Number.isFinite(time) || time > now.getTime()) {
      unknownDates += 1;
    } else if (inWindow(time, now, 28)) {
      entry.joins28d += 1;
      joins28d += 1;
    } else if (inWindow(time, now, 56)) {
      entry.joinsPrior28d += 1;
      joinsPrior28d += 1;
    }
  }
  const seenPosts = new Set<string>();
  for (const post of input.posts) {
    if (!post.id || seenPosts.has(post.id)
      || post.kind === 'announcement') continue;
    const region = regionByUser.get(post.userId);
    if (!region) continue;
    const time = timeOf(post.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    const recent = inWindow(time, now, 28);
    const prior = !recent && inWindow(time, now, 56);
    if (!recent && !prior) continue;
    seenPosts.add(post.id);
    const entry = entryOf(region);
    if (recent) {
      entry.boardPosts28d += 1;
      entry.activeAuthors.add(post.userId);
    } else {
      entry.boardPostsPrior28d += 1;
    }
  }
  const rows = [...byRegion.values()]
    .map((entry): MemberRegionTrendRow => ({
      region: entry.region,
      joins28d: entry.joins28d,
      joinsPrior28d: entry.joinsPrior28d,
      members: entry.members,
      boardPosts28d: entry.boardPosts28d,
      boardPostsPrior28d: entry.boardPostsPrior28d,
      activeAuthors28d: entry.activeAuthors.size,
      sharePercent: share(entry.joins28d, joins28d),
      direction: directionOf(
        entry.joins28d + entry.boardPosts28d,
        entry.joinsPrior28d + entry.boardPostsPrior28d),
      mine: entry.mine,
    }))
    .filter((row) => row.joins28d + row.joinsPrior28d
      + row.boardPosts28d + row.boardPostsPrior28d > 0)
    .sort((a, b) => (b.joins28d + b.boardPosts28d)
      - (a.joins28d + a.boardPosts28d)
      || b.members - a.members
      || a.region.localeCompare(b.region))
    .slice(0, 5);
  return {
    rows,
    joins28d,
    joinsPrior28d,
    kinds: [...byRegion.values()]
      .filter((e) => e.joins28d > 0).length,
    unknown,
    unknownDates,
    direction: directionOf(joins28d, joinsPrior28d),
    quiet: rows.length === 0,
  };
}

// --- 5. Challenge check-in weekly ranking ------------------------------

export type CheckinWeeklyRankRow = {
  rank: number;
  priorRank: number | null;
  userId: string;
  displayName: string;
  checkins7d: number;
  checkinsPrior7d: number;
  photo7d: number;
  activeToday: boolean;
  total: number;
  progress: number;
  mine: boolean;
};

export type CheckinWeeklyRank = {
  rows: CheckinWeeklyRankRow[];
  checkins7d: number;
  checkinsPrior7d: number;
  members7d: number;
  photo7d: number;
  myRank: number | null;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeCheckinWeeklyRank(input: {
  participants: {
    userId: string; displayName: string; username?: string;
    checkinCount: number; progress: number; mine: boolean;
  }[];
  checkins: {
    id?: string; userId: string; createdAt: string;
    photoUrl?: string | null; reviewStatus: string;
  }[];
  now?: Date;
}): CheckinWeeklyRank {
  const now = input.now ?? new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const known = new Map<string, (typeof input.participants)[number]>();
  for (const participant of input.participants) {
    if (participant.userId && !known.has(participant.userId)) {
      known.set(participant.userId, participant);
    }
  }
  type Counts = { recent: number; prior: number; photo: number;
    today: boolean };
  const counts = new Map<string, Counts>();
  const seen = new Set<string>();
  let checkins7d = 0;
  let checkinsPrior7d = 0;
  let photo7d = 0;
  for (const checkin of input.checkins) {
    if (!known.has(checkin.userId)
      || checkin.reviewStatus === 'rejected') continue;
    if (checkin.id) {
      if (seen.has(checkin.id)) continue;
      seen.add(checkin.id);
    }
    const time = timeOf(checkin.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    const recent = inWindow(time, now, 7);
    const prior = !recent && inWindow(time, now, 14);
    if (!recent && !prior) continue;
    const entry = counts.get(checkin.userId) ?? {
      recent: 0, prior: 0, photo: 0, today: false,
    };
    if (recent) {
      entry.recent += 1;
      checkins7d += 1;
      if (checkin.photoUrl) {
        entry.photo += 1;
        photo7d += 1;
      }
      if (time >= startOfToday.getTime()) entry.today = true;
    } else {
      entry.prior += 1;
      checkinsPrior7d += 1;
    }
    counts.set(checkin.userId, entry);
  }
  const base = [...known.values()].map((participant) => {
    const entry = counts.get(participant.userId);
    return {
      userId: participant.userId,
      displayName: participant.displayName
        || participant.username || '',
      checkins7d: entry?.recent ?? 0,
      checkinsPrior7d: entry?.prior ?? 0,
      photo7d: entry?.photo ?? 0,
      activeToday: entry?.today ?? false,
      total: Math.max(0, participant.checkinCount || 0),
      progress: Math.min(100, Math.max(0, participant.progress || 0)),
      mine: participant.mine === true,
    };
  });
  const rankOf = (
    rows: typeof base, pick: (row: (typeof base)[number]) => number,
  ): Map<string, number> => {
    const sorted = [...rows]
      .filter((row) => pick(row) > 0)
      .sort((a, b) => pick(b) - pick(a)
        || b.total - a.total
        || a.displayName.localeCompare(b.displayName));
    const ranks = new Map<string, number>();
    let lastKey = '';
    let lastRank = 0;
    sorted.forEach((row, index) => {
      const key = `${pick(row)}:${row.total}`;
      if (key !== lastKey) {
        lastKey = key;
        lastRank = index + 1;
      }
      ranks.set(row.userId, lastRank);
    });
    return ranks;
  };
  const ranks = rankOf(base, (row) => row.checkins7d);
  const priorRanks = rankOf(base, (row) => row.checkinsPrior7d);
  const rows = base
    .filter((row) => row.checkins7d > 0)
    .sort((a, b) => (ranks.get(a.userId) ?? 99)
      - (ranks.get(b.userId) ?? 99)
      || a.displayName.localeCompare(b.displayName))
    .map((row): CheckinWeeklyRankRow => ({
      ...row,
      rank: ranks.get(row.userId) ?? 0,
      priorRank: priorRanks.get(row.userId) ?? null,
    }))
    .slice(0, 5);
  const mine = base.find((row) => row.mine);
  return {
    rows,
    checkins7d,
    checkinsPrior7d,
    members7d: base.filter((row) => row.checkins7d > 0).length,
    photo7d,
    myRank: mine ? ranks.get(mine.userId) ?? null : null,
    direction: directionOf(checkins7d, checkinsPrior7d),
    quiet: checkins7d === 0,
  };
}

// --- 6. My notification weekly trend -----------------------------------

export type NotificationWeeklyKind =
  'like' | 'comment' | 'follow' | 'meetup' | 'challenge' | 'other';

const WEEKLY_KINDS: NotificationWeeklyKind[] =
  ['like', 'comment', 'follow', 'meetup', 'challenge', 'other'];

function weeklyKindOf(type: string): NotificationWeeklyKind {
  if (type === 'like') return 'like';
  if (type === 'comment' || type === 'mention') return 'comment';
  if (type === 'follow') return 'follow';
  if (type.startsWith('challenge')) return 'challenge';
  if (type === 'rsvp' || type.startsWith('meetup')
    || type.startsWith('community') || type === 'waitlist_promoted'
    || type === 'review_request') return 'meetup';
  return 'other';
}

export type NotificationWeeklyTrend = {
  weeks: { weeksAgo: number; count: number; unread: number }[];
  rows: {
    kind: NotificationWeeklyKind; count28d: number;
    prior28d: number; unread28d: number;
    direction: TrendDirection;
  }[];
  total28d: number;
  prior28d: number;
  unread28d: number;
  actors28d: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeNotificationWeeklyTrend(input: {
  notifications: {
    id?: string; type: string; actorId: string | null;
    read: boolean; createdAt: string;
  }[];
  now?: Date;
}): NotificationWeeklyTrend {
  const now = input.now ?? new Date();
  const buckets = Array.from({ length: 8 }, () => ({
    count: 0, unread: 0,
  }));
  const kinds = new Map<NotificationWeeklyKind,
    { count28d: number; prior28d: number; unread28d: number }>(
    WEEKLY_KINDS.map((kind) => [kind,
      { count28d: 0, prior28d: 0, unread28d: 0 }]));
  const seen = new Set<string>();
  const actors = new Set<string>();
  let total28d = 0;
  let prior28d = 0;
  let unread28d = 0;
  for (const item of input.notifications) {
    if (item.id) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
    }
    const time = timeOf(item.createdAt);
    if (!inWindow(time, now, 56)) continue;
    const weeksAgo = Math.floor((now.getTime() - time) / (7 * DAY_MS));
    const bucket = buckets[Math.min(7, weeksAgo)];
    bucket.count += 1;
    if (!item.read) bucket.unread += 1;
    const kind = kinds.get(weeklyKindOf(item.type));
    if (weeksAgo < 4) {
      total28d += 1;
      if (!item.read) unread28d += 1;
      if (item.actorId) actors.add(item.actorId);
      if (kind) {
        kind.count28d += 1;
        if (!item.read) kind.unread28d += 1;
      }
    } else {
      prior28d += 1;
      if (kind) kind.prior28d += 1;
    }
  }
  return {
    weeks: [3, 2, 1, 0].map((weeksAgo) => ({
      weeksAgo,
      count: buckets[weeksAgo].count,
      unread: buckets[weeksAgo].unread,
    })),
    rows: WEEKLY_KINDS
      .map((kind) => {
        const entry = kinds.get(kind)
          ?? { count28d: 0, prior28d: 0, unread28d: 0 };
        return {
          kind,
          ...entry,
          direction: directionOf(entry.count28d, entry.prior28d),
        };
      })
      .filter((row) => row.count28d + row.prior28d > 0)
      .sort((a, b) => b.count28d - a.count28d
        || b.prior28d - a.prior28d),
    total28d,
    prior28d,
    unread28d,
    actors28d: actors.size,
    direction: directionOf(total28d, prior28d),
    quiet: total28d === 0,
  };
}

// --- Admin aggregates ----------------------------------------------------

export type Batch81AdminMetrics = {
  hashtagAuthorRankPairs30d: number | null;
  hashtagAuthorRankPosts30d: number | null;
  hashtagAuthorRankAuthors30d: number | null;
  challengeRegionTrendJoins28d: number | null;
  challengeRegionTrendPrior28d: number | null;
  challengeRegionTrendKinds28d: number | null;
  attendeeFollowTrendLinks28d: number | null;
  attendeeFollowTrendPrior28d: number | null;
  attendeeFollowTrendMeetups28d: number | null;
  memberRegionTrendJoins28d: number | null;
  memberRegionTrendPrior28d: number | null;
  memberRegionTrendKinds28d: number | null;
  checkinWeeklyRankCheckins7d: number | null;
  checkinWeeklyRankPrior7d: number | null;
  checkinWeeklyRankMembers7d: number | null;
  notificationWeeklyTrend28d: number | null;
  notificationWeeklyTrendPrior28d: number | null;
  notificationWeeklyTrendUnread28d: number | null;
};

export const BATCH81_ADMIN_UNAVAILABLE: Batch81AdminMetrics = {
  hashtagAuthorRankPairs30d: null,
  hashtagAuthorRankPosts30d: null,
  hashtagAuthorRankAuthors30d: null,
  challengeRegionTrendJoins28d: null,
  challengeRegionTrendPrior28d: null,
  challengeRegionTrendKinds28d: null,
  attendeeFollowTrendLinks28d: null,
  attendeeFollowTrendPrior28d: null,
  attendeeFollowTrendMeetups28d: null,
  memberRegionTrendJoins28d: null,
  memberRegionTrendPrior28d: null,
  memberRegionTrendKinds28d: null,
  checkinWeeklyRankCheckins7d: null,
  checkinWeeklyRankPrior7d: null,
  checkinWeeklyRankMembers7d: null,
  notificationWeeklyTrend28d: null,
  notificationWeeklyTrendPrior28d: null,
  notificationWeeklyTrendUnread28d: null,
};

export function summarizeBatch81AdminMetrics(input: {
  posts: {
    id: string; userId: string; body: string;
    createdAt: string; scheduledAt?: string | null;
  }[] | null;
  postBodyKnown: boolean;
  challenges: { id: string; seed?: boolean }[] | null;
  participants: {
    challengeId: string; userId: string; joinedAt: string;
  }[] | null;
  participantDateKnown: boolean;
  profiles: {
    id: string; city: string; visibility?: string | null;
  }[] | null;
  profileCityKnown: boolean;
  rsvps: { eventId: string; userId: string; status: string }[] | null;
  follows: {
    followerId: string; followedId: string;
    status: string; createdAt: string;
  }[] | null;
  followDateKnown: boolean;
  members: {
    communityId: string; userId: string; status: string;
    joinedAt: string;
  }[] | null;
  memberDateKnown: boolean;
  checkins: {
    id: string; challengeId: string; userId: string;
    createdAt: string; reviewStatus?: string;
  }[] | null;
  notifications: {
    id: string; userId: string; type: string;
    read: boolean; createdAt: string;
  }[] | null;
  now?: Date;
}): Batch81AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch81AdminMetrics = { ...BATCH81_ADMIN_UNAVAILABLE };

  if (input.posts !== null && input.postBodyKnown) {
    const summary = summarizeHashtagAuthorRank({
      posts: input.posts.map((post) => ({
        id: post.id, authorId: post.userId, displayName: '',
        username: '', body: post.body, createdAt: post.createdAt,
        likeCount: 0, commentCount: 0, mine: false, sample: false,
        scheduledAt: post.scheduledAt ?? null,
      })),
      now,
    });
    metrics.hashtagAuthorRankPairs30d = summary.pairs;
    metrics.hashtagAuthorRankPosts30d = summary.taggedPosts;
    metrics.hashtagAuthorRankAuthors30d = summary.authors;
  }

  const cityByUser = new Map<string, string>();
  if (input.profiles !== null && input.profileCityKnown) {
    for (const profile of input.profiles) {
      if (!profile.id || profile.visibility === 'private') continue;
      const city = (profile.city ?? '').trim();
      if (city) cityByUser.set(profile.id, norm(city));
    }
  }

  if (input.challenges !== null && input.participants !== null
    && input.participantDateKnown && input.profiles !== null
    && input.profileCityKnown) {
    const summary = summarizeChallengeRegionTrend({
      challenges: input.challenges.map((challenge) => ({
        id: challenge.id, title: '', seed: challenge.seed,
      })),
      participants: input.participants,
      cities: Object.fromEntries(cityByUser),
      now,
    });
    metrics.challengeRegionTrendJoins28d = summary.joins28d;
    metrics.challengeRegionTrendPrior28d = summary.joinsPrior28d;
    metrics.challengeRegionTrendKinds28d = summary.kinds;
  }

  if (input.rsvps !== null && input.follows !== null
    && input.followDateKnown) {
    const eventsByUser = new Map<string, Set<string>>();
    for (const rsvp of input.rsvps) {
      if (rsvp.status !== 'going' || !rsvp.eventId || !rsvp.userId) {
        continue;
      }
      const set = eventsByUser.get(rsvp.userId) ?? new Set<string>();
      set.add(rsvp.eventId);
      eventsByUser.set(rsvp.userId, set);
    }
    const seen = new Set<string>();
    const meetups = new Set<string>();
    let linksRecent = 0;
    let linksPrior = 0;
    for (const follow of input.follows) {
      if (follow.status !== 'active'
        || follow.followerId === follow.followedId) continue;
      const key = `${follow.followerId}->${follow.followedId}`;
      if (seen.has(key)) continue;
      const shared = [...(eventsByUser.get(follow.followerId) ?? [])]
        .filter((eventId) => eventsByUser
          .get(follow.followedId)?.has(eventId));
      if (shared.length === 0) continue;
      const time = timeOf(follow.createdAt);
      if (!Number.isFinite(time) || time > now.getTime()) continue;
      if (inWindow(time, now, 28)) {
        seen.add(key);
        linksRecent += 1;
        for (const eventId of shared) meetups.add(eventId);
      } else if (inWindow(time, now, 56)) {
        seen.add(key);
        linksPrior += 1;
      }
    }
    metrics.attendeeFollowTrendLinks28d = linksRecent;
    metrics.attendeeFollowTrendPrior28d = linksPrior;
    metrics.attendeeFollowTrendMeetups28d = meetups.size;
  }

  if (input.members !== null && input.memberDateKnown
    && input.profiles !== null && input.profileCityKnown) {
    const seen = new Set<string>();
    const kinds = new Set<string>();
    let joins28d = 0;
    let joinsPrior28d = 0;
    for (const member of input.members) {
      if (member.status !== 'active' || !member.communityId
        || !member.userId) continue;
      const key = `${member.communityId}:${member.userId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const city = cityByUser.get(member.userId);
      if (!city) continue;
      const time = timeOf(member.joinedAt);
      if (!Number.isFinite(time) || time > now.getTime()) continue;
      if (inWindow(time, now, 28)) {
        joins28d += 1;
        kinds.add(city);
      } else if (inWindow(time, now, 56)) {
        joinsPrior28d += 1;
      }
    }
    metrics.memberRegionTrendJoins28d = joins28d;
    metrics.memberRegionTrendPrior28d = joinsPrior28d;
    metrics.memberRegionTrendKinds28d = kinds.size;
  }

  if (input.checkins !== null) {
    const seen = new Set<string>();
    const members = new Set<string>();
    let checkins7d = 0;
    let checkinsPrior7d = 0;
    for (const checkin of input.checkins) {
      if (!checkin.id || seen.has(checkin.id)
        || checkin.reviewStatus === 'rejected') continue;
      const time = timeOf(checkin.createdAt);
      if (!Number.isFinite(time) || time > now.getTime()) continue;
      if (inWindow(time, now, 7)) {
        seen.add(checkin.id);
        checkins7d += 1;
        if (checkin.userId) members.add(checkin.userId);
      } else if (inWindow(time, now, 14)) {
        seen.add(checkin.id);
        checkinsPrior7d += 1;
      }
    }
    metrics.checkinWeeklyRankCheckins7d = checkins7d;
    metrics.checkinWeeklyRankPrior7d = checkinsPrior7d;
    metrics.checkinWeeklyRankMembers7d = members.size;
  }

  if (input.notifications !== null) {
    const summary = summarizeNotificationWeeklyTrend({
      notifications: input.notifications.map((item) => ({
        id: item.id, type: item.type, actorId: null,
        read: item.read, createdAt: item.createdAt,
      })),
      now,
    });
    metrics.notificationWeeklyTrend28d = summary.total28d;
    metrics.notificationWeeklyTrendPrior28d = summary.prior28d;
    metrics.notificationWeeklyTrendUnread28d = summary.unread28d;
  }

  return metrics;
}
