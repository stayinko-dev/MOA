import { extractHashtags } from '../feed/composeTools';
import { regionOfLocation } from '../explore/exploreBrowse';

/**
 * Batch unit 95, six units in one PR, no migration:
 * 1. Feed comment topic x hashtag summary: posts of the
 *    last 30 days by topic and hashtag, weighted by their
 *    cumulative comment counts (the feed loads counts, not
 *    comment dates, so the window is by post date and the
 *    panel says so). Sample and scheduled posts and
 *    internal #MOA markers never count.
 * 2. Explore meetup topic x region x interest summary:
 *    meetups of the next 28 days by topic, region from
 *    their location, and the declared interests of their
 *    going attendees. Private profiles stay unknown;
 *    sample and seed meetups never count.
 * 3. Attendee interest x region follow tiers.
 * 4. Member interest x region follow tiers.
 * 5. Participant interest x region follow tiers.
 *    Units 3-5 split each declared interest-city pair by
 *    my follow tier (mutual / following / follower /
 *    none). Only my own links are read; other members'
 *    follow graphs are never shown. Private profiles
 *    stay unknown, never guessed.
 * 6. My group hashtag summary: hashtags in the names and
 *    descriptions of groups I actively belong to or
 *    created. Seed, sample and archived groups and
 *    internal markers never count.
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

export type FollowLink = {
  followerId: string;
  followedId: string;
  status: string;
  createdAt: string;
};

export type FollowTier = 'mutual' | 'following' | 'follower' | 'none';

/** My follow tier per member, from my links only. Null
 *  links (unreadable rows) stay null so panels hide
 *  instead of guessing. Pending links never count. */
export function followTiers(
  myUserId: string | null,
  links: FollowLink[] | null,
): Map<string, FollowTier> | null {
  if (!myUserId || links === null) return null;
  const outgoing = new Set<string>();
  const incoming = new Set<string>();
  for (const link of links) {
    if (link.status && link.status !== 'active') continue;
    if (link.followerId === myUserId && link.followedId) {
      outgoing.add(link.followedId);
    }
    if (link.followedId === myUserId && link.followerId) {
      incoming.add(link.followerId);
    }
  }
  const tiers = new Map<string, FollowTier>();
  for (const id of new Set([...outgoing, ...incoming])) {
    tiers.set(id, outgoing.has(id) && incoming.has(id)
      ? 'mutual' : outgoing.has(id) ? 'following' : 'follower');
  }
  return tiers;
}

// --- 1. Feed comment topic x hashtag summary -----------------------------

export type CthsRow = {
  topic: string;
  tag: string;
  comments: number;
  posts: number;
  authors: number;
  sharePercent: number;
  latestPostId: string;
};

export type Cths = {
  rows: CthsRow[];
  comments30d: number;
  posts30d: number;
  pairs: number;
  authors: number;
  unplaced30d: number;
  quiet: boolean;
};

export function summarizeCths(input: {
  posts: {
    id: string; authorId: string; body: string;
    createdAt: string; commentCount: number;
    topics: string[]; sample: boolean;
    scheduledAt?: string | null;
  }[];
  now?: Date;
}): Cths {
  const now = input.now ?? new Date();
  type Entry = {
    topic: string; tag: string; comments: number;
    postIds: Set<string>; authorIds: Set<string>;
    latestPostId: string; latestAt: number;
  };
  const byPair = new Map<string, Entry>();
  const seen = new Set<string>();
  const authorIds = new Set<string>();
  let comments30d = 0;
  let posts30d = 0;
  let unplaced30d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.sample
      || post.scheduledAt) continue;
    const created = timeOf(post.createdAt);
    if (!Number.isFinite(created) || created > now.getTime()
      || created < now.getTime() - 30 * DAY_MS) continue;
    seen.add(post.id);
    const comments = Math.max(0, post.commentCount ?? 0);
    if (comments === 0) continue;
    posts30d += 1;
    comments30d += comments;
    if (post.authorId) authorIds.add(post.authorId);
    const topics = uniqueLabels(post.topics ?? []);
    const tags = publicTags(post.body);
    if (topics.length === 0 || tags.length === 0) {
      unplaced30d += 1;
      continue;
    }
    for (const [topicKey, topic] of topics) {
      for (const tag of tags) {
        const key = `${topicKey}|${norm(tag)}`;
        const entry = byPair.get(key) ?? {
          topic, tag, comments: 0,
          postIds: new Set<string>(),
          authorIds: new Set<string>(),
          latestPostId: '', latestAt: 0,
        };
        if (!entry.postIds.has(post.id)) {
          entry.postIds.add(post.id);
          entry.comments += comments;
          if (post.authorId) entry.authorIds.add(post.authorId);
          if (created >= entry.latestAt) {
            entry.latestAt = created;
            entry.latestPostId = post.id;
          }
        }
        byPair.set(key, entry);
      }
    }
  }
  const rows = [...byPair.values()]
    .sort((a, b) => b.comments - a.comments
      || b.postIds.size - a.postIds.size
      || `${norm(a.topic)}|${norm(a.tag)}`
        .localeCompare(`${norm(b.topic)}|${norm(b.tag)}`))
    .slice(0, 5)
    .map((entry): CthsRow => ({
      topic: entry.topic,
      tag: entry.tag,
      comments: entry.comments,
      posts: entry.postIds.size,
      authors: entry.authorIds.size,
      sharePercent: share(entry.comments, comments30d),
      latestPostId: entry.latestPostId,
    }));
  return {
    rows,
    comments30d,
    posts30d,
    pairs: byPair.size,
    authors: authorIds.size,
    unplaced30d,
    quiet: comments30d === 0,
  };
}

// --- 2. Explore meetup topic x region x interest summary -----------------

export type MtriRow = {
  topic: string;
  region: string;
  interest: string;
  meetups: number;
  attendees: number;
  going: number;
  sharePercent: number;
  myInterest: boolean;
  representativeMeetupId: string;
  representativeTitle: string;
};

export type Mtri = {
  rows: MtriRow[];
  meetups28d: number;
  triples: number;
  attendees: number;
  unplaced: number;
  unknown: number;
  quiet: boolean;
};

export function summarizeMtri(input: {
  meetups: {
    id: string; topic: string; title: string;
    startsAt: string; location: string | null;
    goingCount: number; sample: boolean; seed?: boolean;
  }[];
  /** Going attendees per meetup with declared interests;
   *  private profiles arrive with no interests. Null
   *  until the rows load. */
  attendees: {
    eventId: string; userId: string; interests: string[];
  }[] | null;
  myInterests: string[];
  now?: Date;
}): Mtri {
  const now = input.now ?? new Date();
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  const placed = new Map<string, {
    topic: string; region: string; title: string;
    goingCount: number; startsAt: number;
  }>();
  const seen = new Set<string>();
  let unplaced = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    const starts = timeOf(meetup.startsAt);
    if (!Number.isFinite(starts) || starts < now.getTime()
      || starts > now.getTime() + 28 * DAY_MS) continue;
    seen.add(meetup.id);
    const region = regionOfLocation(meetup.location ?? '');
    const topic = (meetup.topic ?? '').trim();
    if (!region || !topic) {
      unplaced += 1;
      continue;
    }
    placed.set(meetup.id, {
      topic, region, title: meetup.title ?? '',
      goingCount: Math.max(0, meetup.goingCount ?? 0),
      startsAt: starts,
    });
  }
  type Entry = {
    topic: string; region: string; interest: string;
    meetupIds: Set<string>; attendeeIds: Set<string>;
    going: number; myInterest: boolean;
    representativeMeetupId: string;
    representativeTitle: string; representativeAt: number;
  };
  const byTriple = new Map<string, Entry>();
  const attendeeIds = new Set<string>();
  const counted = new Set<string>();
  let unknown = 0;
  for (const attendee of input.attendees ?? []) {
    const meetup = placed.get(attendee.eventId);
    if (!meetup || !attendee.userId) continue;
    const pairKey = `${attendee.eventId}|${attendee.userId}`;
    if (counted.has(pairKey)) continue;
    counted.add(pairKey);
    attendeeIds.add(attendee.userId);
    const interests = uniqueLabels(attendee.interests ?? []);
    if (interests.length === 0) {
      unknown += 1;
      continue;
    }
    for (const [key, interest] of interests) {
      const tripleKey = `${norm(meetup.topic)}|${norm(meetup.region)}|${key}`;
      const entry = byTriple.get(tripleKey) ?? {
        topic: meetup.topic, region: meetup.region, interest,
        meetupIds: new Set<string>(),
        attendeeIds: new Set<string>(),
        going: 0, myInterest: mine.has(key),
        representativeMeetupId: '',
        representativeTitle: '', representativeAt: Infinity,
      };
      if (!entry.meetupIds.has(attendee.eventId)) {
        entry.meetupIds.add(attendee.eventId);
        entry.going += meetup.goingCount;
        if (meetup.startsAt < entry.representativeAt) {
          entry.representativeAt = meetup.startsAt;
          entry.representativeMeetupId = attendee.eventId;
          entry.representativeTitle = meetup.title;
        }
      }
      entry.attendeeIds.add(attendee.userId);
      byTriple.set(tripleKey, entry);
    }
  }
  const rows = [...byTriple.values()]
    .sort((a, b) => b.attendeeIds.size - a.attendeeIds.size
      || b.meetupIds.size - a.meetupIds.size
      || `${norm(a.topic)}|${norm(a.region)}|${norm(a.interest)}`
        .localeCompare(
          `${norm(b.topic)}|${norm(b.region)}|${norm(b.interest)}`))
    .slice(0, 5)
    .map((entry): MtriRow => ({
      topic: entry.topic,
      region: entry.region,
      interest: entry.interest,
      meetups: entry.meetupIds.size,
      attendees: entry.attendeeIds.size,
      going: entry.going,
      sharePercent: share(entry.attendeeIds.size, attendeeIds.size),
      myInterest: entry.myInterest,
      representativeMeetupId: entry.representativeMeetupId,
      representativeTitle: entry.representativeTitle,
    }));
  return {
    rows,
    meetups28d: placed.size,
    triples: byTriple.size,
    attendees: attendeeIds.size,
    unplaced,
    unknown,
    quiet: input.attendees === null || byTriple.size === 0,
  };
}

// --- 3-5. Interest x region follow tiers ---------------------------------

export type IrfsRow = {
  interest: string;
  city: string;
  members: number;
  mutual: number;
  following: number;
  follower: number;
  none: number;
  connectedSharePercent: number;
  sharePercent: number;
  activity: number;
  completed: number;
  myInterest: boolean;
  myCity: boolean;
};

export type Irfs = {
  rows: IrfsRow[];
  members: number;
  connected: number;
  mutual: number;
  pairs: number;
  unknown: number;
  connectedSharePercent: number;
  quiet: boolean;
};

function summarizeInterestRegionFollow(input: {
  people: {
    userId: string; interests: string[]; city: string;
    activity?: number; completed?: boolean;
  }[];
  myUserId: string | null;
  myInterests: string[];
  myCity: string;
  links: FollowLink[] | null;
}): Irfs {
  const tiers = followTiers(input.myUserId, input.links);
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  const myCity = norm(input.myCity);
  type Entry = {
    interest: string; city: string;
    memberIds: Set<string>;
    tierIds: Record<FollowTier, Set<string>>;
    activity: number; completed: number;
    myInterest: boolean; myCity: boolean;
  };
  const byPair = new Map<string, Entry>();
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
    const interests = uniqueLabels(person.interests ?? []);
    const city = (person.city ?? '').trim();
    if (interests.length === 0 || !city) {
      unknown += 1;
      continue;
    }
    for (const [key, label] of interests) {
      const pairKey = `${key}|${norm(city)}`;
      const entry = byPair.get(pairKey) ?? {
        interest: label, city,
        memberIds: new Set<string>(),
        tierIds: {
          mutual: new Set<string>(),
          following: new Set<string>(),
          follower: new Set<string>(),
          none: new Set<string>(),
        },
        activity: 0, completed: 0,
        myInterest: mine.has(key),
        myCity: myCity !== '' && norm(city) === myCity,
      };
      if (!entry.memberIds.has(person.userId)) {
        entry.memberIds.add(person.userId);
        entry.tierIds[tier].add(person.userId);
        entry.activity += Math.max(0, person.activity ?? 0);
        if (person.completed) entry.completed += 1;
      }
      byPair.set(pairKey, entry);
    }
  }
  const connectedOf = (entry: Entry) => entry.memberIds.size
    - entry.tierIds.none.size;
  const rows = [...byPair.values()]
    .sort((a, b) => connectedOf(b) - connectedOf(a)
      || b.memberIds.size - a.memberIds.size
      || `${norm(a.interest)}|${norm(a.city)}`
        .localeCompare(`${norm(b.interest)}|${norm(b.city)}`))
    .slice(0, 5)
    .map((entry): IrfsRow => ({
      interest: entry.interest,
      city: entry.city,
      members: entry.memberIds.size,
      mutual: entry.tierIds.mutual.size,
      following: entry.tierIds.following.size,
      follower: entry.tierIds.follower.size,
      none: entry.tierIds.none.size,
      connectedSharePercent: share(
        connectedOf(entry), entry.memberIds.size),
      sharePercent: share(entry.memberIds.size, members),
      activity: entry.activity,
      completed: entry.completed,
      myInterest: entry.myInterest,
      myCity: entry.myCity,
    }));
  return {
    rows,
    members,
    connected,
    mutual,
    pairs: byPair.size,
    unknown,
    connectedSharePercent: share(connected, members),
    quiet: tiers === null || members === 0,
  };
}

export function summarizeAirfs(input: {
  attendees: { userId: string; interests: string[]; city: string }[];
  myUserId: string | null;
  myInterests: string[];
  myCity: string;
  links: FollowLink[] | null;
}): Irfs {
  return summarizeInterestRegionFollow({
    people: input.attendees,
    myUserId: input.myUserId,
    myInterests: input.myInterests,
    myCity: input.myCity,
    links: input.links,
  });
}

export function summarizeMirfs(input: {
  members: { userId: string; interests: string[]; city: string }[];
  myUserId: string | null;
  myInterests: string[];
  myCity: string;
  links: FollowLink[] | null;
}): Irfs {
  return summarizeInterestRegionFollow({
    people: input.members,
    myUserId: input.myUserId,
    myInterests: input.myInterests,
    myCity: input.myCity,
    links: input.links,
  });
}

export function summarizePirfs(input: {
  participants: {
    userId: string; interests: string[]; city: string;
    checkinCount: number; completed: boolean;
  }[];
  myUserId: string | null;
  myInterests: string[];
  myCity: string;
  links: FollowLink[] | null;
}): Irfs {
  return summarizeInterestRegionFollow({
    people: input.participants.map((participant) => ({
      userId: participant.userId,
      interests: participant.interests,
      city: participant.city,
      activity: participant.checkinCount,
      completed: participant.completed,
    })),
    myUserId: input.myUserId,
    myInterests: input.myInterests,
    myCity: input.myCity,
    links: input.links,
  });
}

// --- 6. My group hashtag summary ------------------------------------------

export type MghsRow = {
  tag: string;
  groups: number;
  hosting: number;
  member: number;
  sharePercent: number;
  latestName: string;
};

export type Mghs = {
  rows: MghsRow[];
  taggedGroups: number;
  myGroups: number;
  kinds: number;
  untagged: number;
  quiet: boolean;
};

export function summarizeMghs(input: {
  groups: {
    id: string; name: string; description: string;
    myStatus: string; hosting: boolean;
    sample?: boolean; seed?: boolean; status?: string;
  }[];
}): Mghs {
  type Entry = {
    tag: string; groupIds: Set<string>;
    hosting: number; member: number; latestName: string;
  };
  const byTag = new Map<string, Entry>();
  const seen = new Set<string>();
  let taggedGroups = 0;
  let myGroups = 0;
  let untagged = 0;
  for (const group of input.groups) {
    if (!group.id || seen.has(group.id) || group.sample
      || group.seed || group.status === 'archived') continue;
    if (!group.hosting && group.myStatus !== 'active') continue;
    seen.add(group.id);
    myGroups += 1;
    const tags = publicTags(
      `${group.name ?? ''} ${group.description ?? ''}`);
    if (tags.length === 0) {
      untagged += 1;
      continue;
    }
    taggedGroups += 1;
    for (const tag of tags) {
      const key = norm(tag);
      const entry = byTag.get(key) ?? {
        tag, groupIds: new Set<string>(),
        hosting: 0, member: 0, latestName: '',
      };
      if (!entry.groupIds.has(group.id)) {
        entry.groupIds.add(group.id);
        if (group.hosting) entry.hosting += 1;
        else entry.member += 1;
        if (!entry.latestName) entry.latestName = group.name ?? '';
      }
      byTag.set(key, entry);
    }
  }
  const rows = [...byTag.values()]
    .sort((a, b) => b.groupIds.size - a.groupIds.size
      || b.hosting - a.hosting
      || norm(a.tag).localeCompare(norm(b.tag)))
    .slice(0, 5)
    .map((entry): MghsRow => ({
      tag: entry.tag,
      groups: entry.groupIds.size,
      hosting: entry.hosting,
      member: entry.member,
      sharePercent: share(entry.groupIds.size, myGroups),
      latestName: entry.latestName,
    }));
  return {
    rows,
    taggedGroups,
    myGroups,
    kinds: byTag.size,
    untagged,
    quiet: myGroups === 0,
  };
}

// --- Admin aggregates ------------------------------------------------------

export type Batch95AdminMetrics = {
  cthsComments30d: number | null;
  cthsPairs30d: number | null;
  cthsAuthors30d: number | null;
  mtriMeetups28d: number | null;
  mtriTriples28d: number | null;
  mtriAttendees28d: number | null;
  airfsMembers: number | null;
  airfsPairs: number | null;
  airfsFollowPairs: number | null;
  mirfsMembers: number | null;
  mirfsPairs: number | null;
  mirfsFollowPairs: number | null;
  pirfsMembers: number | null;
  pirfsPairs: number | null;
  pirfsFollowPairs: number | null;
  mghsGroups: number | null;
  mghsTags: number | null;
  mghsMembers: number | null;
};

export const BATCH95_ADMIN_UNAVAILABLE: Batch95AdminMetrics = {
  cthsComments30d: null, cthsPairs30d: null, cthsAuthors30d: null,
  mtriMeetups28d: null, mtriTriples28d: null, mtriAttendees28d: null,
  airfsMembers: null, airfsPairs: null, airfsFollowPairs: null,
  mirfsMembers: null, mirfsPairs: null, mirfsFollowPairs: null,
  pirfsMembers: null, pirfsPairs: null, pirfsFollowPairs: null,
  mghsGroups: null, mghsTags: null, mghsMembers: null,
};

type AdminPerson = {
  userId: string; interests: string[]; city: string;
};

/** Placed members and interest-city pairs of a population,
 *  plus active follow pairs inside it. Counts only. */
function populationCounts(
  people: AdminPerson[],
  follows: { followerId: string; followedId: string;
    status: string }[] | null,
): { members: number; pairs: number;
  followPairs: number | null } {
  const placed = new Map<string, AdminPerson>();
  for (const person of people) {
    if (!person.userId || placed.has(person.userId)) continue;
    if (uniqueLabels(person.interests ?? []).length === 0
      || !(person.city ?? '').trim()) continue;
    placed.set(person.userId, person);
  }
  const pairs = new Set<string>();
  for (const person of placed.values()) {
    for (const [key] of uniqueLabels(person.interests)) {
      pairs.add(`${key}|${norm(person.city)}`);
    }
  }
  let followPairs: number | null = null;
  if (follows !== null) {
    const counted = new Set<string>();
    for (const follow of follows) {
      if (follow.status && follow.status !== 'active') continue;
      if (!placed.has(follow.followerId)
        || !placed.has(follow.followedId)
        || follow.followerId === follow.followedId) continue;
      counted.add(
        [follow.followerId, follow.followedId].sort().join('|'));
    }
    followPairs = counted.size;
  }
  return { members: placed.size, pairs: pairs.size, followPairs };
}

export function summarizeBatch95AdminMetrics(input: {
  posts: {
    id: string; userId: string; body: string;
    createdAt: string; commentCount: number; topics: string[];
  }[] | null;
  postTopicsKnown: boolean;
  meetups: {
    id: string; topic: string; startsAt: string;
    location: string | null; seed?: boolean;
  }[] | null;
  meetupTopicKnown: boolean;
  rsvps: {
    eventId: string; userId: string; status: string;
  }[] | null;
  members: {
    communityId: string; userId: string; status: string;
  }[] | null;
  participants: { challengeId: string; userId: string }[] | null;
  profiles: {
    id: string; city: string; interests: string[];
    visibility?: string | null;
  }[] | null;
  profileCityKnown: boolean;
  profileInterestsKnown: boolean;
  follows: {
    followerId: string; followedId: string; status: string;
  }[] | null;
  groups: {
    id: string; name: string; description: string;
    status?: string; seed?: boolean;
  }[] | null;
  groupDescriptionKnown: boolean;
  now?: Date;
}): Batch95AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch95AdminMetrics = { ...BATCH95_ADMIN_UNAVAILABLE };

  // 1. Comments on readable posts of the last 30 days that
  // carry a topic and a hashtag, their pairs and authors.
  // Bodies are scanned for hashtags only, never reported.
  if (input.posts !== null && input.postTopicsKnown) {
    const summary = summarizeCths({
      posts: input.posts.map((post) => ({
        id: post.id, authorId: post.userId, body: post.body,
        createdAt: post.createdAt,
        commentCount: post.commentCount,
        topics: post.topics, sample: false,
      })),
      now,
    });
    metrics.cthsComments30d = summary.rows.length === 0
      && summary.pairs === 0 ? 0
      : input.posts.reduce((total, post) => {
        const created = timeOf(post.createdAt);
        if (!Number.isFinite(created) || created > now.getTime()
          || created < now.getTime() - 30 * DAY_MS) return total;
        if (uniqueLabels(post.topics ?? []).length === 0
          || publicTags(post.body).length === 0) return total;
        return total + Math.max(0, post.commentCount ?? 0);
      }, 0);
    metrics.cthsPairs30d = summary.pairs;
    metrics.cthsAuthors30d = summary.authors;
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
  const personOf = (userId: string): AdminPerson => ({
    userId,
    interests: profileOf.get(userId)?.interests ?? [],
    city: profileOf.get(userId)?.city ?? '',
  });

  // 2. Meetups of the next 28 days placed by topic, region
  // and going-attendee interest, their triples, attendees.
  if (input.meetups !== null && input.meetupTopicKnown
    && input.rsvps !== null && input.profiles !== null
    && input.profileInterestsKnown) {
    const summary = summarizeMtri({
      meetups: input.meetups.map((meetup) => ({
        id: meetup.id, topic: meetup.topic, title: '',
        startsAt: meetup.startsAt, location: meetup.location,
        goingCount: 0, sample: false, seed: meetup.seed,
      })),
      attendees: input.rsvps
        .filter((rsvp) => rsvp.status === 'going')
        .map((rsvp) => ({
          eventId: rsvp.eventId,
          userId: rsvp.userId,
          interests: profileOf.get(rsvp.userId)?.interests ?? [],
        })),
      myInterests: [],
      now,
    });
    metrics.mtriMeetups28d = summary.meetups28d;
    metrics.mtriTriples28d = summary.triples;
    metrics.mtriAttendees28d = summary.attendees;
  }

  // 3. Going attendees of upcoming meetups placed by
  // interest and city, their pairs and follow pairs.
  if (input.meetups !== null && input.rsvps !== null
    && profileKnown) {
    const upcoming = new Set<string>();
    for (const meetup of input.meetups) {
      if (meetup.seed) continue;
      const starts = timeOf(meetup.startsAt);
      if (Number.isFinite(starts) && starts >= now.getTime()) {
        upcoming.add(meetup.id);
      }
    }
    const people = input.rsvps
      .filter((rsvp) => rsvp.status === 'going'
        && upcoming.has(rsvp.eventId))
      .map((rsvp) => personOf(rsvp.userId));
    const counts = populationCounts(people, input.follows);
    metrics.airfsMembers = counts.members;
    metrics.airfsPairs = counts.pairs;
    metrics.airfsFollowPairs = counts.followPairs;
  }

  // 4. Active group members placed by interest and city.
  if (input.members !== null && profileKnown) {
    const people = input.members
      .filter((member) => !member.status
        || member.status === 'active')
      .map((member) => personOf(member.userId));
    const counts = populationCounts(people, input.follows);
    metrics.mirfsMembers = counts.members;
    metrics.mirfsPairs = counts.pairs;
    metrics.mirfsFollowPairs = counts.followPairs;
  }

  // 5. Challenge participants placed by interest and city.
  if (input.participants !== null && profileKnown) {
    const people = input.participants
      .map((participant) => personOf(participant.userId));
    const counts = populationCounts(people, input.follows);
    metrics.pirfsMembers = counts.members;
    metrics.pirfsPairs = counts.pairs;
    metrics.pirfsFollowPairs = counts.followPairs;
  }

  // 6. Hashtagged groups, their tag kinds and active
  // members. Names and descriptions are scanned for
  // hashtags only, never reported.
  if (input.groups !== null && input.groupDescriptionKnown) {
    const tags = new Set<string>();
    const taggedIds = new Set<string>();
    for (const group of input.groups) {
      if (group.seed || group.status === 'archived') continue;
      if (/^\[(Sample|샘플)\]/.test(group.name ?? '')) continue;
      const found = publicTags(
        `${group.name ?? ''} ${group.description ?? ''}`);
      if (found.length === 0) continue;
      taggedIds.add(group.id);
      for (const tag of found) tags.add(norm(tag));
    }
    metrics.mghsGroups = taggedIds.size;
    metrics.mghsTags = tags.size;
    if (input.members !== null) {
      const connected = new Set<string>();
      for (const member of input.members) {
        if ((!member.status || member.status === 'active')
          && taggedIds.has(member.communityId) && member.userId) {
          connected.add(member.userId);
        }
      }
      metrics.mghsMembers = connected.size;
    }
  }

  return metrics;
}
