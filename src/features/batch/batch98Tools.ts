import { extractHashtags } from '../feed/composeTools';
import { regionOfLocation } from '../explore/exploreBrowse';
import {
  followTiers, type FollowLink, type FollowTier,
} from './batch95Tools';

/**
 * Batch unit 98, six units in one PR, no migration:
 * 1. Home my challenge hashtags this week: hashtags of
 *    challenges I joined or created that overlap the
 *    next 7 days. Seed challenges never count.
 * 2. Explore meetup topic x region x interest follow:
 *    meetups of the next 28 days split by going
 *    attendees' declared interests and my follow tier
 *    to them. Only my own links are read; private
 *    profiles stay unknown; sample and seed meetups
 *    never count.
 * 3. Review interest x city ranking: reviews of the
 *    last 28 days against the prior 28 days, tied
 *    ranks, by the author's declared interest and city.
 * 4. Board category x hashtag ranking: board posts of
 *    the last 14 days against the prior 14 days, tied
 *    ranks. Announcements and internal #MOA markers
 *    never count.
 * 5. Cheer photo ranking: members whose photo check-ins
 *    drew cheers in the last 14 days against the prior
 *    14 days, tied ranks. Rejected check-ins and cheers
 *    on my own check-in from myself never count, and
 *    cheer text is never summarized.
 * 6. My follower hashtag summary: hashtags in posts of
 *    the last 90 days by members who follow me. Post
 *    text is scanned for hashtags only, never quoted.
 * Admin aggregates are counts only; a null input keeps
 * its metrics null instead of a fake 0. Names, titles,
 * topics, tags, city names and bodies are never
 * reported.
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

function movementOf(
  rank: number, priorRank: number | null,
): number | null {
  return priorRank === null ? null : priorRank - rank;
}

// --- 1. Home my challenge hashtags this week ------------------------------

export type HchtwRow = {
  tag: string;
  challenges: number;
  hosting: number;
  joined: number;
  sharePercent: number;
  nextChallengeId: string;
  nextTitle: string;
};

export type Hchtw = {
  rows: HchtwRow[];
  taggedChallenges: number;
  myChallenges7d: number;
  kinds: number;
  untagged: number;
  quiet: boolean;
};

export function summarizeHchtw(input: {
  challenges: {
    id: string; title: string; description: string;
    startsOn: string; endsOn: string;
    joined: boolean; mine: boolean; seed?: boolean;
  }[];
  now?: Date;
}): Hchtw {
  const now = input.now ?? new Date();
  type Entry = {
    tag: string; challengeIds: Set<string>;
    hosting: number; joined: number;
    nextChallengeId: string; nextTitle: string;
    nextEndsAt: number;
  };
  const byTag = new Map<string, Entry>();
  const seen = new Set<string>();
  let taggedChallenges = 0;
  let myChallenges7d = 0;
  let untagged = 0;
  for (const challenge of input.challenges) {
    if (!challenge.id || seen.has(challenge.id)
      || challenge.seed) continue;
    if (!challenge.mine && !challenge.joined) continue;
    const starts = timeOf(challenge.startsOn);
    const ends = timeOf(challenge.endsOn);
    if (!Number.isFinite(starts) || !Number.isFinite(ends)
      || ends < now.getTime() - DAY_MS
      || starts > now.getTime() + 7 * DAY_MS) continue;
    seen.add(challenge.id);
    myChallenges7d += 1;
    const tags = publicTags(
      `${challenge.title ?? ''} ${challenge.description ?? ''}`);
    if (tags.length === 0) {
      untagged += 1;
      continue;
    }
    taggedChallenges += 1;
    for (const tag of tags) {
      const key = norm(tag);
      const entry = byTag.get(key) ?? {
        tag, challengeIds: new Set<string>(),
        hosting: 0, joined: 0,
        nextChallengeId: '', nextTitle: '',
        nextEndsAt: Infinity,
      };
      if (!entry.challengeIds.has(challenge.id)) {
        entry.challengeIds.add(challenge.id);
        if (challenge.mine) entry.hosting += 1;
        else entry.joined += 1;
        if (ends < entry.nextEndsAt) {
          entry.nextEndsAt = ends;
          entry.nextChallengeId = challenge.id;
          entry.nextTitle = challenge.title ?? '';
        }
      }
      byTag.set(key, entry);
    }
  }
  const rows = [...byTag.values()]
    .sort((a, b) => b.challengeIds.size - a.challengeIds.size
      || b.hosting - a.hosting
      || norm(a.tag).localeCompare(norm(b.tag)))
    .slice(0, 5)
    .map((entry): HchtwRow => ({
      tag: entry.tag,
      challenges: entry.challengeIds.size,
      hosting: entry.hosting,
      joined: entry.joined,
      sharePercent: share(entry.challengeIds.size, myChallenges7d),
      nextChallengeId: entry.nextChallengeId,
      nextTitle: entry.nextTitle,
    }));
  return {
    rows,
    taggedChallenges,
    myChallenges7d,
    kinds: byTag.size,
    untagged,
    quiet: myChallenges7d === 0,
  };
}

// --- 2. Explore meetup topic x region x interest follow -------------------

export type MtrifRow = {
  topic: string;
  region: string;
  interest: string;
  meetups: number;
  attendees: number;
  mutual: number;
  following: number;
  follower: number;
  none: number;
  connectedSharePercent: number;
  sharePercent: number;
  myInterest: boolean;
  representativeMeetupId: string;
  representativeTitle: string;
};

export type Mtrif = {
  rows: MtrifRow[];
  meetups28d: number;
  triples: number;
  attendees: number;
  connected: number;
  connectedSharePercent: number;
  unplaced: number;
  unknown: number;
  quiet: boolean;
};

export function summarizeMtrif(input: {
  meetups: {
    id: string; topic: string; title: string;
    startsAt: string; location: string | null;
    sample: boolean; seed?: boolean;
  }[];
  /** Going attendees per meetup with declared interests;
   *  private profiles arrive with no interests. Null
   *  until the rows load. */
  attendees: {
    eventId: string; userId: string; interests: string[];
  }[] | null;
  myUserId: string | null;
  myInterests: string[];
  links: FollowLink[] | null;
  now?: Date;
}): Mtrif {
  const now = input.now ?? new Date();
  const tiers = followTiers(input.myUserId, input.links);
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  const placed = new Map<string, {
    topic: string; region: string; title: string;
    startsAt: number;
  }>();
  const seen = new Set<string>();
  let unplaced = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    const starts = timeOf(meetup.startsAt);
    if (!Number.isFinite(starts) || starts < now.getTime()
      || starts >= now.getTime() + 28 * DAY_MS) continue;
    seen.add(meetup.id);
    const region = regionOfLocation(meetup.location ?? '');
    const topic = (meetup.topic ?? '').trim();
    if (!region || !topic) {
      unplaced += 1;
      continue;
    }
    placed.set(meetup.id, {
      topic, region, title: meetup.title ?? '', startsAt: starts,
    });
  }
  type Entry = {
    topic: string; region: string; interest: string;
    meetupIds: Set<string>; attendeeIds: Set<string>;
    tierIds: Record<FollowTier, Set<string>>;
    myInterest: boolean;
    representativeMeetupId: string;
    representativeTitle: string; representativeAt: number;
  };
  const byTriple = new Map<string, Entry>();
  const attendeeIds = new Set<string>();
  const connectedIds = new Set<string>();
  const counted = new Set<string>();
  let unknown = 0;
  for (const attendee of input.attendees ?? []) {
    const meetup = placed.get(attendee.eventId);
    if (!meetup || !attendee.userId
      || attendee.userId === input.myUserId) continue;
    const pairKey = `${attendee.eventId}|${attendee.userId}`;
    if (counted.has(pairKey)) continue;
    counted.add(pairKey);
    const interests = uniqueLabels(attendee.interests ?? []);
    if (interests.length === 0) {
      unknown += 1;
      continue;
    }
    attendeeIds.add(attendee.userId);
    const tier = tiers?.get(attendee.userId) ?? 'none';
    if (tier !== 'none') connectedIds.add(attendee.userId);
    for (const [key, interest] of interests) {
      const tripleKey = `${norm(meetup.topic)}|${norm(meetup.region)}|${key}`;
      const entry = byTriple.get(tripleKey) ?? {
        topic: meetup.topic, region: meetup.region, interest,
        meetupIds: new Set<string>(),
        attendeeIds: new Set<string>(),
        tierIds: {
          mutual: new Set<string>(),
          following: new Set<string>(),
          follower: new Set<string>(),
          none: new Set<string>(),
        },
        myInterest: mine.has(key),
        representativeMeetupId: '',
        representativeTitle: '', representativeAt: Infinity,
      };
      if (!entry.meetupIds.has(attendee.eventId)) {
        entry.meetupIds.add(attendee.eventId);
        if (meetup.startsAt < entry.representativeAt) {
          entry.representativeAt = meetup.startsAt;
          entry.representativeMeetupId = attendee.eventId;
          entry.representativeTitle = meetup.title;
        }
      }
      if (!entry.attendeeIds.has(attendee.userId)) {
        entry.attendeeIds.add(attendee.userId);
        entry.tierIds[tier].add(attendee.userId);
      }
      byTriple.set(tripleKey, entry);
    }
  }
  const connectedOf = (entry: Entry) => entry.attendeeIds.size
    - entry.tierIds.none.size;
  const rows = [...byTriple.values()]
    .sort((a, b) => connectedOf(b) - connectedOf(a)
      || b.attendeeIds.size - a.attendeeIds.size
      || b.meetupIds.size - a.meetupIds.size
      || `${norm(a.topic)}|${norm(a.region)}|${norm(a.interest)}`
        .localeCompare(
          `${norm(b.topic)}|${norm(b.region)}|${norm(b.interest)}`))
    .slice(0, 5)
    .map((entry): MtrifRow => ({
      topic: entry.topic,
      region: entry.region,
      interest: entry.interest,
      meetups: entry.meetupIds.size,
      attendees: entry.attendeeIds.size,
      mutual: entry.tierIds.mutual.size,
      following: entry.tierIds.following.size,
      follower: entry.tierIds.follower.size,
      none: entry.tierIds.none.size,
      connectedSharePercent: share(
        connectedOf(entry), entry.attendeeIds.size),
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
    connected: connectedIds.size,
    connectedSharePercent: share(
      connectedIds.size, attendeeIds.size),
    unplaced,
    unknown,
    quiet: tiers === null || input.attendees === null
      || rows.length === 0,
  };
}

// --- 3. Review interest x city ranking ------------------------------------

export type RirrRow = {
  rank: number;
  priorRank: number | null;
  movement: number | null;
  interest: string;
  city: string;
  authors: number;
  reviews28d: number;
  prior28d: number;
  averageRating: number;
  positive: number;
  sharePercent: number;
  myInterest: boolean;
  myCity: boolean;
};

export type Rirr = {
  rows: RirrRow[];
  reviews28d: number;
  prior28d: number;
  authors: number;
  pairs: number;
  unknown: number;
  quiet: boolean;
};

export function summarizeRirr(input: {
  reviews: {
    id: string; userId: string; rating: number;
    createdAt: string;
  }[];
  profiles: Record<string, { city: string; interests: string[] }>;
  myUserId: string | null;
  myInterests: string[];
  myCity: string;
  now?: Date;
}): Rirr {
  const now = input.now ?? new Date();
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  const myCity = norm(input.myCity);
  type Entry = {
    interest: string; city: string;
    authorIds: Set<string>;
    recentIds: Set<string>; priorIds: Set<string>;
    ratingTotal: number; positive: number;
    myInterest: boolean; myCity: boolean;
  };
  const byPair = new Map<string, Entry>();
  const seen = new Set<string>();
  const authorIds = new Set<string>();
  let reviews28d = 0;
  let prior28d = 0;
  let unknown = 0;
  for (const review of input.reviews) {
    if (!review.id || seen.has(review.id) || !review.userId
      || review.userId === input.myUserId) continue;
    const created = timeOf(review.createdAt);
    if (!Number.isFinite(created) || created > now.getTime()
      || created < now.getTime() - 56 * DAY_MS) continue;
    seen.add(review.id);
    const recent = created >= now.getTime() - 28 * DAY_MS;
    if (recent) {
      reviews28d += 1;
      authorIds.add(review.userId);
    } else {
      prior28d += 1;
    }
    const profile = input.profiles[review.userId];
    const interests = uniqueLabels(profile?.interests ?? []);
    const city = (profile?.city ?? '').trim();
    if (interests.length === 0 || !city) {
      if (recent) unknown += 1;
      continue;
    }
    for (const [key, label] of interests) {
      const pairKey = `${key}|${norm(city)}`;
      const entry = byPair.get(pairKey) ?? {
        interest: label, city,
        authorIds: new Set<string>(),
        recentIds: new Set<string>(), priorIds: new Set<string>(),
        ratingTotal: 0, positive: 0,
        myInterest: mine.has(key),
        myCity: myCity !== '' && norm(city) === myCity,
      };
      if (recent) {
        if (!entry.recentIds.has(review.id)) {
          entry.recentIds.add(review.id);
          entry.authorIds.add(review.userId);
          entry.ratingTotal += Math.max(0, review.rating ?? 0);
          if ((review.rating ?? 0) >= 4) entry.positive += 1;
        }
      } else {
        entry.priorIds.add(review.id);
      }
      byPair.set(pairKey, entry);
    }
  }
  const entries = [...byPair.values()]
    .filter((entry) => entry.recentIds.size > 0);
  const ranks = tiedRanks(entries, (entry) => entry.recentIds.size);
  const priorRanks = tiedRanks(
    [...byPair.values()], (entry) => entry.priorIds.size);
  const rows = entries
    .sort((a, b) => b.recentIds.size - a.recentIds.size
      || b.priorIds.size - a.priorIds.size
      || `${norm(a.interest)}|${norm(a.city)}`
        .localeCompare(`${norm(b.interest)}|${norm(b.city)}`))
    .slice(0, 5)
    .map((entry): RirrRow => {
      const rank = ranks.get(entry) ?? 0;
      const priorRank = priorRanks.get(entry) ?? null;
      return {
        rank,
        priorRank,
        movement: movementOf(rank, priorRank),
        interest: entry.interest,
        city: entry.city,
        authors: entry.authorIds.size,
        reviews28d: entry.recentIds.size,
        prior28d: entry.priorIds.size,
        averageRating: entry.recentIds.size === 0 ? 0
          : Math.round(
            (entry.ratingTotal / entry.recentIds.size) * 10) / 10,
        positive: entry.positive,
        sharePercent: share(entry.recentIds.size, reviews28d),
        myInterest: entry.myInterest,
        myCity: entry.myCity,
      };
    });
  return {
    rows,
    reviews28d,
    prior28d,
    authors: authorIds.size,
    pairs: entries.length,
    unknown,
    quiet: reviews28d === 0,
  };
}

// --- 4. Board category x hashtag ranking ----------------------------------

export type BchrRow = {
  rank: number;
  priorRank: number | null;
  movement: number | null;
  category: string;
  tag: string;
  posts14d: number;
  prior14d: number;
  authors: number;
  photoPosts: number;
  sharePercent: number;
  latestPostId: string;
};

export type Bchr = {
  rows: BchrRow[];
  tagged14d: number;
  prior14d: number;
  posts14d: number;
  pairs: number;
  untagged14d: number;
  quiet: boolean;
};

export function summarizeBchr(input: {
  posts: {
    id: string; userId: string; body: string;
    createdAt: string; kind: string; category: string;
    photoUrl?: string | null; photoPath?: string | null;
  }[];
  now?: Date;
}): Bchr {
  const now = input.now ?? new Date();
  type Entry = {
    category: string; tag: string;
    recentIds: Set<string>; priorIds: Set<string>;
    authorIds: Set<string>; photoPosts: number;
    latestPostId: string; latestAt: number;
  };
  const byPair = new Map<string, Entry>();
  const seen = new Set<string>();
  let tagged14d = 0;
  let prior14d = 0;
  let posts14d = 0;
  let untagged14d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id)
      || post.kind === 'announcement') continue;
    const created = timeOf(post.createdAt);
    if (!Number.isFinite(created) || created > now.getTime()
      || created < now.getTime() - 28 * DAY_MS) continue;
    seen.add(post.id);
    const recent = created >= now.getTime() - 14 * DAY_MS;
    const tags = publicTags(post.body);
    const category = (post.category ?? '').trim() || 'general';
    if (recent) {
      posts14d += 1;
      if (tags.length === 0) untagged14d += 1;
      else tagged14d += 1;
    } else if (tags.length > 0) {
      prior14d += 1;
    }
    for (const tag of tags) {
      const key = `${norm(category)}|${norm(tag)}`;
      const entry = byPair.get(key) ?? {
        category, tag,
        recentIds: new Set<string>(),
        priorIds: new Set<string>(),
        authorIds: new Set<string>(), photoPosts: 0,
        latestPostId: '', latestAt: 0,
      };
      if (recent && !entry.recentIds.has(post.id)) {
        entry.recentIds.add(post.id);
        if (post.userId) entry.authorIds.add(post.userId);
        if (post.photoUrl || post.photoPath) entry.photoPosts += 1;
        if (created >= entry.latestAt) {
          entry.latestAt = created;
          entry.latestPostId = post.id;
        }
      }
      if (!recent) entry.priorIds.add(post.id);
      byPair.set(key, entry);
    }
  }
  const entries = [...byPair.values()]
    .filter((entry) => entry.recentIds.size > 0);
  const ranks = tiedRanks(entries, (entry) => entry.recentIds.size);
  const priorRanks = tiedRanks(
    [...byPair.values()], (entry) => entry.priorIds.size);
  const rows = entries
    .sort((a, b) => b.recentIds.size - a.recentIds.size
      || b.priorIds.size - a.priorIds.size
      || `${norm(a.category)}|${norm(a.tag)}`
        .localeCompare(`${norm(b.category)}|${norm(b.tag)}`))
    .slice(0, 5)
    .map((entry): BchrRow => {
      const rank = ranks.get(entry) ?? 0;
      const priorRank = priorRanks.get(entry) ?? null;
      return {
        rank,
        priorRank,
        movement: movementOf(rank, priorRank),
        category: entry.category,
        tag: entry.tag,
        posts14d: entry.recentIds.size,
        prior14d: entry.priorIds.size,
        authors: entry.authorIds.size,
        photoPosts: entry.photoPosts,
        sharePercent: share(entry.recentIds.size, tagged14d),
        latestPostId: entry.latestPostId,
      };
    });
  return {
    rows,
    tagged14d,
    prior14d,
    posts14d,
    pairs: entries.length,
    untagged14d,
    quiet: tagged14d === 0,
  };
}

// --- 5. Cheer photo ranking ------------------------------------------------

export type CcprRow = {
  rank: number;
  priorRank: number | null;
  movement: number | null;
  userId: string;
  displayName: string;
  cheers14d: number;
  prior14d: number;
  checkins: number;
  cheerers: number;
  sharePercent: number;
  mine: boolean;
};

export type Ccpr = {
  rows: CcprRow[];
  cheers14d: number;
  prior14d: number;
  members: number;
  checkins: number;
  quiet: boolean;
};

export function summarizeCcpr(input: {
  checkins: {
    id: string; userId: string; displayName?: string;
    mine?: boolean;
    photoUrl?: string | null; photoPath?: string | null;
    reviewStatus?: string | null;
  }[];
  cheers: {
    id: string; checkinId: string; userId: string;
    createdAt: string;
  }[];
  now?: Date;
}): Ccpr {
  const now = input.now ?? new Date();
  const checkinOf = new Map<string, {
    userId: string; displayName: string; mine: boolean;
    photo: boolean; rejected: boolean;
  }>();
  for (const checkin of input.checkins) {
    if (!checkin.id || checkinOf.has(checkin.id)) continue;
    checkinOf.set(checkin.id, {
      userId: checkin.userId,
      displayName: checkin.displayName ?? '',
      mine: checkin.mine === true,
      photo: Boolean(checkin.photoUrl || checkin.photoPath),
      rejected: checkin.reviewStatus === 'rejected',
    });
  }
  type Entry = {
    userId: string; displayName: string; mine: boolean;
    recent: number; prior: number;
    checkinIds: Set<string>; cheererIds: Set<string>;
  };
  const byMember = new Map<string, Entry>();
  const seen = new Set<string>();
  const checkinIds = new Set<string>();
  let cheers14d = 0;
  let prior14d = 0;
  for (const cheer of input.cheers) {
    if (!cheer.id || seen.has(cheer.id)) continue;
    const checkin = checkinOf.get(cheer.checkinId);
    if (!checkin || checkin.rejected || !checkin.photo
      || !checkin.userId) continue;
    if (cheer.userId && cheer.userId === checkin.userId) continue;
    const created = timeOf(cheer.createdAt);
    if (!Number.isFinite(created) || created > now.getTime()
      || created < now.getTime() - 28 * DAY_MS) continue;
    seen.add(cheer.id);
    const entry = byMember.get(checkin.userId) ?? {
      userId: checkin.userId,
      displayName: checkin.displayName,
      mine: checkin.mine,
      recent: 0, prior: 0,
      checkinIds: new Set<string>(),
      cheererIds: new Set<string>(),
    };
    if (created >= now.getTime() - 14 * DAY_MS) {
      entry.recent += 1;
      cheers14d += 1;
      entry.checkinIds.add(cheer.checkinId);
      checkinIds.add(cheer.checkinId);
      if (cheer.userId) entry.cheererIds.add(cheer.userId);
    } else {
      entry.prior += 1;
      prior14d += 1;
    }
    byMember.set(checkin.userId, entry);
  }
  const entries = [...byMember.values()]
    .filter((entry) => entry.recent > 0);
  const ranks = tiedRanks(entries, (entry) => entry.recent);
  const priorRanks = tiedRanks(
    [...byMember.values()], (entry) => entry.prior);
  const rows = entries
    .sort((a, b) => b.recent - a.recent
      || b.prior - a.prior
      || a.userId.localeCompare(b.userId))
    .slice(0, 5)
    .map((entry): CcprRow => {
      const rank = ranks.get(entry) ?? 0;
      const priorRank = priorRanks.get(entry) ?? null;
      return {
        rank,
        priorRank,
        movement: movementOf(rank, priorRank),
        userId: entry.userId,
        displayName: entry.displayName,
        cheers14d: entry.recent,
        prior14d: entry.prior,
        checkins: entry.checkinIds.size,
        cheerers: entry.cheererIds.size,
        sharePercent: share(entry.recent, cheers14d),
        mine: entry.mine,
      };
    });
  return {
    rows,
    cheers14d,
    prior14d,
    members: entries.length,
    checkins: checkinIds.size,
    quiet: cheers14d === 0,
  };
}

// --- 6. My follower hashtag summary ----------------------------------------

export type MfhsRow = {
  tag: string;
  posts: number;
  authors: number;
  recent30d: number;
  sharePercent: number;
};

export type Mfhs = {
  rows: MfhsRow[];
  tagged90d: number;
  posts90d: number;
  kinds: number;
  authors: number;
  untagged90d: number;
  quiet: boolean;
};

export function summarizeMfhs(input: {
  /** Posts by members who follow me; the panel reads
   *  only my own follower links to build this list. */
  posts: {
    id: string; authorId: string; body: string;
    createdAt: string;
  }[];
  now?: Date;
}): Mfhs {
  const now = input.now ?? new Date();
  type Entry = {
    tag: string; ids: Set<string>;
    authorIds: Set<string>; recent30d: number;
  };
  const byTag = new Map<string, Entry>();
  const seen = new Set<string>();
  const authorIds = new Set<string>();
  let tagged90d = 0;
  let posts90d = 0;
  let untagged90d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id)) continue;
    const created = timeOf(post.createdAt);
    if (!Number.isFinite(created) || created > now.getTime()
      || created < now.getTime() - 90 * DAY_MS) continue;
    seen.add(post.id);
    posts90d += 1;
    if (post.authorId) authorIds.add(post.authorId);
    const tags = publicTags(post.body);
    if (tags.length === 0) {
      untagged90d += 1;
      continue;
    }
    tagged90d += 1;
    for (const tag of tags) {
      const key = norm(tag);
      const entry = byTag.get(key) ?? {
        tag, ids: new Set<string>(),
        authorIds: new Set<string>(), recent30d: 0,
      };
      if (!entry.ids.has(post.id)) {
        entry.ids.add(post.id);
        if (post.authorId) entry.authorIds.add(post.authorId);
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
    .map((entry): MfhsRow => ({
      tag: entry.tag,
      posts: entry.ids.size,
      authors: entry.authorIds.size,
      recent30d: entry.recent30d,
      sharePercent: share(entry.ids.size, posts90d),
    }));
  return {
    rows,
    tagged90d,
    posts90d,
    kinds: byTag.size,
    authors: authorIds.size,
    untagged90d,
    quiet: posts90d === 0,
  };
}

// --- Admin aggregates ------------------------------------------------------

export type Batch98AdminMetrics = {
  hchtwChallenges7d: number | null;
  hchtwTags7d: number | null;
  hchtwMembers7d: number | null;
  mtrifMeetups28d: number | null;
  mtrifTriples28d: number | null;
  mtrifFollowPairs28d: number | null;
  rirrAuthors28d: number | null;
  rirrPairs28d: number | null;
  rirrPrior28d: number | null;
  bchrPosts14d: number | null;
  bchrPairs14d: number | null;
  bchrAuthors14d: number | null;
  ccprCheers14d: number | null;
  ccprPhotoCheers14d: number | null;
  ccprMembers14d: number | null;
  mfhsPosts90d: number | null;
  mfhsTags90d: number | null;
  mfhsFollowers90d: number | null;
};

export const BATCH98_ADMIN_UNAVAILABLE: Batch98AdminMetrics = {
  hchtwChallenges7d: null, hchtwTags7d: null,
  hchtwMembers7d: null,
  mtrifMeetups28d: null, mtrifTriples28d: null,
  mtrifFollowPairs28d: null,
  rirrAuthors28d: null, rirrPairs28d: null, rirrPrior28d: null,
  bchrPosts14d: null, bchrPairs14d: null, bchrAuthors14d: null,
  ccprCheers14d: null, ccprPhotoCheers14d: null,
  ccprMembers14d: null,
  mfhsPosts90d: null, mfhsTags90d: null, mfhsFollowers90d: null,
};

export function summarizeBatch98AdminMetrics(input: {
  challenges: {
    id: string; title: string; description: string;
    startsOn: string; endsOn: string; seed?: boolean;
  }[] | null;
  challengeDatesKnown: boolean;
  participants: {
    challengeId: string; userId: string;
  }[] | null;
  meetups: {
    id: string; topic: string; title: string;
    startsAt: string; location: string | null; seed?: boolean;
  }[] | null;
  meetupTopicKnown: boolean;
  rsvps: {
    eventId: string; userId: string; status: string;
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
  reviews: {
    id: string; userId: string; rating: number;
    createdAt: string;
  }[] | null;
  boardPosts: {
    id: string; userId: string; body: string;
    createdAt: string; kind: string; category: string;
    photoPath?: string | null;
  }[] | null;
  boardCategoryKnown: boolean;
  checkins: {
    id: string; userId: string;
    photoPath?: string | null;
    reviewStatus?: string | null;
  }[] | null;
  cheers: {
    id: string; checkinId: string; userId: string;
    createdAt: string;
  }[] | null;
  posts: {
    id: string; authorId: string; body: string;
    createdAt: string;
  }[] | null;
  now?: Date;
}): Batch98AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch98AdminMetrics = {
    ...BATCH98_ADMIN_UNAVAILABLE,
  };

  // 1. Challenges overlapping the next 7 days, their
  // hashtag kinds and participants. Text is scanned
  // for hashtags only.
  if (input.challenges !== null && input.challengeDatesKnown) {
    const summary = summarizeHchtw({
      challenges: input.challenges.map((challenge) => ({
        ...challenge, joined: true, mine: false,
      })),
      now,
    });
    metrics.hchtwChallenges7d = summary.myChallenges7d;
    metrics.hchtwTags7d = summary.kinds;
    if (input.participants !== null) {
      const overlapping = new Set(input.challenges
        .filter((challenge) => !challenge.seed
          && timeOf(challenge.endsOn) >= now.getTime() - DAY_MS
          && timeOf(challenge.startsOn)
            <= now.getTime() + 7 * DAY_MS)
        .map((challenge) => challenge.id));
      const members = new Set<string>();
      for (const participant of input.participants) {
        if (overlapping.has(participant.challengeId)
          && participant.userId) {
          members.add(participant.userId);
        }
      }
      metrics.hchtwMembers7d = members.size;
    }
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
  const activeFollows = (input.follows ?? []).filter(
    (follow) => !follow.status || follow.status === 'active');

  // 2. Placed meetups of the next 28 days, their
  // topic-region-interest triples and follow pairs
  // among their placed going attendees.
  if (input.meetups !== null && input.meetupTopicKnown
    && input.rsvps !== null && input.profiles !== null
    && input.profileInterestsKnown) {
    const going = input.rsvps
      .filter((rsvp) => rsvp.status === 'going')
      .map((rsvp) => ({
        eventId: rsvp.eventId,
        userId: rsvp.userId,
        interests: profileOf.get(rsvp.userId)?.interests ?? [],
      }));
    const summary = summarizeMtrif({
      meetups: input.meetups.map((meetup) => ({
        ...meetup, sample: false,
      })),
      attendees: going,
      myUserId: '__admin__',
      myInterests: [],
      links: [],
      now,
    });
    metrics.mtrifMeetups28d = summary.meetups28d;
    metrics.mtrifTriples28d = summary.triples;
    if (input.follows !== null) {
      const placedIds = new Set<string>();
      const placedMeetups = new Set(input.meetups
        .filter((meetup) => !meetup.seed && meetup.topic
          && regionOfLocation(meetup.location ?? '')
          && timeOf(meetup.startsAt) >= now.getTime()
          && timeOf(meetup.startsAt)
            < now.getTime() + 28 * DAY_MS)
        .map((meetup) => meetup.id));
      for (const attendee of going) {
        if (!placedMeetups.has(attendee.eventId)) continue;
        if (uniqueLabels(attendee.interests).length === 0) continue;
        placedIds.add(attendee.userId);
      }
      const counted = new Set<string>();
      for (const follow of activeFollows) {
        if (!placedIds.has(follow.followerId)
          || !placedIds.has(follow.followedId)
          || follow.followerId === follow.followedId) continue;
        counted.add(`${follow.followerId}|${follow.followedId}`);
      }
      metrics.mtrifFollowPairs28d = counted.size;
    }
  }

  // 3. Review authors and interest-city pairs of the
  // last 28 days and reviews of the prior 28 days.
  if (input.reviews !== null && input.profiles !== null
    && input.profileCityKnown && input.profileInterestsKnown) {
    const summary = summarizeRirr({
      reviews: input.reviews,
      profiles: Object.fromEntries(profileOf),
      myUserId: null,
      myInterests: [],
      myCity: '',
      now,
    });
    metrics.rirrAuthors28d = summary.authors;
    metrics.rirrPairs28d = summary.pairs;
    metrics.rirrPrior28d = summary.prior28d;
  }

  // 4. Tagged board posts, category-hashtag pairs and
  // authors of the last 14 days.
  if (input.boardPosts !== null && input.boardCategoryKnown) {
    const summary = summarizeBchr({
      posts: input.boardPosts,
      now,
    });
    metrics.bchrPosts14d = summary.tagged14d;
    metrics.bchrPairs14d = summary.pairs;
    const authors = new Set<string>();
    for (const post of input.boardPosts) {
      if (post.kind === 'announcement' || !post.userId) continue;
      const created = timeOf(post.createdAt);
      if (!Number.isFinite(created) || created > now.getTime()
        || created < now.getTime() - 14 * DAY_MS) continue;
      if (publicTags(post.body).length > 0) {
        authors.add(post.userId);
      }
    }
    metrics.bchrAuthors14d = authors.size;
  }

  // 5. Cheers of the last 14 days, those on photo
  // check-ins and the members they ranked.
  if (input.checkins !== null && input.cheers !== null) {
    const summary = summarizeCcpr({
      checkins: input.checkins,
      cheers: input.cheers,
      now,
    });
    metrics.ccprPhotoCheers14d = summary.cheers14d;
    metrics.ccprMembers14d = summary.members;
    const checkinOf = new Map(input.checkins.map(
      (checkin) => [checkin.id, checkin]));
    const seen = new Set<string>();
    let cheers14d = 0;
    for (const cheer of input.cheers) {
      if (!cheer.id || seen.has(cheer.id)) continue;
      const checkin = checkinOf.get(cheer.checkinId);
      if (!checkin || checkin.reviewStatus === 'rejected') {
        continue;
      }
      if (cheer.userId && cheer.userId === checkin.userId) {
        continue;
      }
      const created = timeOf(cheer.createdAt);
      if (!Number.isFinite(created) || created > now.getTime()
        || created < now.getTime() - 14 * DAY_MS) continue;
      seen.add(cheer.id);
      cheers14d += 1;
    }
    metrics.ccprCheers14d = cheers14d;
  }

  // 6. Tagged posts of the last 90 days, their hashtag
  // kinds and authors who have at least one follower.
  // Text is scanned for hashtags only.
  if (input.posts !== null && input.follows !== null) {
    const followedIds = new Set(activeFollows
      .map((follow) => follow.followedId).filter(Boolean));
    const followerPosts = input.posts.filter(
      (post) => followedIds.has(post.authorId));
    const summary = summarizeMfhs({ posts: followerPosts, now });
    metrics.mfhsPosts90d = summary.tagged90d;
    metrics.mfhsTags90d = summary.kinds;
    metrics.mfhsFollowers90d = summary.authors;
  }

  return metrics;
}
