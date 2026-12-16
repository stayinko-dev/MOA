import { extractHashtags } from '../feed/composeTools';

/**
 * Batch unit 87, six units in one PR, no migration:
 * 1. i18n chunk split: batch-unit copy moved out of
 *    en.ts/ko.ts into Early/Mid/Late parts per locale so
 *    no dictionary chunk nears the bundle ceiling. (No
 *    admin metric: it is a build change, not user data.)
 * 2. Feed comment hashtag summary: hashtags on posts of
 *    the last 30 days ranked by the comments those posts
 *    carry. Comment counts are cumulative on each post,
 *    so the window is by post date, stated in the panel.
 *    Sample, scheduled and internal marker tags excluded.
 * 3. Explore challenge topic x region ranking: declared
 *    cities ranked by check-ins of the last 28 days per
 *    challenge topic, with the prior 28 days rank.
 *    Private or undeclared cities stay unknown; rejected
 *    check-ins and seed challenges never count.
 * 4. Meetup attendee follow ranking: attendees ranked by
 *    my own connection to them (mutual, then following,
 *    then follower), then shared interests. Other
 *    members' follow graphs are never read.
 * 5. Group member region rank trend: declared cities
 *    ranked by members who joined in the last 28 days
 *    with the earlier cohort rank. Private profiles
 *    stay unknown; announcements never count as activity.
 * 6. My group weekly trend: meetups and board posts in
 *    my groups over the last four weeks against the
 *    prior 28 days. Seed and archived groups excluded.
 * Admin aggregates are counts only; a null input keeps
 * its metrics null instead of a fake 0. Names, titles,
 * topics, tags, city names and bodies are never reported.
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

// --- 2. Feed comment hashtag summary ------------------------------------

export type ChRow = {
  tag: string;
  comments: number;
  posts: number;
  authors: number;
  recent7dComments: number;
  avgComments: number;
  sharePercent: number;
  latestPostId: string;
};

export type Ch = {
  rows: ChRow[];
  taggedPosts: number;
  untaggedPosts: number;
  comments: number;
  kinds: number;
  authors: number;
  quiet: boolean;
};

export function summarizeCh(input: {
  posts: {
    id: string; authorId: string; body: string; createdAt: string;
    commentCount: number; sample?: boolean;
    scheduledAt?: string | null;
  }[];
  now?: Date;
}): Ch {
  const now = input.now ?? new Date();
  type Entry = {
    tag: string; comments: number; posts: number;
    authorIds: Set<string>; recent7dComments: number;
    latestPostId: string; latestAt: number;
  };
  const byTag = new Map<string, Entry>();
  const authors = new Set<string>();
  let taggedPosts = 0;
  let untaggedPosts = 0;
  let comments = 0;
  for (const post of input.posts) {
    if (post.sample || post.scheduledAt) continue;
    const created = timeOf(post.createdAt);
    if (!inPastWindow(created, now, 30)) continue;
    const tags = extractHashtags(post.body ?? '')
      .filter((tag) => !norm(tag).startsWith('moa'));
    if (tags.length === 0) {
      untaggedPosts += 1;
      continue;
    }
    taggedPosts += 1;
    const count = Math.max(0, post.commentCount ?? 0);
    comments += count;
    if (post.authorId) authors.add(post.authorId);
    for (const rawTag of tags) {
      const key = norm(rawTag);
      const entry = byTag.get(key) ?? {
        tag: rawTag, comments: 0, posts: 0,
        authorIds: new Set<string>(), recent7dComments: 0,
        latestPostId: '', latestAt: 0,
      };
      entry.comments += count;
      entry.posts += 1;
      if (post.authorId) entry.authorIds.add(post.authorId);
      if (inPastWindow(created, now, 7)) {
        entry.recent7dComments += count;
      }
      if (created >= entry.latestAt) {
        entry.latestAt = created;
        entry.latestPostId = post.id;
      }
      byTag.set(key, entry);
    }
  }
  const rows = [...byTag.values()]
    .sort((a, b) => b.comments - a.comments
      || b.posts - a.posts
      || a.tag.localeCompare(b.tag))
    .slice(0, 5)
    .map((entry): ChRow => ({
      tag: entry.tag,
      comments: entry.comments,
      posts: entry.posts,
      authors: entry.authorIds.size,
      recent7dComments: entry.recent7dComments,
      avgComments: entry.posts === 0 ? 0
        : Math.round((entry.comments / entry.posts) * 10) / 10,
      sharePercent: share(entry.comments, comments),
      latestPostId: entry.latestPostId,
    }));
  return {
    rows,
    taggedPosts,
    untaggedPosts,
    comments,
    kinds: byTag.size,
    authors: authors.size,
    quiet: taggedPosts === 0,
  };
}

// --- 3. Explore challenge topic x region ranking ------------------------

export type CtrRow = {
  topic: string;
  region: string;
  checkins: number;
  priorScore: number;
  members: number;
  challenges: number;
  sharePercent: number;
  mine: boolean;
  representativeChallengeId: string;
  representativeTitle: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
};

export type Ctr = {
  rows: CtrRow[];
  checkins: number;
  priorCheckins: number;
  pairs: number;
  unknown: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeCtr(input: {
  challenges: {
    id: string; title: string; topic: string; seed?: boolean;
  }[];
  checkins: {
    challengeId: string; userId: string; createdAt: string;
    reviewStatus?: string | null;
  }[];
  /** Declared city per member; private profiles are absent
   *  or empty here and stay unknown. */
  cities: Record<string, string>;
  myCity?: string;
  now?: Date;
}): Ctr {
  const now = input.now ?? new Date();
  const challengeById = new Map(
    input.challenges.filter((c) => c.id && !c.seed)
      .map((c) => [c.id, c]));
  const myCity = norm(input.myCity ?? '');
  type Entry = {
    topic: string; region: string; checkins: number;
    priorScore: number; memberIds: Set<string>;
    challengeIds: Set<string>; mine: boolean;
    representativeChallengeId: string;
    representativeTitle: string; representativeCheckins: number;
  };
  const byPair = new Map<string, Entry>();
  const perChallenge = new Map<string, number>();
  let checkins = 0;
  let priorCheckins = 0;
  let unknown = 0;
  for (const checkin of input.checkins) {
    if (checkin.reviewStatus === 'rejected') continue;
    const challenge = challengeById.get(checkin.challengeId);
    if (!challenge) continue;
    const created = timeOf(checkin.createdAt);
    const recent = inPastWindow(created, now, 28);
    const prior = inPriorWindow(created, now, 28, 56);
    if (!recent && !prior) continue;
    const topic = norm(challenge.topic);
    const region = (input.cities[checkin.userId] ?? '').trim();
    if (!topic || !region) {
      if (recent) unknown += 1;
      continue;
    }
    const key = `${topic}|${norm(region)}`;
    const entry = byPair.get(key) ?? {
      topic, region, checkins: 0, priorScore: 0,
      memberIds: new Set<string>(), challengeIds: new Set<string>(),
      mine: myCity !== '' && norm(region) === myCity,
      representativeChallengeId: '', representativeTitle: '',
      representativeCheckins: 0,
    };
    if (recent) {
      entry.checkins += 1;
      checkins += 1;
      if (checkin.userId) entry.memberIds.add(checkin.userId);
      entry.challengeIds.add(challenge.id);
      const own = (perChallenge.get(`${key}|${challenge.id}`) ?? 0) + 1;
      perChallenge.set(`${key}|${challenge.id}`, own);
      if (own > entry.representativeCheckins) {
        entry.representativeCheckins = own;
        entry.representativeChallengeId = challenge.id;
        entry.representativeTitle = challenge.title;
      }
    } else {
      entry.priorScore += 1;
      priorCheckins += 1;
    }
    byPair.set(key, entry);
  }
  const ranked = rankRows(
    [...byPair.values()],
    (row) => row.checkins,
    (row) => `${row.topic}|${norm(row.region)}`,
  );
  return {
    rows: ranked.map((row): CtrRow => ({
      topic: row.topic,
      region: row.region,
      checkins: row.checkins,
      priorScore: row.priorScore,
      members: row.memberIds.size,
      challenges: row.challengeIds.size,
      sharePercent: share(row.checkins, checkins),
      mine: row.mine,
      representativeChallengeId: row.representativeChallengeId,
      representativeTitle: row.representativeTitle,
      rank: row.rank,
      priorRank: row.priorRank,
      movement: row.movement,
    })),
    checkins,
    priorCheckins,
    pairs: byPair.size,
    unknown,
    direction: directionOf(checkins, priorCheckins),
    quiet: checkins === 0,
  };
}

// --- 4. Meetup attendee follow ranking ----------------------------------

export type AfrTier = 'mutual' | 'following' | 'follower' | 'none';

export type AfrRow = {
  userId: string;
  displayName: string;
  username: string;
  tier: AfrTier;
  sharedInterests: string[];
  recentLink: boolean;
  rank: number;
};

export type Afr = {
  rows: AfrRow[];
  attendees: number;
  connected: number;
  mutual: number;
  followingOnly: number;
  followerOnly: number;
  sharePercent: number;
  newLinks28d: number;
  quiet: boolean;
};

export function summarizeAfr(input: {
  attendees: {
    userId: string; displayName: string; username: string;
    interests?: string[];
  }[];
  myUserId: string | null;
  myInterests?: string[];
  /** Only links between me and these attendees; null when
   *  the follow rows could not be read. */
  links: {
    followerId: string; followedId: string; status: string;
    createdAt: string;
  }[] | null;
  now?: Date;
}): Afr {
  const now = input.now ?? new Date();
  const empty: Afr = {
    rows: [], attendees: 0, connected: 0, mutual: 0,
    followingOnly: 0, followerOnly: 0, sharePercent: 0,
    newLinks28d: 0, quiet: true,
  };
  if (!input.myUserId || input.links === null) return empty;
  const myInterests = new Set(
    (input.myInterests ?? []).map(norm).filter(Boolean));
  const outgoing = new Map<string, string>();
  const incoming = new Map<string, string>();
  for (const link of input.links) {
    if (link.status !== 'active') continue;
    if (link.followerId === input.myUserId) {
      outgoing.set(link.followedId, link.createdAt);
    }
    if (link.followedId === input.myUserId) {
      incoming.set(link.followerId, link.createdAt);
    }
  }
  const seen = new Set<string>();
  type Entry = Omit<AfrRow, 'rank'> & {
    tierScore: number; latestLinkAt: number;
  };
  const entries: Entry[] = [];
  let mutual = 0;
  let followingOnly = 0;
  let followerOnly = 0;
  let newLinks28d = 0;
  for (const attendee of input.attendees) {
    if (!attendee.userId || attendee.userId === input.myUserId
      || seen.has(attendee.userId)) continue;
    seen.add(attendee.userId);
    const out = outgoing.get(attendee.userId);
    const inc = incoming.get(attendee.userId);
    const tier: AfrTier = out && inc ? 'mutual'
      : out ? 'following' : inc ? 'follower' : 'none';
    if (tier === 'mutual') mutual += 1;
    else if (tier === 'following') followingOnly += 1;
    else if (tier === 'follower') followerOnly += 1;
    const linkTimes = [out, inc]
      .map((value) => (value ? timeOf(value) : NaN))
      .filter(Number.isFinite);
    const latestLinkAt = linkTimes.length
      ? Math.max(...linkTimes) : 0;
    const recentLink = latestLinkAt > 0
      && inPastWindow(latestLinkAt, now, 28);
    if (recentLink) newLinks28d += 1;
    const sharedInterests = [...new Set(
      (attendee.interests ?? []).map(norm).filter(Boolean))]
      .filter((interest) => myInterests.has(interest));
    entries.push({
      userId: attendee.userId,
      displayName: attendee.displayName,
      username: attendee.username,
      tier,
      sharedInterests,
      recentLink,
      tierScore: tier === 'mutual' ? 3
        : tier === 'following' ? 2 : tier === 'follower' ? 1 : 0,
      latestLinkAt,
    });
  }
  const connected = mutual + followingOnly + followerOnly;
  const sorted = entries
    .filter((entry) => entry.tierScore > 0)
    .sort((a, b) => b.tierScore - a.tierScore
      || b.sharedInterests.length - a.sharedInterests.length
      || b.latestLinkAt - a.latestLinkAt
      || a.userId.localeCompare(b.userId));
  const ranks = tiedRanks(
    sorted,
    (entry) => entry.tierScore * 100 + entry.sharedInterests.length,
  );
  return {
    rows: sorted.slice(0, 5).map((entry): AfrRow => ({
      userId: entry.userId,
      displayName: entry.displayName,
      username: entry.username,
      tier: entry.tier,
      sharedInterests: entry.sharedInterests,
      recentLink: entry.recentLink,
      rank: ranks.get(entry) ?? 0,
    })),
    attendees: seen.size,
    connected,
    mutual,
    followingOnly,
    followerOnly,
    sharePercent: share(connected, seen.size),
    newLinks28d,
    quiet: seen.size === 0 || connected === 0,
  };
}

// --- 5. Group member region rank trend ----------------------------------

export type MrrRow = {
  region: string;
  recentMembers: number;
  priorScore: number;
  recentSharePercent: number;
  earlierSharePercent: number;
  activeAuthors28d: number;
  mine: boolean;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
};

export type Mrr = {
  rows: MrrRow[];
  recentMembers: number;
  earlierMembers: number;
  kinds: number;
  unknown: number;
  unknownJoinDate: number;
  quiet: boolean;
};

export function summarizeMrr(input: {
  members: {
    userId: string; status: string; joinedAt?: string | null;
    city?: string; visibility?: string | null; mine?: boolean;
  }[];
  posts: {
    id: string; userId: string; createdAt: string; kind?: string;
  }[];
  now?: Date;
}): Mrr {
  const now = input.now ?? new Date();
  const activeAuthors = new Set<string>();
  for (const post of input.posts) {
    if (post.kind === 'announcement') continue;
    if (inPastWindow(timeOf(post.createdAt), now, 28)
      && post.userId) activeAuthors.add(post.userId);
  }
  type Entry = {
    region: string; recent: Set<string>; earlier: Set<string>;
    active: Set<string>; mine: boolean;
  };
  const byRegion = new Map<string, Entry>();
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
    const region = member.visibility === 'private' && !member.mine
      ? '' : (member.city ?? '').trim();
    if (!region) {
      unknown += 1;
      continue;
    }
    if (recent) knownRecent += 1;
    else knownEarlier += 1;
    const key = norm(region);
    const entry = byRegion.get(key) ?? {
      region, recent: new Set<string>(), earlier: new Set<string>(),
      active: new Set<string>(), mine: false,
    };
    (recent ? entry.recent : entry.earlier).add(member.userId);
    if (activeAuthors.has(member.userId)) entry.active.add(member.userId);
    if (member.mine) entry.mine = true;
    byRegion.set(key, entry);
  }
  const base = [...byRegion.values()].map((entry) => ({
    region: entry.region,
    recentMembers: entry.recent.size,
    priorScore: entry.earlier.size,
    recentSharePercent: share(entry.recent.size, knownRecent),
    earlierSharePercent: share(entry.earlier.size, knownEarlier),
    activeAuthors28d: entry.active.size,
    mine: entry.mine,
  }));
  const ranked = rankRows(
    base, (row) => row.recentMembers, (row) => norm(row.region));
  return {
    rows: ranked.map((row): MrrRow => ({
      region: row.region,
      recentMembers: row.recentMembers,
      priorScore: row.priorScore,
      recentSharePercent: row.recentSharePercent,
      earlierSharePercent: row.earlierSharePercent,
      activeAuthors28d: row.activeAuthors28d,
      mine: row.mine,
      rank: row.rank,
      priorRank: row.priorRank,
      movement: row.movement,
    })),
    recentMembers,
    earlierMembers,
    kinds: byRegion.size,
    unknown,
    unknownJoinDate,
    quiet: knownRecent === 0,
  };
}

// --- 6. My group weekly trend -------------------------------------------

export type MgwWeekLabel = 'w3' | 'w2' | 'w1' | 'w0';

const WEEK_LABELS: MgwWeekLabel[] = ['w3', 'w2', 'w1', 'w0'];

export type Mgw = {
  weeks: {
    label: MgwWeekLabel; meetups: number; boardPosts: number;
    activeGroups: number;
  }[];
  rows: {
    id: string; name: string; topic: string;
    meetups28d: number; boardPosts28d: number;
  }[];
  meetups28d: number;
  priorMeetups28d: number;
  boardPosts28d: number;
  priorBoardPosts28d: number;
  activeGroups28d: number;
  myGoing28d: number;
  myHosting28d: number;
  next7dMeetups: number;
  bestWeek: MgwWeekLabel | '';
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeMgw(input: {
  groups: {
    id: string; name: string; topic: string; status: string;
    seed?: boolean;
  }[];
  meetups: {
    id: string; communityId: string; startsAt: string;
    myStatus?: string; hosting?: boolean; seed?: boolean;
  }[];
  boardPosts: {
    id: string; communityId: string; createdAt: string;
    kind?: string; mine?: boolean;
  }[];
  now?: Date;
}): Mgw {
  const now = input.now ?? new Date();
  const groupById = new Map(
    input.groups
      .filter((g) => g.id && !g.seed && g.status !== 'archived')
      .map((g) => [g.id, g]));
  const weeks = WEEK_LABELS.map((label) => ({
    label, meetups: 0, boardPosts: 0,
    groupIds: new Set<string>(),
  }));
  const perGroup = new Map<string, {
    meetups28d: number; boardPosts28d: number;
  }>();
  const activeGroups = new Set<string>();
  let meetups28d = 0;
  let priorMeetups28d = 0;
  let boardPosts28d = 0;
  let priorBoardPosts28d = 0;
  let myGoing28d = 0;
  let myHosting28d = 0;
  let next7dMeetups = 0;
  const bucketOf = (time: number): number => {
    const ageDays = (now.getTime() - time) / DAY_MS;
    if (ageDays < 0 || ageDays > 28) return -1;
    return Math.min(3, 3 - Math.floor(ageDays / 7));
  };
  const groupEntry = (id: string) => {
    const entry = perGroup.get(id)
      ?? { meetups28d: 0, boardPosts28d: 0 };
    perGroup.set(id, entry);
    return entry;
  };
  for (const meetup of input.meetups) {
    if (meetup.seed || !groupById.has(meetup.communityId)) continue;
    const starts = timeOf(meetup.startsAt);
    if (!Number.isFinite(starts)) continue;
    if (starts > now.getTime()
      && starts <= now.getTime() + 7 * DAY_MS) {
      next7dMeetups += 1;
      continue;
    }
    if (inPastWindow(starts, now, 28)) {
      meetups28d += 1;
      activeGroups.add(meetup.communityId);
      groupEntry(meetup.communityId).meetups28d += 1;
      if (meetup.myStatus === 'going') myGoing28d += 1;
      if (meetup.hosting) myHosting28d += 1;
      const bucket = bucketOf(starts);
      if (bucket >= 0) {
        weeks[bucket].meetups += 1;
        weeks[bucket].groupIds.add(meetup.communityId);
      }
    } else if (inPriorWindow(starts, now, 28, 56)) {
      priorMeetups28d += 1;
    }
  }
  for (const post of input.boardPosts) {
    if (post.kind === 'announcement'
      || !groupById.has(post.communityId)) continue;
    const created = timeOf(post.createdAt);
    if (inPastWindow(created, now, 28)) {
      boardPosts28d += 1;
      activeGroups.add(post.communityId);
      groupEntry(post.communityId).boardPosts28d += 1;
      const bucket = bucketOf(created);
      if (bucket >= 0) {
        weeks[bucket].boardPosts += 1;
        weeks[bucket].groupIds.add(post.communityId);
      }
    } else if (inPriorWindow(created, now, 28, 56)) {
      priorBoardPosts28d += 1;
    }
  }
  const activity = meetups28d + boardPosts28d;
  const priorActivity = priorMeetups28d + priorBoardPosts28d;
  let bestWeek: MgwWeekLabel | '' = '';
  let bestScore = 0;
  for (const week of weeks) {
    const score = week.meetups + week.boardPosts;
    if (score > bestScore) {
      bestScore = score;
      bestWeek = week.label;
    }
  }
  return {
    weeks: weeks.map((week) => ({
      label: week.label,
      meetups: week.meetups,
      boardPosts: week.boardPosts,
      activeGroups: week.groupIds.size,
    })),
    rows: [...perGroup.entries()]
      .map(([id, entry]) => {
        const group = groupById.get(id);
        return {
          id,
          name: group?.name ?? '',
          topic: group?.topic ?? '',
          meetups28d: entry.meetups28d,
          boardPosts28d: entry.boardPosts28d,
        };
      })
      .sort((a, b) => (b.meetups28d + b.boardPosts28d)
        - (a.meetups28d + a.boardPosts28d)
        || a.name.localeCompare(b.name))
      .slice(0, 5),
    meetups28d,
    priorMeetups28d,
    boardPosts28d,
    priorBoardPosts28d,
    activeGroups28d: activeGroups.size,
    myGoing28d,
    myHosting28d,
    next7dMeetups,
    bestWeek,
    direction: directionOf(activity, priorActivity),
    quiet: groupById.size === 0
      || (activity === 0 && priorActivity === 0
        && next7dMeetups === 0),
  };
}

// --- Admin aggregates ----------------------------------------------------

export type Batch87AdminMetrics = {
  chComments30d: number | null;
  chPosts30d: number | null;
  chTags30d: number | null;
  ctrCheckins28d: number | null;
  ctrPrior28d: number | null;
  ctrPairs28d: number | null;
  afrPairsActive: number | null;
  afrMembersActive: number | null;
  afrMeetupsUpcoming: number | null;
  mrrRecent28d: number | null;
  mrrEarlier: number | null;
  mrrKinds: number | null;
  mgwMeetups28d: number | null;
  mgwBoardPosts28d: number | null;
  mgwActiveGroups28d: number | null;
};

export const BATCH87_ADMIN_UNAVAILABLE: Batch87AdminMetrics = {
  chComments30d: null, chPosts30d: null, chTags30d: null,
  ctrCheckins28d: null, ctrPrior28d: null, ctrPairs28d: null,
  afrPairsActive: null, afrMembersActive: null,
  afrMeetupsUpcoming: null,
  mrrRecent28d: null, mrrEarlier: null, mrrKinds: null,
  mgwMeetups28d: null, mgwBoardPosts28d: null,
  mgwActiveGroups28d: null,
};

export function summarizeBatch87AdminMetrics(input: {
  posts: {
    id: string; userId: string; body: string; createdAt: string;
  }[] | null;
  comments: { postId: string }[] | null;
  challenges: {
    id: string; topic: string; seed?: boolean;
  }[] | null;
  challengeTopicKnown: boolean;
  checkins: {
    challengeId: string; userId: string; createdAt: string;
    reviewStatus?: string | null;
  }[] | null;
  profiles: {
    id: string; city: string; visibility?: string | null;
  }[] | null;
  profileCityKnown: boolean;
  follows: {
    followerId: string; followedId: string; status: string;
  }[] | null;
  rsvps: {
    eventId: string; userId: string; status: string;
  }[] | null;
  events: {
    id: string; communityId: string; startsAt: string;
    seed?: boolean;
  }[] | null;
  members: {
    communityId: string; userId: string; status: string;
    joinedAt: string; city: string;
    visibility?: string | null;
  }[] | null;
  memberCityKnown: boolean;
  groups: {
    id: string; status: string; seed?: boolean;
  }[] | null;
  boardPosts: {
    communityId: string; createdAt: string; kind?: string;
  }[] | null;
  boardKindKnown: boolean;
  now?: Date;
}): Batch87AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch87AdminMetrics = { ...BATCH87_ADMIN_UNAVAILABLE };

  if (input.posts && input.comments) {
    const commentCount = new Map<string, number>();
    for (const comment of input.comments) {
      commentCount.set(comment.postId,
        (commentCount.get(comment.postId) ?? 0) + 1);
    }
    const summary = summarizeCh({
      posts: input.posts.map((post) => ({
        id: post.id,
        authorId: post.userId,
        body: post.body,
        createdAt: post.createdAt,
        commentCount: commentCount.get(post.id) ?? 0,
      })),
      now,
    });
    metrics.chComments30d = summary.comments;
    metrics.chPosts30d = summary.taggedPosts;
    metrics.chTags30d = summary.kinds;
  }

  if (input.challenges && input.checkins && input.profiles
    && input.challengeTopicKnown && input.profileCityKnown) {
    const cities: Record<string, string> = {};
    for (const profile of input.profiles) {
      if (profile.visibility === 'private') continue;
      if (profile.city) cities[profile.id] = profile.city;
    }
    const summary = summarizeCtr({
      challenges: input.challenges.map((challenge) => ({
        id: challenge.id, title: '', topic: challenge.topic,
        seed: challenge.seed,
      })),
      checkins: input.checkins,
      cities,
      now,
    });
    metrics.ctrCheckins28d = summary.checkins;
    metrics.ctrPrior28d = summary.priorCheckins;
    metrics.ctrPairs28d = summary.pairs;
  }

  if (input.follows && input.rsvps && input.events) {
    const upcoming = new Set(
      input.events
        .filter((event) => !event.seed
          && timeOf(event.startsAt) > now.getTime())
        .map((event) => event.id));
    const goingByEvent = new Map<string, Set<string>>();
    for (const rsvp of input.rsvps) {
      if (rsvp.status !== 'going' || !upcoming.has(rsvp.eventId)) {
        continue;
      }
      const set = goingByEvent.get(rsvp.eventId) ?? new Set<string>();
      set.add(rsvp.userId);
      goingByEvent.set(rsvp.eventId, set);
    }
    const followPairs = new Set<string>();
    for (const follow of input.follows) {
      if (follow.status !== 'active') continue;
      followPairs.add(`${follow.followerId}|${follow.followedId}`);
    }
    let pairs = 0;
    const members = new Set<string>();
    const meetups = new Set<string>();
    for (const [eventId, going] of goingByEvent) {
      for (const a of going) {
        for (const b of going) {
          if (a >= b) continue;
          if (followPairs.has(`${a}|${b}`)
            || followPairs.has(`${b}|${a}`)) {
            pairs += 1;
            members.add(a);
            members.add(b);
            meetups.add(eventId);
          }
        }
      }
    }
    metrics.afrPairsActive = pairs;
    metrics.afrMembersActive = members.size;
    metrics.afrMeetupsUpcoming = meetups.size;
  }

  if (input.members && input.memberCityKnown) {
    const summary = summarizeMrr({
      members: input.members.map((member) => ({
        userId: `${member.communityId}:${member.userId}`,
        status: member.status,
        joinedAt: member.joinedAt,
        city: member.city,
        visibility: member.visibility,
      })),
      posts: [],
      now,
    });
    metrics.mrrRecent28d = summary.recentMembers;
    metrics.mrrEarlier = summary.earlierMembers;
    metrics.mrrKinds = summary.kinds;
  }

  if (input.groups && input.events && input.boardPosts
    && input.boardKindKnown) {
    const summary = summarizeMgw({
      groups: input.groups.map((group) => ({
        id: group.id, name: '', topic: '',
        status: group.status, seed: group.seed,
      })),
      meetups: input.events.map((event) => ({
        id: event.id, communityId: event.communityId,
        startsAt: event.startsAt, seed: event.seed,
      })),
      boardPosts: input.boardPosts.map((post, index) => ({
        id: String(index), communityId: post.communityId,
        createdAt: post.createdAt, kind: post.kind,
      })),
      now,
    });
    metrics.mgwMeetups28d = summary.meetups28d;
    metrics.mgwBoardPosts28d = summary.boardPosts28d;
    metrics.mgwActiveGroups28d = summary.activeGroups28d;
  }

  return metrics;
}
