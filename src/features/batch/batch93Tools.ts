import { extractHashtags } from '../feed/composeTools';

/**
 * Batch unit 93, six units in one PR, no migration:
 * 1. Feed photo topic x hashtag summary: photo posts of
 *    the last 30 days by topic and hashtag pair, with
 *    photo counts and reactions. Sample and scheduled
 *    posts and internal #MOA markers never count.
 * 2. Explore challenge topic x region follow summary:
 *    check-ins of the last 28 days by challenge topic and
 *    the member's declared city, with how many members of
 *    each pair I am connected to. Challenges have no
 *    region field, so only declared cities are used and
 *    private profiles stay unknown. Rejected check-ins
 *    and seed challenges never count.
 * 3. Meetup attendee interest x region summary.
 * 4. Group member interest x region summary.
 * 5. Challenge participant interest x region summary.
 *    Units 3-5 share one builder: declared interests by
 *    declared city, with my connections per pair. Only my
 *    own follow links are read; private or undeclared
 *    interests and cities stay unknown, never guessed.
 * 6. My meetup hashtag summary: hashtags in the titles
 *    and group descriptions of meetups I RSVPed to or
 *    host, starting within 90 days either way. Seed
 *    meetups and internal markers never count; text is
 *    scanned for hashtags only, never quoted.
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

function inPastWindow(time: number, now: Date, days: number): boolean {
  return Number.isFinite(time) && time <= now.getTime()
    && time >= now.getTime() - days * DAY_MS;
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

// --- 1. Feed photo topic x hashtag summary -------------------------------

export type PthsRow = {
  topic: string;
  tag: string;
  posts: number;
  photos: number;
  authors: number;
  reactions: number;
  multiPhoto: number;
  sharePercent: number;
  latestPostId: string;
};

export type Pths = {
  rows: PthsRow[];
  photoPosts30d: number;
  photos30d: number;
  pairs: number;
  topics: number;
  tags: number;
  untagged30d: number;
  quiet: boolean;
};

export function summarizePths(input: {
  posts: {
    id: string; authorId: string; body: string; createdAt: string;
    topics: string[]; imageUrls: string[]; likeCount: number;
    commentCount: number; sample?: boolean;
    scheduledAt?: string | null;
  }[];
  now?: Date;
}): Pths {
  const now = input.now ?? new Date();
  type Entry = {
    topic: string; tag: string; posts: number; photos: number;
    authorIds: Set<string>; reactions: number; multiPhoto: number;
    latestPostId: string; latestAt: number;
  };
  const byPair = new Map<string, Entry>();
  const seen = new Set<string>();
  const topicKinds = new Set<string>();
  const tagKinds = new Set<string>();
  let photoPosts30d = 0;
  let photos30d = 0;
  let untagged30d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.sample
      || post.scheduledAt) continue;
    const photoCount = (post.imageUrls ?? []).length;
    if (photoCount === 0) continue;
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
    photoPosts30d += 1;
    photos30d += photoCount;
    const reactions = Math.max(0, post.likeCount ?? 0)
      + Math.max(0, post.commentCount ?? 0);
    for (const topic of topics) {
      topicKinds.add(topic);
      for (const tag of tags) {
        tagKinds.add(norm(tag));
        const key = `${topic}|${norm(tag)}`;
        const entry = byPair.get(key) ?? {
          topic, tag, posts: 0, photos: 0,
          authorIds: new Set<string>(), reactions: 0,
          multiPhoto: 0, latestPostId: '', latestAt: 0,
        };
        entry.posts += 1;
        entry.photos += photoCount;
        if (post.authorId) entry.authorIds.add(post.authorId);
        entry.reactions += reactions;
        if (photoCount > 1) entry.multiPhoto += 1;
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
    .map((entry): PthsRow => ({
      topic: entry.topic,
      tag: entry.tag,
      posts: entry.posts,
      photos: entry.photos,
      authors: entry.authorIds.size,
      reactions: entry.reactions,
      multiPhoto: entry.multiPhoto,
      sharePercent: share(entry.posts, photoPosts30d),
      latestPostId: entry.latestPostId,
    }));
  return {
    rows,
    photoPosts30d,
    photos30d,
    pairs: byPair.size,
    topics: topicKinds.size,
    tags: tagKinds.size,
    untagged30d,
    quiet: rows.length === 0,
  };
}

// --- 2. Explore challenge topic x region follow summary ------------------

export type CtrfsRow = {
  topic: string;
  region: string;
  checkins: number;
  members: number;
  connected: number;
  mutual: number;
  challenges: number;
  connectedSharePercent: number;
  sharePercent: number;
  mine: boolean;
  representativeChallengeId: string;
  representativeTitle: string;
};

export type Ctrfs = {
  rows: CtrfsRow[];
  checkins28d: number;
  members: number;
  connected: number;
  mutual: number;
  pairs: number;
  unknown: number;
  connectedSharePercent: number;
  quiet: boolean;
};

export function summarizeCtrfs(input: {
  challenges: {
    id: string; title: string; topic: string; seed?: boolean;
  }[];
  checkins: {
    id?: string; challengeId: string; userId: string;
    createdAt: string; reviewStatus?: string | null;
  }[];
  /** Declared city per member; private profiles are absent
   *  or empty here and stay unknown. */
  cities: Record<string, string>;
  myUserId: string | null;
  myCity: string;
  links: FollowLink[] | null;
  now?: Date;
}): Ctrfs {
  const now = input.now ?? new Date();
  const tiers = followTiers(input.myUserId, input.links);
  const challengeById = new Map(
    input.challenges.filter((c) => c.id && !c.seed)
      .map((c) => [c.id, c]));
  const myCity = norm(input.myCity);
  type Entry = {
    topic: string; region: string; checkins: number;
    memberIds: Set<string>; connectedIds: Set<string>;
    mutualIds: Set<string>; challengeIds: Set<string>;
    mine: boolean; representativeChallengeId: string;
    representativeTitle: string; representativeCheckins: number;
  };
  const byPair = new Map<string, Entry>();
  const perChallenge = new Map<string, number>();
  const memberIds = new Set<string>();
  const connectedIds = new Set<string>();
  const mutualIds = new Set<string>();
  let checkins28d = 0;
  let unknown = 0;
  for (const checkin of input.checkins) {
    if (checkin.reviewStatus === 'rejected' || !checkin.userId
      || checkin.userId === input.myUserId) continue;
    const challenge = challengeById.get(checkin.challengeId);
    if (!challenge) continue;
    if (!inPastWindow(timeOf(checkin.createdAt), now, 28)) continue;
    const topic = norm(challenge.topic);
    const region = (input.cities[checkin.userId] ?? '').trim();
    if (!topic || !region) {
      unknown += 1;
      continue;
    }
    checkins28d += 1;
    memberIds.add(checkin.userId);
    const tier = tiers?.get(checkin.userId) ?? 'none';
    if (tier !== 'none') connectedIds.add(checkin.userId);
    if (tier === 'mutual') mutualIds.add(checkin.userId);
    const key = `${topic}|${norm(region)}`;
    const entry = byPair.get(key) ?? {
      topic, region, checkins: 0, memberIds: new Set<string>(),
      connectedIds: new Set<string>(), mutualIds: new Set<string>(),
      challengeIds: new Set<string>(),
      mine: myCity !== '' && norm(region) === myCity,
      representativeChallengeId: '', representativeTitle: '',
      representativeCheckins: 0,
    };
    entry.checkins += 1;
    entry.memberIds.add(checkin.userId);
    if (tier !== 'none') entry.connectedIds.add(checkin.userId);
    if (tier === 'mutual') entry.mutualIds.add(checkin.userId);
    entry.challengeIds.add(challenge.id);
    const own = (perChallenge.get(`${key}|${challenge.id}`) ?? 0) + 1;
    perChallenge.set(`${key}|${challenge.id}`, own);
    if (own > entry.representativeCheckins) {
      entry.representativeCheckins = own;
      entry.representativeChallengeId = challenge.id;
      entry.representativeTitle = challenge.title;
    }
    byPair.set(key, entry);
  }
  const rows = [...byPair.values()]
    .sort((a, b) => b.checkins - a.checkins
      || b.connectedIds.size - a.connectedIds.size
      || `${a.topic}|${norm(a.region)}`
        .localeCompare(`${b.topic}|${norm(b.region)}`))
    .slice(0, 5)
    .map((entry): CtrfsRow => ({
      topic: entry.topic,
      region: entry.region,
      checkins: entry.checkins,
      members: entry.memberIds.size,
      connected: entry.connectedIds.size,
      mutual: entry.mutualIds.size,
      challenges: entry.challengeIds.size,
      connectedSharePercent: share(
        entry.connectedIds.size, entry.memberIds.size),
      sharePercent: share(entry.checkins, checkins28d),
      mine: entry.mine,
      representativeChallengeId: entry.representativeChallengeId,
      representativeTitle: entry.representativeTitle,
    }));
  return {
    rows,
    checkins28d,
    members: memberIds.size,
    connected: connectedIds.size,
    mutual: mutualIds.size,
    pairs: byPair.size,
    unknown,
    connectedSharePercent: share(connectedIds.size, memberIds.size),
    quiet: tiers === null || checkins28d === 0,
  };
}

// --- 3/4/5. Interest x region summary ------------------------------------

export type IrsRow = {
  interest: string;
  city: string;
  members: number;
  connected: number;
  mutual: number;
  activity: number;
  completed: number;
  connectedSharePercent: number;
  sharePercent: number;
  myInterest: boolean;
  myCity: boolean;
};

export type Irs = {
  rows: IrsRow[];
  members: number;
  connected: number;
  mutual: number;
  pairs: number;
  unknown: number;
  connectedSharePercent: number;
  quiet: boolean;
};

function summarizeInterestRegion(input: {
  people: {
    userId: string; interests: string[]; city: string;
    activity?: number; completed?: boolean;
  }[];
  myUserId: string | null;
  myInterests: string[];
  myCity: string;
  links: FollowLink[] | null;
}): Irs {
  const tiers = followTiers(input.myUserId, input.links);
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  const myCity = norm(input.myCity);
  type Entry = {
    interest: string; city: string; memberIds: Set<string>;
    connectedIds: Set<string>; mutualIds: Set<string>;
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
    const interests = [...new Map(
      (person.interests ?? [])
        .map((value) => [norm(value), value.trim()] as const)
        .filter(([key]) => key),
    ).entries()];
    const city = (person.city ?? '').trim();
    if (interests.length === 0 || !city) {
      unknown += 1;
      continue;
    }
    for (const [key, label] of interests) {
      const pairKey = `${key}|${norm(city)}`;
      const entry = byPair.get(pairKey) ?? {
        interest: label, city, memberIds: new Set<string>(),
        connectedIds: new Set<string>(), mutualIds: new Set<string>(),
        activity: 0, completed: 0,
        myInterest: mine.has(key),
        myCity: myCity !== '' && norm(city) === myCity,
      };
      if (!entry.memberIds.has(person.userId)) {
        entry.memberIds.add(person.userId);
        entry.activity += Math.max(0, person.activity ?? 0);
        if (person.completed) entry.completed += 1;
        if (tier !== 'none') entry.connectedIds.add(person.userId);
        if (tier === 'mutual') entry.mutualIds.add(person.userId);
      }
      byPair.set(pairKey, entry);
    }
  }
  const rows = [...byPair.values()]
    .sort((a, b) => b.memberIds.size - a.memberIds.size
      || b.connectedIds.size - a.connectedIds.size
      || `${norm(a.interest)}|${norm(a.city)}`
        .localeCompare(`${norm(b.interest)}|${norm(b.city)}`))
    .slice(0, 5)
    .map((entry): IrsRow => ({
      interest: entry.interest,
      city: entry.city,
      members: entry.memberIds.size,
      connected: entry.connectedIds.size,
      mutual: entry.mutualIds.size,
      activity: entry.activity,
      completed: entry.completed,
      connectedSharePercent: share(
        entry.connectedIds.size, entry.memberIds.size),
      sharePercent: share(entry.memberIds.size, members),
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

export function summarizeAirs(input: {
  attendees: { userId: string; interests: string[]; city: string }[];
  myUserId: string | null;
  myInterests: string[];
  myCity: string;
  links: FollowLink[] | null;
}): Irs {
  return summarizeInterestRegion({
    people: input.attendees,
    myUserId: input.myUserId,
    myInterests: input.myInterests,
    myCity: input.myCity,
    links: input.links,
  });
}

export function summarizeMirs(input: {
  members: { userId: string; interests: string[]; city: string }[];
  myUserId: string | null;
  myInterests: string[];
  myCity: string;
  links: FollowLink[] | null;
}): Irs {
  return summarizeInterestRegion({
    people: input.members,
    myUserId: input.myUserId,
    myInterests: input.myInterests,
    myCity: input.myCity,
    links: input.links,
  });
}

export function summarizePirs(input: {
  participants: {
    userId: string; interests: string[]; city: string;
    checkinCount: number; completed: boolean;
  }[];
  myUserId: string | null;
  myInterests: string[];
  myCity: string;
  links: FollowLink[] | null;
}): Irs {
  return summarizeInterestRegion({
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

// --- 6. My meetup hashtag summary ----------------------------------------

export type MmhsRow = {
  tag: string;
  meetups: number;
  hosting: number;
  going: number;
  upcoming: number;
  sharePercent: number;
  latestTitle: string;
};

export type Mmhs = {
  rows: MmhsRow[];
  taggedMeetups: number;
  myMeetups: number;
  kinds: number;
  untagged: number;
  quiet: boolean;
};

export function summarizeMmhs(input: {
  meetups: {
    id: string; title: string; description: string;
    startsAt: string; myStatus: string; hosting: boolean;
    seed?: boolean;
  }[];
  now?: Date;
}): Mmhs {
  const now = input.now ?? new Date();
  type Entry = {
    tag: string; meetupIds: Set<string>; hosting: number;
    going: number; upcoming: number;
    latestTitle: string; latestAt: number;
  };
  const byTag = new Map<string, Entry>();
  const seen = new Set<string>();
  let taggedMeetups = 0;
  let myMeetups = 0;
  let untagged = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.seed) continue;
    if (!meetup.hosting && meetup.myStatus !== 'going'
      && meetup.myStatus !== 'waitlisted') continue;
    const starts = timeOf(meetup.startsAt);
    if (!Number.isFinite(starts)
      || starts < now.getTime() - 90 * DAY_MS
      || starts > now.getTime() + 90 * DAY_MS) continue;
    seen.add(meetup.id);
    myMeetups += 1;
    const tags = publicTags(
      `${meetup.title ?? ''} ${meetup.description ?? ''}`);
    if (tags.length === 0) {
      untagged += 1;
      continue;
    }
    taggedMeetups += 1;
    for (const tag of tags) {
      const key = norm(tag);
      const entry = byTag.get(key) ?? {
        tag, meetupIds: new Set<string>(), hosting: 0,
        going: 0, upcoming: 0, latestTitle: '', latestAt: 0,
      };
      if (!entry.meetupIds.has(meetup.id)) {
        entry.meetupIds.add(meetup.id);
        if (meetup.hosting) entry.hosting += 1;
        if (meetup.myStatus === 'going') entry.going += 1;
        if (starts >= now.getTime()) entry.upcoming += 1;
        if (starts >= entry.latestAt) {
          entry.latestAt = starts;
          entry.latestTitle = meetup.title ?? '';
        }
      }
      byTag.set(key, entry);
    }
  }
  const rows = [...byTag.values()]
    .sort((a, b) => b.meetupIds.size - a.meetupIds.size
      || b.upcoming - a.upcoming
      || norm(a.tag).localeCompare(norm(b.tag)))
    .slice(0, 5)
    .map((entry): MmhsRow => ({
      tag: entry.tag,
      meetups: entry.meetupIds.size,
      hosting: entry.hosting,
      going: entry.going,
      upcoming: entry.upcoming,
      sharePercent: share(entry.meetupIds.size, taggedMeetups),
      latestTitle: entry.latestTitle,
    }));
  return {
    rows,
    taggedMeetups,
    myMeetups,
    kinds: byTag.size,
    untagged,
    quiet: rows.length === 0,
  };
}

// --- Admin aggregates ----------------------------------------------------

export type Batch93AdminMetrics = {
  pthsPosts30d: number | null;
  pthsPairs30d: number | null;
  pthsAuthors30d: number | null;
  ctrfsCheckins28d: number | null;
  ctrfsPairs28d: number | null;
  ctrfsMembers28d: number | null;
  airsAttendeesUpcoming: number | null;
  airsPairsUpcoming: number | null;
  airsFollowPairsUpcoming: number | null;
  mirsMembersActive: number | null;
  mirsPairsActive: number | null;
  mirsFollowPairsActive: number | null;
  pirsParticipantsActive: number | null;
  pirsPairsActive: number | null;
  pirsFollowPairsActive: number | null;
  mmhsMeetups90d: number | null;
  mmhsTags90d: number | null;
  mmhsMembers90d: number | null;
};

export const BATCH93_ADMIN_UNAVAILABLE: Batch93AdminMetrics = {
  pthsPosts30d: null, pthsPairs30d: null, pthsAuthors30d: null,
  ctrfsCheckins28d: null, ctrfsPairs28d: null, ctrfsMembers28d: null,
  airsAttendeesUpcoming: null, airsPairsUpcoming: null,
  airsFollowPairsUpcoming: null,
  mirsMembersActive: null, mirsPairsActive: null,
  mirsFollowPairsActive: null,
  pirsParticipantsActive: null, pirsPairsActive: null,
  pirsFollowPairsActive: null,
  mmhsMeetups90d: null, mmhsTags90d: null, mmhsMembers90d: null,
};

/** Active follow pairs whose both ends sit in one shared
 *  bucket (same meetup, group or challenge). */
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

function interestRegionPairs(
  people: { userId: string; interests: string[]; city: string }[],
): number {
  const pairs = new Set<string>();
  for (const person of people) {
    const city = norm(person.city);
    if (!city) continue;
    for (const interest of person.interests ?? []) {
      const key = norm(interest);
      if (key) pairs.add(`${key}|${city}`);
    }
  }
  return pairs.size;
}

export function summarizeBatch93AdminMetrics(input: {
  posts: {
    id: string; authorId: string; body: string; createdAt: string;
    topics: string[]; photoCount: number;
  }[] | null;
  postTopicsKnown: boolean;
  postMediaKnown: boolean;
  challenges: {
    id: string; topic: string; seed?: boolean;
  }[] | null;
  challengeTopicKnown: boolean;
  checkins: {
    challengeId: string; userId: string; createdAt: string;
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
  meetups: {
    id: string; title: string; description: string;
    startsAt: string; createdBy: string; seed?: boolean;
  }[] | null;
  meetupDescriptionKnown: boolean;
  rsvps: {
    eventId: string; userId: string; status: string;
  }[] | null;
  members: {
    communityId: string; userId: string; status: string;
  }[] | null;
  participants: {
    challengeId: string; userId: string;
  }[] | null;
  now?: Date;
}): Batch93AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch93AdminMetrics = { ...BATCH93_ADMIN_UNAVAILABLE };

  // 1. Photo posts of the last 30 days with a topic and a
  // hashtag, their pairs and authors. Bodies are scanned
  // for hashtags only, never reported.
  if (input.posts !== null && input.postTopicsKnown
    && input.postMediaKnown) {
    const summary = summarizePths({
      posts: input.posts.map((post) => ({
        id: post.id, authorId: post.authorId, body: post.body,
        createdAt: post.createdAt, topics: post.topics,
        imageUrls: Array.from({ length: post.photoCount }, () => ''),
        likeCount: 0, commentCount: 0,
      })),
      now,
    });
    metrics.pthsPosts30d = summary.photoPosts30d;
    metrics.pthsPairs30d = summary.pairs;
    const authors = new Set<string>();
    for (const post of input.posts) {
      if (post.photoCount === 0
        || !inPastWindow(timeOf(post.createdAt), now, 30)) continue;
      if (publicTags(post.body).length === 0
        || (post.topics ?? []).filter((t) => norm(t)).length === 0) {
        continue;
      }
      if (post.authorId) authors.add(post.authorId);
    }
    metrics.pthsAuthors30d = authors.size;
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
  const peopleOf = (ids: Set<string>) => [...ids].map((userId) => ({
    userId,
    interests: profileOf.get(userId)?.interests ?? [],
    city: profileOf.get(userId)?.city ?? '',
  }));

  // 2. Check-ins of the last 28 days placed by challenge
  // topic and declared city, their pairs and members.
  if (input.challenges !== null && input.challengeTopicKnown
    && input.checkins !== null && input.profiles !== null
    && input.profileCityKnown) {
    const cities: Record<string, string> = {};
    for (const [id, profile] of profileOf) cities[id] = profile.city;
    const summary = summarizeCtrfs({
      challenges: input.challenges.map((challenge) => ({
        id: challenge.id, title: '', topic: challenge.topic,
        seed: challenge.seed,
      })),
      checkins: input.checkins,
      cities,
      myUserId: null,
      myCity: '',
      links: [],
      now,
    });
    metrics.ctrfsCheckins28d = summary.checkins28d;
    metrics.ctrfsPairs28d = summary.pairs;
    metrics.ctrfsMembers28d = summary.members;
  }

  const profileKnown = input.profiles !== null
    && input.profileCityKnown && input.profileInterestsKnown;

  // 3. Going attendees of upcoming meetups, their
  // interest-city pairs and follow pairs in one meetup.
  if (input.meetups !== null && input.rsvps !== null) {
    const upcoming = new Set(input.meetups
      .filter((meetup) => !meetup.seed
        && timeOf(meetup.startsAt) >= now.getTime())
      .map((meetup) => meetup.id));
    const buckets = new Map<string, Set<string>>();
    const attendees = new Set<string>();
    for (const rsvp of input.rsvps) {
      if (rsvp.status !== 'going' || !upcoming.has(rsvp.eventId)
        || !rsvp.userId) continue;
      attendees.add(rsvp.userId);
      const bucket = buckets.get(rsvp.eventId) ?? new Set<string>();
      bucket.add(rsvp.userId);
      buckets.set(rsvp.eventId, bucket);
    }
    metrics.airsAttendeesUpcoming = attendees.size;
    if (profileKnown) {
      metrics.airsPairsUpcoming = interestRegionPairs(
        peopleOf(attendees));
    }
    if (input.follows !== null) {
      metrics.airsFollowPairsUpcoming = sharedPairs(
        buckets, input.follows);
    }
  }

  // 4. Active group members, their interest-city pairs and
  // follow pairs in one group.
  if (input.members !== null) {
    const buckets = new Map<string, Set<string>>();
    const active = new Set<string>();
    for (const member of input.members) {
      if (member.status && member.status !== 'active') continue;
      if (!member.userId) continue;
      active.add(member.userId);
      const bucket = buckets.get(member.communityId)
        ?? new Set<string>();
      bucket.add(member.userId);
      buckets.set(member.communityId, bucket);
    }
    metrics.mirsMembersActive = active.size;
    if (profileKnown) {
      metrics.mirsPairsActive = interestRegionPairs(peopleOf(active));
    }
    if (input.follows !== null) {
      metrics.mirsFollowPairsActive = sharedPairs(
        buckets, input.follows);
    }
  }

  // 5. Challenge participants, their interest-city pairs
  // and follow pairs in one challenge.
  if (input.participants !== null) {
    const buckets = new Map<string, Set<string>>();
    const active = new Set<string>();
    for (const participant of input.participants) {
      if (!participant.userId) continue;
      active.add(participant.userId);
      const bucket = buckets.get(participant.challengeId)
        ?? new Set<string>();
      bucket.add(participant.userId);
      buckets.set(participant.challengeId, bucket);
    }
    metrics.pirsParticipantsActive = active.size;
    if (profileKnown) {
      metrics.pirsPairsActive = interestRegionPairs(peopleOf(active));
    }
    if (input.follows !== null) {
      metrics.pirsFollowPairsActive = sharedPairs(
        buckets, input.follows);
    }
  }

  // 6. Hashtagged meetups starting within 90 days either
  // way, their tag kinds and connected members. Titles and
  // descriptions are scanned for hashtags only.
  if (input.meetups !== null && input.meetupDescriptionKnown) {
    const tags = new Set<string>();
    const taggedIds = new Set<string>();
    for (const meetup of input.meetups) {
      if (meetup.seed) continue;
      const starts = timeOf(meetup.startsAt);
      if (!Number.isFinite(starts)
        || starts < now.getTime() - 90 * DAY_MS
        || starts > now.getTime() + 90 * DAY_MS) continue;
      const found = publicTags(
        `${meetup.title ?? ''} ${meetup.description ?? ''}`);
      if (found.length === 0) continue;
      taggedIds.add(meetup.id);
      for (const tag of found) tags.add(norm(tag));
    }
    metrics.mmhsMeetups90d = taggedIds.size;
    metrics.mmhsTags90d = tags.size;
    if (input.rsvps !== null) {
      const connected = new Set<string>();
      for (const meetup of input.meetups) {
        if (taggedIds.has(meetup.id) && meetup.createdBy) {
          connected.add(meetup.createdBy);
        }
      }
      for (const rsvp of input.rsvps) {
        if (taggedIds.has(rsvp.eventId) && rsvp.userId
          && (rsvp.status === 'going'
            || rsvp.status === 'waitlisted')) {
          connected.add(rsvp.userId);
        }
      }
      metrics.mmhsMembers90d = connected.size;
    }
  }

  return metrics;
}
