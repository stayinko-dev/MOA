import { extractHashtags } from '../feed/composeTools';
import { regionOfLocation } from '../explore/exploreBrowse';
import {
  followTiers, type FollowLink, type FollowTier,
} from './batch95Tools';

/**
 * Batch unit 97, six units in one PR, no migration:
 * 1. Feed hashtag x topic ranking: tagged posts of the
 *    last 14 days by hashtag and topic, tied ranks with
 *    the prior 14 days. Sample and scheduled posts and
 *    internal #MOA markers never count.
 * 2. Explore group topic x region x interest follow:
 *    groups placed by their next-28-days meetup regions,
 *    split by my follow tier to their active members.
 *    Only my own links are read; private profiles stay
 *    unknown; sample, seed and archived groups never count.
 * 3. Attendee interest x region ranking: going attendees
 *    who RSVP'd in the last 14 days against earlier RSVPs.
 * 4. Member interest x region ranking: active members who
 *    joined in the last 28 days against earlier members.
 * 5. Participant interest x region ranking: participants
 *    with a counting check-in in the last 14 days against
 *    the prior 14 days. Rejected check-ins never count.
 *    Units 3-5 use declared interests and cities only;
 *    private profiles stay unknown, never guessed.
 * 6. My message hashtag summary: hashtags in messages I
 *    sent in the last 90 days. Bodies are scanned for
 *    hashtags only and never quoted.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles, topics,
 * tags, city names and bodies are never reported, and the
 * admin message metrics do not read message bodies at all.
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

function uniqueLabels(values: string[]): [string, string][] {
  return [...new Map(
    (values ?? [])
      .map((value) => [norm(value), value.trim()] as const)
      .filter(([key]) => key),
  ).entries()];
}

/** Tied competition ranks (1, 2, 2, 4) by descending count. */
function tiedRanks<T>(
  entries: T[], countOf: (entry: T) => number,
): Map<T, number> {
  const sorted = [...entries]
    .sort((a, b) => countOf(b) - countOf(a));
  const ranks = new Map<T, number>();
  sorted.forEach((entry, index) => {
    const count = countOf(entry);
    if (count === 0) return;
    ranks.set(entry, index > 0 && countOf(sorted[index - 1]) === count
      ? ranks.get(sorted[index - 1]) ?? index + 1
      : index + 1);
  });
  return ranks;
}

// --- 1. Feed hashtag x topic ranking --------------------------------------

export type FhtrRow = {
  rank: number;
  priorRank: number | null;
  movement: number | null;
  tag: string;
  topic: string;
  posts14d: number;
  prior14d: number;
  authors: number;
  reactions: number;
  sharePercent: number;
  latestPostId: string;
};

export type Fhtr = {
  rows: FhtrRow[];
  posts14d: number;
  prior14d: number;
  pairs: number;
  authors: number;
  unplaced14d: number;
  quiet: boolean;
};

export function summarizeFhtr(input: {
  posts: {
    id: string; authorId: string; body: string;
    createdAt: string; topics: string[];
    likeCount?: number; commentCount?: number;
    sample: boolean; scheduledAt?: string | null;
  }[];
  now?: Date;
}): Fhtr {
  const now = input.now ?? new Date();
  type Entry = {
    tag: string; topic: string;
    recentIds: Set<string>; priorIds: Set<string>;
    authorIds: Set<string>; reactions: number;
    latestPostId: string; latestAt: number;
  };
  const byPair = new Map<string, Entry>();
  const seen = new Set<string>();
  const authorIds = new Set<string>();
  let posts14d = 0;
  let prior14d = 0;
  let unplaced14d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.sample
      || post.scheduledAt) continue;
    const created = timeOf(post.createdAt);
    if (!Number.isFinite(created) || created > now.getTime()
      || created < now.getTime() - 28 * DAY_MS) continue;
    seen.add(post.id);
    const recent = created >= now.getTime() - 14 * DAY_MS;
    const topics = uniqueLabels(post.topics ?? []);
    const tags = publicTags(post.body);
    if (topics.length === 0 || tags.length === 0) {
      if (recent) unplaced14d += 1;
      continue;
    }
    if (recent) {
      posts14d += 1;
      if (post.authorId) authorIds.add(post.authorId);
    } else {
      prior14d += 1;
    }
    for (const tag of tags) {
      for (const [topicKey, topic] of topics) {
        const key = `${norm(tag)}|${topicKey}`;
        const entry = byPair.get(key) ?? {
          tag, topic,
          recentIds: new Set<string>(),
          priorIds: new Set<string>(),
          authorIds: new Set<string>(), reactions: 0,
          latestPostId: '', latestAt: 0,
        };
        const ids = recent ? entry.recentIds : entry.priorIds;
        if (!ids.has(post.id)) {
          ids.add(post.id);
          if (recent) {
            if (post.authorId) entry.authorIds.add(post.authorId);
            entry.reactions += Math.max(0, post.likeCount ?? 0)
              + Math.max(0, post.commentCount ?? 0);
            if (created >= entry.latestAt) {
              entry.latestAt = created;
              entry.latestPostId = post.id;
            }
          }
        }
        byPair.set(key, entry);
      }
    }
  }
  const entries = [...byPair.values()]
    .filter((entry) => entry.recentIds.size > 0);
  const ranks = tiedRanks(entries, (entry) => entry.recentIds.size);
  const priorRanks = tiedRanks(
    [...byPair.values()], (entry) => entry.priorIds.size);
  const rows = entries
    .sort((a, b) => b.recentIds.size - a.recentIds.size
      || b.reactions - a.reactions
      || `${norm(a.tag)}|${norm(a.topic)}`
        .localeCompare(`${norm(b.tag)}|${norm(b.topic)}`))
    .slice(0, 5)
    .map((entry): FhtrRow => {
      const rank = ranks.get(entry) ?? 0;
      const priorRank = priorRanks.get(entry) ?? null;
      return {
        rank,
        priorRank,
        movement: priorRank === null ? null : priorRank - rank,
        tag: entry.tag,
        topic: entry.topic,
        posts14d: entry.recentIds.size,
        prior14d: entry.priorIds.size,
        authors: entry.authorIds.size,
        reactions: entry.reactions,
        sharePercent: share(entry.recentIds.size, posts14d),
        latestPostId: entry.latestPostId,
      };
    });
  return {
    rows,
    posts14d,
    prior14d,
    pairs: entries.length,
    authors: authorIds.size,
    unplaced14d,
    quiet: posts14d === 0,
  };
}

// --- 2. Explore group topic x region x interest follow --------------------

export type GtrifRow = {
  topic: string;
  region: string;
  interest: string;
  groups: number;
  meetups: number;
  going: number;
  members: number;
  mutual: number;
  following: number;
  follower: number;
  none: number;
  connectedSharePercent: number;
  myGroups: number;
  sharePercent: number;
  myInterest: boolean;
  representativeGroupId: string;
  representativeName: string;
};

export type Gtrif = {
  rows: GtrifRow[];
  groups: number;
  meetups28d: number;
  triples: number;
  members: number;
  connected: number;
  mutual: number;
  connectedSharePercent: number;
  unplaced: number;
  unknown: number;
  quiet: boolean;
};

export function summarizeGtrif(input: {
  groups: {
    id: string; name: string; topic: string; member: boolean;
    sample: boolean; seed?: boolean; status?: string;
  }[];
  meetups: {
    id: string; communityId: string; startsAt: string;
    location: string | null; goingCount: number;
    sample: boolean; seed?: boolean;
  }[];
  /** Active members per group with declared interests;
   *  private profiles arrive with no interests. */
  members: { communityId: string; userId: string;
    interests: string[] }[] | null;
  myUserId: string | null;
  myInterests: string[];
  links: FollowLink[] | null;
  now?: Date;
}): Gtrif {
  const now = input.now ?? new Date();
  const tiers = followTiers(input.myUserId, input.links);
  const groupById = new Map<string, (typeof input.groups)[number]>();
  for (const group of input.groups) {
    if (!group.id || group.sample || group.seed
      || group.status === 'archived' || groupById.has(group.id)) {
      continue;
    }
    groupById.set(group.id, group);
  }
  const regionsByGroup = new Map<string, Map<string, {
    meetups: number; going: number;
  }>>();
  const seenMeetups = new Set<string>();
  let meetups28d = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seenMeetups.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()
      || time >= now.getTime() + 28 * DAY_MS) continue;
    seenMeetups.add(meetup.id);
    const group = groupById.get(meetup.communityId);
    const region = regionOfLocation(meetup.location);
    if (!group || !region) continue;
    meetups28d += 1;
    const regions = regionsByGroup.get(group.id)
      ?? new Map<string, { meetups: number; going: number }>();
    const cell = regions.get(region) ?? { meetups: 0, going: 0 };
    cell.meetups += 1;
    cell.going += Math.max(0, meetup.goingCount || 0);
    regions.set(region, cell);
    regionsByGroup.set(group.id, regions);
  }
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  type Entry = {
    topic: string; region: string; interest: string;
    groupIds: Set<string>; meetups: number; going: number;
    memberIds: Set<string>;
    tierIds: Record<FollowTier, Set<string>>;
    myGroupIds: Set<string>;
    byGroup: Map<string, number>; myInterest: boolean;
  };
  const byTriple = new Map<string, Entry>();
  const placedMembers = new Set<string>();
  const countedMembers = new Set<string>();
  let connected = 0;
  let mutual = 0;
  let unknown = 0;
  for (const member of input.members ?? []) {
    const group = groupById.get(member.communityId);
    const regions = regionsByGroup.get(member.communityId);
    if (!group || !regions || !member.userId
      || member.userId === input.myUserId) continue;
    const interests = uniqueLabels(member.interests ?? []);
    if (interests.length === 0) {
      unknown += 1;
      continue;
    }
    if (!countedMembers.has(member.userId)) {
      countedMembers.add(member.userId);
      const tier = tiers?.get(member.userId) ?? 'none';
      if (tier !== 'none') connected += 1;
      if (tier === 'mutual') mutual += 1;
    }
    placedMembers.add(member.userId);
    const topic = norm(group.topic) || 'general';
    const tier = tiers?.get(member.userId) ?? 'none';
    for (const [region, cell] of regions) {
      for (const [key, label] of interests) {
        const tripleKey = `${topic}|${norm(region)}|${key}`;
        const entry = byTriple.get(tripleKey) ?? {
          topic, region, interest: label,
          groupIds: new Set<string>(), meetups: 0, going: 0,
          memberIds: new Set<string>(),
          tierIds: {
            mutual: new Set<string>(),
            following: new Set<string>(),
            follower: new Set<string>(),
            none: new Set<string>(),
          },
          myGroupIds: new Set<string>(),
          byGroup: new Map<string, number>(),
          myInterest: mine.has(key),
        };
        if (!entry.groupIds.has(group.id)) {
          entry.groupIds.add(group.id);
          entry.meetups += cell.meetups;
          entry.going += cell.going;
          if (group.member) entry.myGroupIds.add(group.id);
          entry.byGroup.set(group.id, cell.meetups);
        }
        if (!entry.memberIds.has(member.userId)) {
          entry.memberIds.add(member.userId);
          entry.tierIds[tier].add(member.userId);
        }
        byTriple.set(tripleKey, entry);
      }
    }
  }
  const connectedOf = (entry: Entry) => entry.memberIds.size
    - entry.tierIds.none.size;
  const rows = [...byTriple.values()]
    .sort((a, b) => connectedOf(b) - connectedOf(a)
      || b.memberIds.size - a.memberIds.size
      || b.groupIds.size - a.groupIds.size
      || `${a.topic}|${norm(a.region)}|${norm(a.interest)}`
        .localeCompare(
          `${b.topic}|${norm(b.region)}|${norm(b.interest)}`))
    .slice(0, 5)
    .map((entry): GtrifRow => {
      const top = [...entry.byGroup.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      return {
        topic: entry.topic,
        region: entry.region,
        interest: entry.interest,
        groups: entry.groupIds.size,
        meetups: entry.meetups,
        going: entry.going,
        members: entry.memberIds.size,
        mutual: entry.tierIds.mutual.size,
        following: entry.tierIds.following.size,
        follower: entry.tierIds.follower.size,
        none: entry.tierIds.none.size,
        connectedSharePercent: share(
          connectedOf(entry), entry.memberIds.size),
        myGroups: entry.myGroupIds.size,
        sharePercent: share(entry.memberIds.size, placedMembers.size),
        myInterest: entry.myInterest,
        representativeGroupId: top?.[0] ?? '',
        representativeName: top
          ? groupById.get(top[0])?.name ?? '' : '',
      };
    });
  return {
    rows,
    groups: regionsByGroup.size,
    meetups28d,
    triples: byTriple.size,
    members: placedMembers.size,
    connected,
    mutual,
    connectedSharePercent: share(connected, placedMembers.size),
    unplaced: groupById.size - regionsByGroup.size,
    unknown,
    quiet: tiers === null || input.members === null
      || rows.length === 0,
  };
}

// --- 3-5. Interest x region ranking ----------------------------------------

export type IrrRow = {
  rank: number;
  priorRank: number | null;
  movement: number | null;
  interest: string;
  city: string;
  members: number;
  priorMembers: number;
  sharePercent: number;
  activity: number;
  completed: number;
  myInterest: boolean;
  myCity: boolean;
};

export type Irr = {
  rows: IrrRow[];
  members: number;
  priorMembers: number;
  pairs: number;
  priorPairs: number;
  unknown: number;
  quiet: boolean;
};

type RankPerson = {
  userId: string; interests: string[]; city: string;
  current: boolean; prior: boolean;
  activity?: number; completed?: boolean;
};

function summarizeInterestRegionRank(input: {
  people: RankPerson[];
  myUserId: string | null;
  myInterests: string[];
  myCity: string;
}): Irr {
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  const myCity = norm(input.myCity);
  type Entry = {
    interest: string; city: string;
    currentIds: Set<string>; priorIds: Set<string>;
    activity: number; completed: number;
    myInterest: boolean; myCity: boolean;
  };
  const byPair = new Map<string, Entry>();
  const seen = new Set<string>();
  const currentPlaced = new Set<string>();
  const priorPlaced = new Set<string>();
  let unknown = 0;
  for (const person of input.people) {
    if (!person.userId || seen.has(person.userId)
      || person.userId === input.myUserId) continue;
    if (!person.current && !person.prior) continue;
    seen.add(person.userId);
    const interests = uniqueLabels(person.interests ?? []);
    const city = (person.city ?? '').trim();
    if (interests.length === 0 || !city) {
      if (person.current) unknown += 1;
      continue;
    }
    if (person.current) currentPlaced.add(person.userId);
    if (person.prior) priorPlaced.add(person.userId);
    for (const [key, label] of interests) {
      const pairKey = `${key}|${norm(city)}`;
      const entry = byPair.get(pairKey) ?? {
        interest: label, city,
        currentIds: new Set<string>(),
        priorIds: new Set<string>(),
        activity: 0, completed: 0,
        myInterest: mine.has(key),
        myCity: myCity !== '' && norm(city) === myCity,
      };
      if (person.current && !entry.currentIds.has(person.userId)) {
        entry.currentIds.add(person.userId);
        entry.activity += Math.max(0, person.activity ?? 0);
        if (person.completed) entry.completed += 1;
      }
      if (person.prior) entry.priorIds.add(person.userId);
      byPair.set(pairKey, entry);
    }
  }
  const entries = [...byPair.values()]
    .filter((entry) => entry.currentIds.size > 0);
  const ranks = tiedRanks(entries, (entry) => entry.currentIds.size);
  const priorRanks = tiedRanks(
    [...byPair.values()], (entry) => entry.priorIds.size);
  const rows = entries
    .sort((a, b) => b.currentIds.size - a.currentIds.size
      || b.activity - a.activity
      || `${norm(a.interest)}|${norm(a.city)}`
        .localeCompare(`${norm(b.interest)}|${norm(b.city)}`))
    .slice(0, 5)
    .map((entry): IrrRow => {
      const rank = ranks.get(entry) ?? 0;
      const priorRank = priorRanks.get(entry) ?? null;
      return {
        rank,
        priorRank,
        movement: priorRank === null ? null : priorRank - rank,
        interest: entry.interest,
        city: entry.city,
        members: entry.currentIds.size,
        priorMembers: entry.priorIds.size,
        sharePercent: share(entry.currentIds.size, currentPlaced.size),
        activity: entry.activity,
        completed: entry.completed,
        myInterest: entry.myInterest,
        myCity: entry.myCity,
      };
    });
  return {
    rows,
    members: currentPlaced.size,
    priorMembers: priorPlaced.size,
    pairs: entries.length,
    priorPairs: [...byPair.values()]
      .filter((entry) => entry.priorIds.size > 0).length,
    unknown,
    quiet: currentPlaced.size === 0,
  };
}

export function summarizeAirr(input: {
  attendees: {
    userId: string; interests: string[]; city: string;
    current: boolean; prior: boolean;
  }[];
  myUserId: string | null;
  myInterests: string[];
  myCity: string;
}): Irr {
  return summarizeInterestRegionRank({
    people: input.attendees,
    myUserId: input.myUserId,
    myInterests: input.myInterests,
    myCity: input.myCity,
  });
}

export function summarizeMirr(input: {
  members: {
    userId: string; interests: string[]; city: string;
    current: boolean; prior: boolean;
  }[];
  myUserId: string | null;
  myInterests: string[];
  myCity: string;
}): Irr {
  return summarizeInterestRegionRank({
    people: input.members,
    myUserId: input.myUserId,
    myInterests: input.myInterests,
    myCity: input.myCity,
  });
}

export function summarizePirr(input: {
  participants: {
    userId: string; interests: string[]; city: string;
    current: boolean; prior: boolean;
    activity: number; completed: boolean;
  }[];
  myUserId: string | null;
  myInterests: string[];
  myCity: string;
}): Irr {
  return summarizeInterestRegionRank({
    people: input.participants,
    myUserId: input.myUserId,
    myInterests: input.myInterests,
    myCity: input.myCity,
  });
}

// --- 6. My message hashtag summary ------------------------------------------

export type MmshsRow = {
  tag: string;
  messages: number;
  conversations: number;
  recent30d: number;
  sharePercent: number;
};

export type Mmshs = {
  rows: MmshsRow[];
  tagged90d: number;
  messages90d: number;
  kinds: number;
  conversations: number;
  untagged90d: number;
  quiet: boolean;
};

export function summarizeMmshs(input: {
  messages: {
    id: string; conversationId: string; body: string;
    createdAt: string;
  }[];
  now?: Date;
}): Mmshs {
  const now = input.now ?? new Date();
  type Entry = {
    tag: string; ids: Set<string>;
    conversationIds: Set<string>; recent30d: number;
  };
  const byTag = new Map<string, Entry>();
  const seen = new Set<string>();
  const conversationIds = new Set<string>();
  let tagged90d = 0;
  let messages90d = 0;
  let untagged90d = 0;
  for (const message of input.messages) {
    if (!message.id || seen.has(message.id)) continue;
    const created = timeOf(message.createdAt);
    if (!Number.isFinite(created) || created > now.getTime()
      || created < now.getTime() - 90 * DAY_MS) continue;
    seen.add(message.id);
    messages90d += 1;
    if (message.conversationId) {
      conversationIds.add(message.conversationId);
    }
    const tags = publicTags(message.body);
    if (tags.length === 0) {
      untagged90d += 1;
      continue;
    }
    tagged90d += 1;
    for (const tag of tags) {
      const key = norm(tag);
      const entry = byTag.get(key) ?? {
        tag, ids: new Set<string>(),
        conversationIds: new Set<string>(), recent30d: 0,
      };
      if (!entry.ids.has(message.id)) {
        entry.ids.add(message.id);
        if (message.conversationId) {
          entry.conversationIds.add(message.conversationId);
        }
        if (created >= now.getTime() - 30 * DAY_MS) {
          entry.recent30d += 1;
        }
      }
      byTag.set(key, entry);
    }
  }
  const rows = [...byTag.values()]
    .sort((a, b) => b.ids.size - a.ids.size
      || b.recent30d - a.recent30d
      || norm(a.tag).localeCompare(norm(b.tag)))
    .slice(0, 5)
    .map((entry): MmshsRow => ({
      tag: entry.tag,
      messages: entry.ids.size,
      conversations: entry.conversationIds.size,
      recent30d: entry.recent30d,
      sharePercent: share(entry.ids.size, messages90d),
    }));
  return {
    rows,
    tagged90d,
    messages90d,
    kinds: byTag.size,
    conversations: conversationIds.size,
    untagged90d,
    quiet: messages90d === 0,
  };
}

// --- Admin aggregates ------------------------------------------------------

export type Batch97AdminMetrics = {
  fhtrPosts14d: number | null;
  fhtrPairs14d: number | null;
  fhtrAuthors14d: number | null;
  gtrifGroups: number | null;
  gtrifTriples: number | null;
  gtrifFollowPairs: number | null;
  airrAttendees14d: number | null;
  airrPairs14d: number | null;
  airrPrior14d: number | null;
  mirrMembers28d: number | null;
  mirrPairs28d: number | null;
  mirrPrior28d: number | null;
  pirrParticipants14d: number | null;
  pirrPairs14d: number | null;
  pirrPrior14d: number | null;
  mmshsMessages90d: number | null;
  mmshsConversations90d: number | null;
  mmshsSenders90d: number | null;
};

export const BATCH97_ADMIN_UNAVAILABLE: Batch97AdminMetrics = {
  fhtrPosts14d: null, fhtrPairs14d: null, fhtrAuthors14d: null,
  gtrifGroups: null, gtrifTriples: null, gtrifFollowPairs: null,
  airrAttendees14d: null, airrPairs14d: null, airrPrior14d: null,
  mirrMembers28d: null, mirrPairs28d: null, mirrPrior28d: null,
  pirrParticipants14d: null, pirrPairs14d: null, pirrPrior14d: null,
  mmshsMessages90d: null, mmshsConversations90d: null,
  mmshsSenders90d: null,
};

export function summarizeBatch97AdminMetrics(input: {
  posts: {
    id: string; userId: string; body: string;
    createdAt: string; topics: string[];
  }[] | null;
  postTopicsKnown: boolean;
  groups: {
    id: string; name: string; topic: string;
    status?: string; seed?: boolean;
  }[] | null;
  groupTopicKnown: boolean;
  meetups: {
    id: string; communityId: string; startsAt: string;
    location: string | null; seed?: boolean;
  }[] | null;
  rsvps: {
    eventId: string; userId: string; status: string;
    createdAt: string;
  }[] | null;
  rsvpDateKnown: boolean;
  members: {
    communityId: string; userId: string; status: string;
    joinedAt: string;
  }[] | null;
  memberDateKnown: boolean;
  checkins: {
    userId: string; createdAt: string;
    reviewStatus?: string | null;
  }[] | null;
  profiles: {
    id: string; city: string; interests: string[];
    visibility?: string | null;
  }[] | null;
  profileCityKnown: boolean;
  profileInterestsKnown: boolean;
  follows: {
    followerId: string; followedId: string; status: string;
  }[] | null;
  /** Message counts only; bodies are never read here. */
  messages: {
    id: string; conversationId: string; senderId: string;
    createdAt: string;
  }[] | null;
  now?: Date;
}): Batch97AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch97AdminMetrics = { ...BATCH97_ADMIN_UNAVAILABLE };

  // 1. Tagged posts of the last 14 days, their hashtag-topic
  // pairs and authors. Bodies are scanned for hashtags only.
  if (input.posts !== null && input.postTopicsKnown) {
    const summary = summarizeFhtr({
      posts: input.posts.map((post) => ({
        id: post.id, authorId: post.userId, body: post.body,
        createdAt: post.createdAt, topics: post.topics,
        sample: false,
      })),
      now,
    });
    metrics.fhtrPosts14d = summary.posts14d;
    metrics.fhtrPairs14d = summary.pairs;
    metrics.fhtrAuthors14d = summary.authors;
  }

  const profileOf = new Map<string, {
    city: string; interests: string[];
  }>();
  if (input.profiles !== null) {
    for (const profile of input.profiles) {
      if (profile.visibility === 'private') continue;
      profileOf.set(profile.id, {
        city: profile.city ?? '',
        interests: profile.interests ?? [],
      });
    }
  }
  const profileKnown = input.profiles !== null
    && input.profileCityKnown && input.profileInterestsKnown;
  const personOf = (userId: string) => ({
    userId,
    interests: profileOf.get(userId)?.interests ?? [],
    city: profileOf.get(userId)?.city ?? '',
  });

  // 2. Groups placed by next-28-days meetups, their
  // topic-region-interest triples and follow pairs among
  // their placed active members.
  if (input.groups !== null && input.groupTopicKnown
    && input.meetups !== null && input.members !== null
    && input.profiles !== null && input.profileInterestsKnown) {
    const summary = summarizeGtrif({
      groups: input.groups.map((group) => ({
        id: group.id, name: '', topic: group.topic,
        member: false,
        sample: /^\[(Sample|샘플)\]/.test(group.name ?? ''),
        seed: group.seed, status: group.status,
      })),
      meetups: input.meetups.map((meetup) => ({
        ...meetup, goingCount: 0, sample: false,
      })),
      members: input.members
        .filter((member) => !member.status
          || member.status === 'active')
        .map((member) => ({
          communityId: member.communityId,
          userId: member.userId,
          interests: profileOf.get(member.userId)?.interests ?? [],
        })),
      myUserId: '__admin__',
      myInterests: [],
      links: [],
      now,
    });
    metrics.gtrifGroups = summary.groups;
    metrics.gtrifTriples = summary.triples;
    if (input.follows !== null) {
      const placedGroupIds = new Set<string>();
      const groupIds = new Set(input.groups
        .filter((group) => !group.seed
          && group.status !== 'archived'
          && !/^\[(Sample|샘플)\]/.test(group.name ?? ''))
        .map((group) => group.id));
      for (const meetup of input.meetups) {
        if (meetup.seed || !groupIds.has(meetup.communityId)) {
          continue;
        }
        const starts = timeOf(meetup.startsAt);
        if (!Number.isFinite(starts) || starts < now.getTime()
          || starts >= now.getTime() + 28 * DAY_MS) continue;
        if (regionOfLocation(meetup.location)) {
          placedGroupIds.add(meetup.communityId);
        }
      }
      const placed = new Set<string>();
      for (const member of input.members) {
        if ((member.status && member.status !== 'active')
          || !placedGroupIds.has(member.communityId)) continue;
        const profile = profileOf.get(member.userId);
        if (!profile
          || uniqueLabels(profile.interests).length === 0) continue;
        placed.add(member.userId);
      }
      const counted = new Set<string>();
      for (const follow of input.follows) {
        if (follow.status && follow.status !== 'active') continue;
        if (!placed.has(follow.followerId)
          || !placed.has(follow.followedId)
          || follow.followerId === follow.followedId) continue;
        counted.add(
          [follow.followerId, follow.followedId].sort().join('|'));
      }
      metrics.gtrifFollowPairs = counted.size;
    }
  }

  // 3. Going attendees of upcoming meetups who RSVP'd in
  // the last 14 days, placed by interest and city.
  if (input.meetups !== null && input.rsvps !== null
    && input.rsvpDateKnown && profileKnown) {
    const upcoming = new Set<string>();
    for (const meetup of input.meetups) {
      if (meetup.seed) continue;
      const starts = timeOf(meetup.startsAt);
      if (Number.isFinite(starts) && starts >= now.getTime()) {
        upcoming.add(meetup.id);
      }
    }
    const byUser = new Map<string, RankPerson>();
    for (const rsvp of input.rsvps) {
      if (rsvp.status !== 'going' || !upcoming.has(rsvp.eventId)
        || !rsvp.userId) continue;
      const created = timeOf(rsvp.createdAt);
      if (!Number.isFinite(created) || created > now.getTime()) {
        continue;
      }
      const person = byUser.get(rsvp.userId) ?? {
        ...personOf(rsvp.userId), current: false, prior: false,
      };
      if (created >= now.getTime() - 14 * DAY_MS) {
        person.current = true;
      } else {
        person.prior = true;
      }
      byUser.set(rsvp.userId, person);
    }
    const summary = summarizeAirr({
      attendees: [...byUser.values()],
      myUserId: null, myInterests: [], myCity: '',
    });
    metrics.airrAttendees14d = summary.members;
    metrics.airrPairs14d = summary.pairs;
    metrics.airrPrior14d = summary.priorMembers;
  }

  // 4. Active members who joined in the last 28 days,
  // placed by interest and city.
  if (input.members !== null && input.memberDateKnown
    && profileKnown) {
    const byUser = new Map<string, RankPerson>();
    for (const member of input.members) {
      if ((member.status && member.status !== 'active')
        || !member.userId) continue;
      const joined = timeOf(member.joinedAt);
      if (!Number.isFinite(joined) || joined > now.getTime()) {
        continue;
      }
      const person = byUser.get(member.userId) ?? {
        ...personOf(member.userId), current: false, prior: false,
      };
      if (joined >= now.getTime() - 28 * DAY_MS) {
        person.current = true;
      } else {
        person.prior = true;
      }
      byUser.set(member.userId, person);
    }
    const summary = summarizeMirr({
      members: [...byUser.values()],
      myUserId: null, myInterests: [], myCity: '',
    });
    metrics.mirrMembers28d = summary.members;
    metrics.mirrPairs28d = summary.pairs;
    metrics.mirrPrior28d = summary.priorMembers;
  }

  // 5. Participants with a counting check-in in the last
  // 14 days, placed by interest and city.
  if (input.checkins !== null && profileKnown) {
    const byUser = new Map<string, RankPerson>();
    for (const checkin of input.checkins) {
      if (!checkin.userId || checkin.reviewStatus === 'rejected') {
        continue;
      }
      const created = timeOf(checkin.createdAt);
      if (!Number.isFinite(created) || created > now.getTime()
        || created < now.getTime() - 28 * DAY_MS) continue;
      const person = byUser.get(checkin.userId) ?? {
        ...personOf(checkin.userId),
        current: false, prior: false, activity: 0,
      };
      if (created >= now.getTime() - 14 * DAY_MS) {
        person.current = true;
        person.activity = (person.activity ?? 0) + 1;
      } else {
        person.prior = true;
      }
      byUser.set(checkin.userId, person);
    }
    const summary = summarizePirr({
      participants: [...byUser.values()].map((person) => ({
        ...person,
        activity: person.activity ?? 0,
        completed: false,
      })),
      myUserId: null, myInterests: [], myCity: '',
    });
    metrics.pirrParticipants14d = summary.members;
    metrics.pirrPairs14d = summary.pairs;
    metrics.pirrPrior14d = summary.priorMembers;
  }

  // 6. Messages of the last 90 days, their conversations
  // and senders. Bodies are never read for admin metrics.
  if (input.messages !== null) {
    const seen = new Set<string>();
    const conversations = new Set<string>();
    const senders = new Set<string>();
    let count = 0;
    for (const message of input.messages) {
      if (!message.id || seen.has(message.id)) continue;
      const created = timeOf(message.createdAt);
      if (!Number.isFinite(created) || created > now.getTime()
        || created < now.getTime() - 90 * DAY_MS) continue;
      seen.add(message.id);
      count += 1;
      if (message.conversationId) {
        conversations.add(message.conversationId);
      }
      if (message.senderId) senders.add(message.senderId);
    }
    metrics.mmshsMessages90d = count;
    metrics.mmshsConversations90d = conversations.size;
    metrics.mmshsSenders90d = senders.size;
  }

  return metrics;
}
