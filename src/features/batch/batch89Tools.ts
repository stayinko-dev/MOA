import { extractHashtags } from '../feed/composeTools';
import { regionOfLocation } from '../explore/exploreBrowse';

/**
 * Batch unit 89, six units in one PR, no migration:
 * 1. Feed hashtag comment ranking: hashtags on posts of
 *    the last 14 days ranked by the comments those posts
 *    carry, against posts of the prior 14 days. Comment
 *    counts are cumulative on each post, so the window
 *    is by post date, stated in the panel. Sample,
 *    scheduled and internal marker tags excluded.
 * 2. Explore meetup topic x region rank trend: topic and
 *    region pairs ranked by going + waitlist demand for
 *    meetups in the next 28 days, with the following
 *    28 days rank as the movement base. It is scheduled
 *    supply, not search demand. Sample and seed meetups
 *    never count; meetups without a readable topic or
 *    place stay unplaced.
 * 3. Meetup attendee interest follow summary: declared
 *    interests of attendees with how many of each group
 *    I am connected to (mutual / following / follower).
 *    Only my own links are read; other members' follow
 *    graphs are never shown. Undeclared interests stay
 *    unknown, never guessed.
 * 4. Group member interest follow summary: the same for
 *    active group members. Private profiles stay
 *    unknown even when a row was readable.
 * 5. Challenge participant region follow summary:
 *    declared cities of participants with my connection
 *    counts per city. Private or undeclared cities stay
 *    unknown; only my own links are read.
 * 6. My message weekly trend: conversations by their
 *    last message over the last four weeks against the
 *    prior 28 days. This is last-message activity, not
 *    a message count, stated in the panel; bodies are
 *    never read.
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

// --- 1. Feed hashtag comment ranking -------------------------------------

export type HcrRow = {
  tag: string;
  comments: number;
  priorScore: number;
  posts: number;
  authors: number;
  sharePercent: number;
  latestPostId: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
};

export type Hcr = {
  rows: HcrRow[];
  comments14d: number;
  prior14d: number;
  taggedPosts14d: number;
  untaggedPosts14d: number;
  kinds: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeHcr(input: {
  posts: {
    id: string; authorId: string; body: string; createdAt: string;
    commentCount: number; sample?: boolean;
    scheduledAt?: string | null;
  }[];
  now?: Date;
}): Hcr {
  const now = input.now ?? new Date();
  type Entry = {
    tag: string; comments: number; priorScore: number;
    posts: number; authorIds: Set<string>;
    latestPostId: string; latestAt: number;
  };
  const byTag = new Map<string, Entry>();
  const seen = new Set<string>();
  let comments14d = 0;
  let prior14d = 0;
  let taggedPosts14d = 0;
  let untaggedPosts14d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.sample
      || post.scheduledAt) continue;
    const created = timeOf(post.createdAt);
    const recent = inPastWindow(created, now, 14);
    const prior = inPriorWindow(created, now, 14, 28);
    if (!recent && !prior) continue;
    seen.add(post.id);
    const tags = extractHashtags(post.body ?? '')
      .filter((tag) => !norm(tag).startsWith('moa'));
    const count = Math.max(0, post.commentCount ?? 0);
    if (tags.length === 0) {
      if (recent) untaggedPosts14d += 1;
      continue;
    }
    if (recent) {
      taggedPosts14d += 1;
      comments14d += count;
    } else {
      prior14d += count;
    }
    for (const rawTag of tags) {
      const key = norm(rawTag);
      const entry = byTag.get(key) ?? {
        tag: rawTag, comments: 0, priorScore: 0, posts: 0,
        authorIds: new Set<string>(), latestPostId: '', latestAt: 0,
      };
      if (recent) {
        entry.comments += count;
        entry.posts += 1;
        if (post.authorId) entry.authorIds.add(post.authorId);
        if (created >= entry.latestAt) {
          entry.latestAt = created;
          entry.latestPostId = post.id;
        }
      } else {
        entry.priorScore += count;
      }
      byTag.set(key, entry);
    }
  }
  const ranked = rankRows(
    [...byTag.values()],
    (row) => row.comments,
    (row) => norm(row.tag),
  );
  return {
    rows: ranked.map((row): HcrRow => ({
      tag: row.tag,
      comments: row.comments,
      priorScore: row.priorScore,
      posts: row.posts,
      authors: row.authorIds.size,
      sharePercent: share(row.comments, comments14d),
      latestPostId: row.latestPostId,
      rank: row.rank,
      priorRank: row.priorRank,
      movement: row.movement,
    })),
    comments14d,
    prior14d,
    taggedPosts14d,
    untaggedPosts14d,
    kinds: [...byTag.values()].filter((e) => e.comments > 0).length,
    direction: directionOf(comments14d, prior14d),
    quiet: ranked.length === 0,
  };
}

// --- 2. Explore meetup topic x region rank trend -------------------------

export type MtrtRow = {
  topic: string;
  region: string;
  demand: number;
  priorScore: number;
  meetups: number;
  groups: number;
  going: number;
  waitlisted: number;
  free: number;
  sharePercent: number;
  nextMeetupId: string;
  nextTitle: string;
  nextStartsAt: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
};

export type Mtrt = {
  rows: MtrtRow[];
  next28d: number;
  following28d: number;
  demandNext28d: number;
  pairs: number;
  unplaced: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeMtrt(input: {
  meetups: {
    id: string; communityId: string; topic: string; title: string;
    startsAt: string; location: string | null;
    goingCount?: number; waitlistCount?: number;
    priceKrw?: number; sample?: boolean; seed?: boolean;
    past?: boolean;
  }[];
  now?: Date;
}): Mtrt {
  const now = input.now ?? new Date();
  type Entry = {
    topic: string; region: string; demand: number;
    priorScore: number; meetups: number; groupIds: Set<string>;
    going: number; waitlisted: number; free: number;
    nextMeetupId: string; nextTitle: string; nextStartsAt: string;
  };
  const byPair = new Map<string, Entry>();
  const seen = new Set<string>();
  let next28d = 0;
  let following28d = 0;
  let demandNext28d = 0;
  let unplaced = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed || meetup.past) continue;
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()
      || time > now.getTime() + 56 * DAY_MS) continue;
    seen.add(meetup.id);
    const next = time <= now.getTime() + 28 * DAY_MS;
    const topic = norm(meetup.topic);
    const region = regionOfLocation(meetup.location);
    if (!topic || !region) {
      if (next) unplaced += 1;
      continue;
    }
    const going = Math.max(0, meetup.goingCount || 0);
    const waitlisted = Math.max(0, meetup.waitlistCount || 0);
    const demand = going + waitlisted;
    const key = `${topic}\n${norm(region)}`;
    const entry = byPair.get(key) ?? {
      topic, region, demand: 0, priorScore: 0, meetups: 0,
      groupIds: new Set<string>(), going: 0, waitlisted: 0,
      free: 0, nextMeetupId: '', nextTitle: '', nextStartsAt: '',
    };
    if (next) {
      next28d += 1;
      demandNext28d += demand;
      entry.demand += demand;
      entry.meetups += 1;
      entry.going += going;
      entry.waitlisted += waitlisted;
      if (meetup.communityId) entry.groupIds.add(meetup.communityId);
      if ((meetup.priceKrw ?? 0) === 0) entry.free += 1;
      if (!entry.nextStartsAt || meetup.startsAt < entry.nextStartsAt) {
        entry.nextStartsAt = meetup.startsAt;
        entry.nextMeetupId = meetup.id;
        entry.nextTitle = meetup.title ?? '';
      }
    } else {
      following28d += 1;
      entry.priorScore += demand;
    }
    byPair.set(key, entry);
  }
  // Rank by demand; a pair with meetups but no demand yet
  // still ranks below every demanded pair via demand + 0,
  // so score meetups as the tiebreak floor only when the
  // whole window has no demand at all.
  const scoreOf = (row: Entry) => (demandNext28d > 0
    ? row.demand : row.meetups);
  const ranked = rankRows(
    [...byPair.values()].map((entry) => ({
      ...entry,
      priorScore: demandNext28d > 0 ? entry.priorScore
        : entry.priorScore,
    })),
    scoreOf,
    (row) => `${row.topic}\n${norm(row.region)}`,
  );
  return {
    rows: ranked.map((row): MtrtRow => ({
      topic: row.topic,
      region: row.region,
      demand: row.demand,
      priorScore: row.priorScore,
      meetups: row.meetups,
      groups: row.groupIds.size,
      going: row.going,
      waitlisted: row.waitlisted,
      free: row.free,
      sharePercent: share(row.demand, demandNext28d),
      nextMeetupId: row.nextMeetupId,
      nextTitle: row.nextTitle,
      nextStartsAt: row.nextStartsAt,
      rank: row.rank,
      priorRank: row.priorRank,
      movement: row.movement,
    })),
    next28d,
    following28d,
    demandNext28d,
    pairs: byPair.size,
    unplaced,
    direction: directionOf(next28d, following28d),
    quiet: next28d === 0,
  };
}

// --- 3 + 4. Interest follow summary (attendees / group members) ----------

export type IfsRow = {
  interest: string;
  members: number;
  connected: number;
  mutual: number;
  following: number;
  follower: number;
  connectedSharePercent: number;
  sharePercent: number;
  mine: boolean;
};

export type Ifs = {
  rows: IfsRow[];
  members: number;
  connected: number;
  mutual: number;
  kinds: number;
  unknown: number;
  connectedSharePercent: number;
  quiet: boolean;
};

function summarizeInterestFollow(input: {
  people: { userId: string; interests: string[] }[];
  myUserId: string | null;
  myInterests: string[];
  links: FollowLink[] | null;
}): Ifs {
  const tiers = followTiers(input.myUserId, input.links);
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  type Entry = {
    interest: string; memberIds: Set<string>;
    connectedIds: Set<string>; mutual: number;
    following: number; follower: number; mine: boolean;
  };
  const byInterest = new Map<string, Entry>();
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
    const interests = [...new Map(
      (person.interests ?? [])
        .map((value) => [norm(value), value.trim()] as const)
        .filter(([key]) => key),
    ).entries()];
    if (interests.length === 0) {
      unknown += 1;
      continue;
    }
    for (const [key, label] of interests) {
      const entry = byInterest.get(key) ?? {
        interest: label, memberIds: new Set<string>(),
        connectedIds: new Set<string>(), mutual: 0,
        following: 0, follower: 0, mine: mine.has(key),
      };
      entry.memberIds.add(person.userId);
      if (tier !== 'none') {
        entry.connectedIds.add(person.userId);
        if (tier === 'mutual') entry.mutual += 1;
        else if (tier === 'following') entry.following += 1;
        else entry.follower += 1;
      }
      byInterest.set(key, entry);
    }
  }
  const rows = [...byInterest.values()]
    .sort((a, b) => b.memberIds.size - a.memberIds.size
      || b.connectedIds.size - a.connectedIds.size
      || a.interest.localeCompare(b.interest))
    .slice(0, 5)
    .map((entry): IfsRow => ({
      interest: entry.interest,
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
    kinds: byInterest.size,
    unknown,
    connectedSharePercent: share(connected, members),
    quiet: tiers === null || members === 0,
  };
}

export function summarizeAifs(input: {
  attendees: { userId: string; interests: string[] }[];
  myUserId: string | null;
  myInterests: string[];
  links: FollowLink[] | null;
}): Ifs {
  return summarizeInterestFollow({
    people: input.attendees,
    myUserId: input.myUserId,
    myInterests: input.myInterests,
    links: input.links,
  });
}

export function summarizeMifs(input: {
  members: {
    userId: string; status: string; interests?: string[];
    visibility?: string | null; mine?: boolean;
  }[];
  myUserId: string | null;
  myInterests: string[];
  links: FollowLink[] | null;
}): Ifs {
  return summarizeInterestFollow({
    people: input.members
      .filter((member) => member.status === 'active')
      .map((member) => ({
        userId: member.userId,
        // Private profiles stay unknown even if a row was
        // readable; my own row keeps my declared interests.
        interests: member.visibility === 'private' && !member.mine
          ? [] : member.interests ?? [],
      })),
    myUserId: input.myUserId,
    myInterests: input.myInterests,
    links: input.links,
  });
}

// --- 5. Challenge participant region follow summary ----------------------

export type PrfsRow = {
  city: string;
  participants: number;
  connected: number;
  mutual: number;
  checkins: number;
  completed: number;
  connectedSharePercent: number;
  sharePercent: number;
  mine: boolean;
};

export type Prfs = {
  rows: PrfsRow[];
  participants: number;
  connected: number;
  mutual: number;
  kinds: number;
  unknown: number;
  connectedSharePercent: number;
  quiet: boolean;
};

export function summarizePrfs(input: {
  participants: {
    userId: string; checkinCount: number; completed: boolean;
    mine: boolean;
  }[];
  /** Declared city per member; private profiles are absent
   *  or empty here and stay unknown. */
  cities: Record<string, string>;
  myCity?: string;
  myUserId: string | null;
  links: FollowLink[] | null;
}): Prfs {
  const tiers = followTiers(input.myUserId, input.links);
  const myCity = norm(input.myCity ?? '');
  type Entry = {
    city: string; participantIds: Set<string>;
    connectedIds: Set<string>; mutual: number;
    checkins: number; completed: number; mine: boolean;
  };
  const byCity = new Map<string, Entry>();
  const seen = new Set<string>();
  let participants = 0;
  let connected = 0;
  let mutual = 0;
  let unknown = 0;
  for (const participant of input.participants) {
    if (!participant.userId || seen.has(participant.userId)
      || participant.mine
      || participant.userId === input.myUserId) continue;
    seen.add(participant.userId);
    participants += 1;
    const tier = tiers?.get(participant.userId) ?? 'none';
    if (tier !== 'none') connected += 1;
    if (tier === 'mutual') mutual += 1;
    const city = (input.cities[participant.userId] ?? '').trim();
    if (!city) {
      unknown += 1;
      continue;
    }
    const key = norm(city);
    const entry = byCity.get(key) ?? {
      city, participantIds: new Set<string>(),
      connectedIds: new Set<string>(), mutual: 0,
      checkins: 0, completed: 0,
      mine: myCity !== '' && key === myCity,
    };
    entry.participantIds.add(participant.userId);
    entry.checkins += Math.max(0, participant.checkinCount || 0);
    if (participant.completed) entry.completed += 1;
    if (tier !== 'none') {
      entry.connectedIds.add(participant.userId);
      if (tier === 'mutual') entry.mutual += 1;
    }
    byCity.set(key, entry);
  }
  const rows = [...byCity.values()]
    .sort((a, b) => b.participantIds.size - a.participantIds.size
      || b.connectedIds.size - a.connectedIds.size
      || a.city.localeCompare(b.city))
    .slice(0, 5)
    .map((entry): PrfsRow => ({
      city: entry.city,
      participants: entry.participantIds.size,
      connected: entry.connectedIds.size,
      mutual: entry.mutual,
      checkins: entry.checkins,
      completed: entry.completed,
      connectedSharePercent: share(
        entry.connectedIds.size, entry.participantIds.size),
      sharePercent: share(entry.participantIds.size, participants),
      mine: entry.mine,
    }));
  return {
    rows,
    participants,
    connected,
    mutual,
    kinds: byCity.size,
    unknown,
    connectedSharePercent: share(connected, participants),
    quiet: tiers === null || participants === 0,
  };
}

// --- 6. My message weekly trend ------------------------------------------

export type MwtWeekLabel = 'w3' | 'w2' | 'w1' | 'w0';

export type MwtWeek = {
  label: MwtWeekLabel;
  conversations: number;
  direct: number;
  group: number;
};

export type MwtRow = {
  conversationId: string;
  title: string;
  kind: string;
  unreadCount: number;
  lastMessageAt: string;
  lastMessageMine: boolean;
};

export type Mwt = {
  weeks: MwtWeek[];
  rows: MwtRow[];
  active28d: number;
  prior28d: number;
  direct28d: number;
  group28d: number;
  unread: number;
  unreadConversations: number;
  today: number;
  mineLast28d: number;
  activeDays28d: number;
  busiest: MwtWeekLabel | null;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeMwt(input: {
  conversations: {
    id: string; kind: string; title: string;
    lastMessageAt: string | null; lastMessageMine: boolean;
    unreadCount: number;
  }[];
  now?: Date;
}): Mwt {
  const now = input.now ?? new Date();
  const todayStart = new Date(
    now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const labels: MwtWeekLabel[] = ['w3', 'w2', 'w1', 'w0'];
  const weeks: MwtWeek[] = labels.map((label) => ({
    label, conversations: 0, direct: 0, group: 0,
  }));
  const seen = new Set<string>();
  const activeDays = new Set<string>();
  const rows: MwtRow[] = [];
  let prior28d = 0;
  let unread = 0;
  let unreadConversations = 0;
  let today = 0;
  let mineLast28d = 0;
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
    if (inPriorWindow(time, now, 28, 56)) {
      prior28d += 1;
      continue;
    }
    if (!inPastWindow(time, now, 28)) continue;
    const ageDays = (now.getTime() - time) / DAY_MS;
    const index = ageDays < 7 ? 3 : ageDays < 14 ? 2
      : ageDays < 21 ? 1 : 0;
    const week = weeks[index];
    week.conversations += 1;
    if (conversation.kind === 'community') week.group += 1;
    else week.direct += 1;
    if (time >= todayStart) today += 1;
    if (conversation.lastMessageMine) mineLast28d += 1;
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
  const active28d = weeks.reduce(
    (sum, week) => sum + week.conversations, 0);
  const busiest = active28d === 0 ? null
    : weeks.reduce((best, week) => (
      week.conversations > best.conversations ? week : best
    ), weeks[0]).label;
  return {
    weeks,
    rows: rows.slice(0, 3),
    active28d,
    prior28d,
    direct28d: weeks.reduce((sum, week) => sum + week.direct, 0),
    group28d: weeks.reduce((sum, week) => sum + week.group, 0),
    unread,
    unreadConversations,
    today,
    mineLast28d,
    activeDays28d: activeDays.size,
    busiest,
    direction: directionOf(active28d, prior28d),
    quiet: active28d === 0 && prior28d === 0,
  };
}

// --- Admin aggregates ----------------------------------------------------

export type Batch89AdminMetrics = {
  hcrComments14d: number | null;
  hcrPrior14d: number | null;
  hcrTags14d: number | null;
  mtrtNext28d: number | null;
  mtrtFollowing28d: number | null;
  mtrtPairs56d: number | null;
  aifsAttendeesUpcoming: number | null;
  aifsKindsUpcoming: number | null;
  aifsPairsUpcoming: number | null;
  mifsMembersActive: number | null;
  mifsKindsActive: number | null;
  mifsPairsActive: number | null;
  prfsParticipants: number | null;
  prfsCityKinds: number | null;
  prfsPairs: number | null;
  mwtConversations28d: number | null;
  mwtPrior28d: number | null;
  mwtMembers28d: number | null;
};

export const BATCH89_ADMIN_UNAVAILABLE: Batch89AdminMetrics = {
  hcrComments14d: null, hcrPrior14d: null, hcrTags14d: null,
  mtrtNext28d: null, mtrtFollowing28d: null, mtrtPairs56d: null,
  aifsAttendeesUpcoming: null, aifsKindsUpcoming: null,
  aifsPairsUpcoming: null,
  mifsMembersActive: null, mifsKindsActive: null,
  mifsPairsActive: null,
  prfsParticipants: null, prfsCityKinds: null, prfsPairs: null,
  mwtConversations28d: null, mwtPrior28d: null,
  mwtMembers28d: null,
};

/** Active follow pairs whose both ends sit in one shared
 *  bucket (same meetup / group / challenge). */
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

export function summarizeBatch89AdminMetrics(input: {
  posts: {
    id: string; authorId: string; body: string;
    createdAt: string;
  }[] | null;
  comments: { postId: string }[] | null;
  groups: {
    id: string; name: string; topic: string; status: string;
    seed?: boolean;
  }[] | null;
  groupTopicKnown: boolean;
  meetups: {
    id: string; communityId: string; title: string;
    startsAt: string; location: string | null; seed?: boolean;
  }[] | null;
  rsvps: {
    eventId: string; userId: string; status: string;
  }[] | null;
  profiles: {
    id: string; interests: string[]; city: string;
    visibility?: string | null;
  }[] | null;
  profileInterestsKnown: boolean;
  profileCityKnown: boolean;
  follows: {
    followerId: string; followedId: string; status: string;
  }[] | null;
  members: {
    communityId: string; userId: string; status: string;
  }[] | null;
  participants: {
    challengeId: string; userId: string;
  }[] | null;
  messages: {
    conversationId: string; senderId: string;
    createdAt: string;
  }[] | null;
  now?: Date;
}): Batch89AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch89AdminMetrics = { ...BATCH89_ADMIN_UNAVAILABLE };

  // 1. Hashtag comments on posts of the last 14 days.
  if (input.posts !== null && input.comments !== null) {
    const commentCounts = new Map<string, number>();
    for (const comment of input.comments) {
      if (!comment.postId) continue;
      commentCounts.set(comment.postId,
        (commentCounts.get(comment.postId) ?? 0) + 1);
    }
    const summary = summarizeHcr({
      posts: input.posts.map((post) => ({
        ...post,
        commentCount: commentCounts.get(post.id) ?? 0,
      })),
      now,
    });
    metrics.hcrComments14d = summary.comments14d;
    metrics.hcrPrior14d = summary.prior14d;
    metrics.hcrTags14d = summary.kinds;
  }

  // 2 + 3. Upcoming meetups, their topic x region pairs and
  // the attendees going to them.
  if (input.meetups !== null && input.groups !== null
    && input.groupTopicKnown) {
    const topicByGroup = new Map(input.groups
      .filter((group) => group.status !== 'archived'
        && !group.seed
        && !/^\[(Sample|샘플)\]/.test(group.name ?? ''))
      .map((group) => [group.id, group.topic]));
    const goingByEvent = new Map<string, number>();
    const waitlistByEvent = new Map<string, number>();
    if (input.rsvps !== null) {
      for (const rsvp of input.rsvps) {
        if (rsvp.status === 'going') {
          goingByEvent.set(rsvp.eventId,
            (goingByEvent.get(rsvp.eventId) ?? 0) + 1);
        } else if (rsvp.status === 'waitlisted') {
          waitlistByEvent.set(rsvp.eventId,
            (waitlistByEvent.get(rsvp.eventId) ?? 0) + 1);
        }
      }
    }
    const summary = summarizeMtrt({
      meetups: input.meetups.map((meetup) => ({
        ...meetup,
        topic: topicByGroup.get(meetup.communityId) ?? '',
        goingCount: goingByEvent.get(meetup.id) ?? 0,
        waitlistCount: waitlistByEvent.get(meetup.id) ?? 0,
      })),
      now,
    });
    metrics.mtrtNext28d = summary.next28d;
    metrics.mtrtFollowing28d = summary.following28d;
    metrics.mtrtPairs56d = summary.pairs;

    if (input.rsvps !== null) {
      const upcomingIds = new Set(input.meetups
        .filter((meetup) => !meetup.seed
          && topicByGroup.has(meetup.communityId)
          && timeOf(meetup.startsAt) >= now.getTime())
        .map((meetup) => meetup.id));
      const buckets = new Map<string, Set<string>>();
      const attendees = new Set<string>();
      for (const rsvp of input.rsvps) {
        if (rsvp.status !== 'going'
          || !upcomingIds.has(rsvp.eventId) || !rsvp.userId) {
          continue;
        }
        attendees.add(rsvp.userId);
        const bucket = buckets.get(rsvp.eventId) ?? new Set<string>();
        bucket.add(rsvp.userId);
        buckets.set(rsvp.eventId, bucket);
      }
      metrics.aifsAttendeesUpcoming = attendees.size;
      if (input.profiles !== null && input.profileInterestsKnown) {
        const kinds = new Set<string>();
        for (const profile of input.profiles) {
          if (!attendees.has(profile.id)
            || profile.visibility === 'private') continue;
          for (const interest of profile.interests ?? []) {
            if (norm(interest)) kinds.add(norm(interest));
          }
        }
        metrics.aifsKindsUpcoming = kinds.size;
      }
      if (input.follows !== null) {
        metrics.aifsPairsUpcoming = sharedPairs(
          buckets, input.follows);
      }
    }
  }

  // 4. Active group members, their interest kinds and the
  // follow pairs inside one group.
  if (input.members !== null) {
    const buckets = new Map<string, Set<string>>();
    const active = new Set<string>();
    for (const member of input.members) {
      if (member.status !== 'active' || !member.userId) continue;
      active.add(member.userId);
      const bucket = buckets.get(member.communityId)
        ?? new Set<string>();
      bucket.add(member.userId);
      buckets.set(member.communityId, bucket);
    }
    metrics.mifsMembersActive = active.size;
    if (input.profiles !== null && input.profileInterestsKnown) {
      const kinds = new Set<string>();
      for (const profile of input.profiles) {
        if (!active.has(profile.id)
          || profile.visibility === 'private') continue;
        for (const interest of profile.interests ?? []) {
          if (norm(interest)) kinds.add(norm(interest));
        }
      }
      metrics.mifsKindsActive = kinds.size;
    }
    if (input.follows !== null) {
      metrics.mifsPairsActive = sharedPairs(buckets, input.follows);
    }
  }

  // 5. Challenge participants, their declared city kinds
  // and the follow pairs inside one challenge.
  if (input.participants !== null) {
    const buckets = new Map<string, Set<string>>();
    const people = new Set<string>();
    for (const participant of input.participants) {
      if (!participant.userId) continue;
      people.add(participant.userId);
      const bucket = buckets.get(participant.challengeId)
        ?? new Set<string>();
      bucket.add(participant.userId);
      buckets.set(participant.challengeId, bucket);
    }
    metrics.prfsParticipants = people.size;
    if (input.profiles !== null && input.profileCityKnown) {
      const kinds = new Set<string>();
      for (const profile of input.profiles) {
        if (!people.has(profile.id)
          || profile.visibility === 'private') continue;
        if (norm(profile.city)) kinds.add(norm(profile.city));
      }
      metrics.prfsCityKinds = kinds.size;
    }
    if (input.follows !== null) {
      metrics.prfsPairs = sharedPairs(buckets, input.follows);
    }
  }

  // 6. Conversations with a message in the last 28 days
  // against the prior 28 days.
  if (input.messages !== null) {
    const recentConversations = new Set<string>();
    const priorConversations = new Set<string>();
    const members = new Set<string>();
    for (const message of input.messages) {
      if (!message.conversationId) continue;
      const time = timeOf(message.createdAt);
      if (inPastWindow(time, now, 28)) {
        recentConversations.add(message.conversationId);
        if (message.senderId) members.add(message.senderId);
      } else if (inPriorWindow(time, now, 28, 56)) {
        priorConversations.add(message.conversationId);
      }
    }
    metrics.mwtConversations28d = recentConversations.size;
    metrics.mwtPrior28d = priorConversations.size;
    metrics.mwtMembers28d = members.size;
  }

  return metrics;
}
