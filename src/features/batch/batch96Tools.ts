import { extractHashtags } from '../feed/composeTools';
import {
  followTiers, type FollowLink, type FollowTier,
} from './batch95Tools';

/**
 * Batch unit 96, six units in one PR, no migration:
 * 1. Home my meetup hashtags this week: hashtags in the
 *    titles and host descriptions of meetups I host or
 *    RSVP'd to that start in the next 7 days. Sample and
 *    seed meetups and internal #MOA markers never count.
 * 2. Explore challenge topic x region x interest summary:
 *    non-rejected check-ins of the last 28 days by
 *    challenge topic, the check-in member's declared city
 *    and declared interests. Challenges carry no region,
 *    so the city is the member's declared one; private
 *    profiles stay unknown, seed challenges never count.
 * 3. Review interest x region follow tiers: review
 *    authors of the last 90 days by declared interest and
 *    city, split by my follow tier. Only my own links
 *    are read; private profiles stay unknown.
 * 4. Board category x hashtag trend: board posts of the
 *    last 14 days against the prior 14 by category and
 *    hashtag. Announcements and internal markers never
 *    count.
 * 5. Cheer photo trend: cheers of the last 14 days
 *    against the prior 14, split by photo and text
 *    check-ins. Cheers on rejected check-ins and my own
 *    cheers on my check-ins never count; cheer text is
 *    never summarized.
 * 6. My notification hashtags: hashtags in the titles
 *    and excerpts my notifications point at, last 90
 *    days. Bodies are scanned for hashtags only.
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

export type TrendDirection = 'up' | 'down' | 'flat' | 'new';

function directionOf(recent: number, prior: number): TrendDirection {
  if (prior === 0 && recent > 0) return 'new';
  if (recent > prior) return 'up';
  if (recent < prior) return 'down';
  return 'flat';
}

// --- 1. Home my meetup hashtags this week --------------------------------

export type HmhtwRow = {
  tag: string;
  meetups: number;
  hosting: number;
  attending: number;
  sharePercent: number;
  nextMeetupId: string;
  nextTitle: string;
};

export type Hmhtw = {
  rows: HmhtwRow[];
  taggedMeetups: number;
  myMeetups7d: number;
  kinds: number;
  untagged: number;
  quiet: boolean;
};

export function summarizeHmhtw(input: {
  meetups: {
    id: string; title: string; description: string;
    startsAt: string; mine: boolean; rsvpedByMe: boolean;
    sample: boolean; seed?: boolean;
  }[];
  now?: Date;
}): Hmhtw {
  const now = input.now ?? new Date();
  type Entry = {
    tag: string; meetupIds: Set<string>;
    hosting: number; attending: number;
    nextMeetupId: string; nextTitle: string; nextAt: number;
  };
  const byTag = new Map<string, Entry>();
  const seen = new Set<string>();
  let taggedMeetups = 0;
  let myMeetups7d = 0;
  let untagged = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    if (!meetup.mine && !meetup.rsvpedByMe) continue;
    const starts = timeOf(meetup.startsAt);
    if (!Number.isFinite(starts) || starts < now.getTime()
      || starts > now.getTime() + 7 * DAY_MS) continue;
    seen.add(meetup.id);
    myMeetups7d += 1;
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
        tag, meetupIds: new Set<string>(),
        hosting: 0, attending: 0,
        nextMeetupId: '', nextTitle: '', nextAt: Infinity,
      };
      if (!entry.meetupIds.has(meetup.id)) {
        entry.meetupIds.add(meetup.id);
        if (meetup.mine) entry.hosting += 1;
        else entry.attending += 1;
        if (starts < entry.nextAt) {
          entry.nextAt = starts;
          entry.nextMeetupId = meetup.id;
          entry.nextTitle = meetup.title ?? '';
        }
      }
      byTag.set(key, entry);
    }
  }
  const rows = [...byTag.values()]
    .sort((a, b) => b.meetupIds.size - a.meetupIds.size
      || b.hosting - a.hosting
      || norm(a.tag).localeCompare(norm(b.tag)))
    .slice(0, 5)
    .map((entry): HmhtwRow => ({
      tag: entry.tag,
      meetups: entry.meetupIds.size,
      hosting: entry.hosting,
      attending: entry.attending,
      sharePercent: share(entry.meetupIds.size, myMeetups7d),
      nextMeetupId: entry.nextMeetupId,
      nextTitle: entry.nextTitle,
    }));
  return {
    rows,
    taggedMeetups,
    myMeetups7d,
    kinds: byTag.size,
    untagged,
    quiet: myMeetups7d === 0,
  };
}

// --- 2. Explore challenge topic x region x interest summary --------------

export type CtriRow = {
  topic: string;
  city: string;
  interest: string;
  checkins: number;
  participants: number;
  challenges: number;
  sharePercent: number;
  myInterest: boolean;
  myCity: boolean;
  representativeChallengeId: string;
  representativeTitle: string;
};

export type Ctri = {
  rows: CtriRow[];
  checkins28d: number;
  triples: number;
  participants: number;
  unknown: number;
  quiet: boolean;
};

export function summarizeCtri(input: {
  challenges: {
    id: string; title: string; topic: string; seed?: boolean;
  }[];
  /** Non-rejected check-ins with the member's declared
   *  city and interests; private profiles arrive empty.
   *  Null until the rows load. */
  checkins: {
    id: string; challengeId: string; userId: string;
    createdAt: string; reviewStatus?: string | null;
    city: string; interests: string[];
  }[] | null;
  myInterests: string[];
  myCity: string;
  now?: Date;
}): Ctri {
  const now = input.now ?? new Date();
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  const myCity = norm(input.myCity);
  const placed = new Map<string, { topic: string; title: string }>();
  for (const challenge of input.challenges) {
    if (!challenge.id || challenge.seed) continue;
    const topic = (challenge.topic ?? '').trim();
    if (!topic) continue;
    placed.set(challenge.id, {
      topic, title: challenge.title ?? '',
    });
  }
  type Entry = {
    topic: string; city: string; interest: string;
    checkinIds: Set<string>; participantIds: Set<string>;
    challengeIds: Set<string>;
    myInterest: boolean; myCity: boolean;
    representativeChallengeId: string;
    representativeTitle: string; representativeAt: number;
  };
  const byTriple = new Map<string, Entry>();
  const seen = new Set<string>();
  const participantIds = new Set<string>();
  let checkins28d = 0;
  let unknown = 0;
  for (const checkin of input.checkins ?? []) {
    const challenge = placed.get(checkin.challengeId);
    if (!challenge || !checkin.id || seen.has(checkin.id)
      || !checkin.userId) continue;
    if (checkin.reviewStatus === 'rejected') continue;
    const created = timeOf(checkin.createdAt);
    if (!Number.isFinite(created) || created > now.getTime()
      || created < now.getTime() - 28 * DAY_MS) continue;
    seen.add(checkin.id);
    checkins28d += 1;
    participantIds.add(checkin.userId);
    const interests = uniqueLabels(checkin.interests ?? []);
    const city = (checkin.city ?? '').trim();
    if (interests.length === 0 || !city) {
      unknown += 1;
      continue;
    }
    for (const [key, interest] of interests) {
      const tripleKey = `${norm(challenge.topic)}|${norm(city)}|${key}`;
      const entry = byTriple.get(tripleKey) ?? {
        topic: challenge.topic, city, interest,
        checkinIds: new Set<string>(),
        participantIds: new Set<string>(),
        challengeIds: new Set<string>(),
        myInterest: mine.has(key),
        myCity: myCity !== '' && norm(city) === myCity,
        representativeChallengeId: '',
        representativeTitle: '', representativeAt: 0,
      };
      if (!entry.checkinIds.has(checkin.id)) {
        entry.checkinIds.add(checkin.id);
        entry.participantIds.add(checkin.userId);
        entry.challengeIds.add(checkin.challengeId);
        if (created >= entry.representativeAt) {
          entry.representativeAt = created;
          entry.representativeChallengeId = checkin.challengeId;
          entry.representativeTitle = challenge.title;
        }
      }
      byTriple.set(tripleKey, entry);
    }
  }
  const rows = [...byTriple.values()]
    .sort((a, b) => b.checkinIds.size - a.checkinIds.size
      || b.participantIds.size - a.participantIds.size
      || `${norm(a.topic)}|${norm(a.city)}|${norm(a.interest)}`
        .localeCompare(
          `${norm(b.topic)}|${norm(b.city)}|${norm(b.interest)}`))
    .slice(0, 5)
    .map((entry): CtriRow => ({
      topic: entry.topic,
      city: entry.city,
      interest: entry.interest,
      checkins: entry.checkinIds.size,
      participants: entry.participantIds.size,
      challenges: entry.challengeIds.size,
      sharePercent: share(entry.checkinIds.size, checkins28d),
      myInterest: entry.myInterest,
      myCity: entry.myCity,
      representativeChallengeId: entry.representativeChallengeId,
      representativeTitle: entry.representativeTitle,
    }));
  return {
    rows,
    checkins28d,
    triples: byTriple.size,
    participants: participantIds.size,
    unknown,
    quiet: input.checkins === null || byTriple.size === 0,
  };
}

// --- 3. Review interest x region follow tiers ----------------------------

export type RirfRow = {
  interest: string;
  city: string;
  authors: number;
  reviews: number;
  averageRating: number;
  positive: number;
  mutual: number;
  following: number;
  follower: number;
  none: number;
  connectedSharePercent: number;
  sharePercent: number;
  myInterest: boolean;
  myCity: boolean;
};

export type Rirf = {
  rows: RirfRow[];
  reviews90d: number;
  authors: number;
  connected: number;
  pairs: number;
  unknown: number;
  connectedSharePercent: number;
  quiet: boolean;
};

export function summarizeRirf(input: {
  reviews: {
    id: string; userId: string; rating: number;
    createdAt: string;
  }[];
  profiles: Record<string, { city: string; interests: string[] }>;
  myUserId: string | null;
  myInterests: string[];
  myCity: string;
  links: FollowLink[] | null;
  now?: Date;
}): Rirf {
  const now = input.now ?? new Date();
  const tiers = followTiers(input.myUserId, input.links);
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  const myCity = norm(input.myCity);
  type Entry = {
    interest: string; city: string;
    authorIds: Set<string>;
    tierIds: Record<FollowTier, Set<string>>;
    reviews: number; ratingTotal: number; positive: number;
    myInterest: boolean; myCity: boolean;
  };
  const byPair = new Map<string, Entry>();
  const seen = new Set<string>();
  const authorIds = new Set<string>();
  const connectedIds = new Set<string>();
  let reviews90d = 0;
  let unknown = 0;
  for (const review of input.reviews) {
    if (!review.id || seen.has(review.id) || !review.userId
      || review.userId === input.myUserId) continue;
    const created = timeOf(review.createdAt);
    if (!Number.isFinite(created) || created > now.getTime()
      || created < now.getTime() - 90 * DAY_MS) continue;
    seen.add(review.id);
    reviews90d += 1;
    authorIds.add(review.userId);
    const tier = tiers?.get(review.userId) ?? 'none';
    if (tier !== 'none') connectedIds.add(review.userId);
    const profile = input.profiles[review.userId];
    const interests = uniqueLabels(profile?.interests ?? []);
    const city = (profile?.city ?? '').trim();
    if (interests.length === 0 || !city) {
      unknown += 1;
      continue;
    }
    for (const [key, label] of interests) {
      const pairKey = `${key}|${norm(city)}`;
      const entry = byPair.get(pairKey) ?? {
        interest: label, city,
        authorIds: new Set<string>(),
        tierIds: {
          mutual: new Set<string>(),
          following: new Set<string>(),
          follower: new Set<string>(),
          none: new Set<string>(),
        },
        reviews: 0, ratingTotal: 0, positive: 0,
        myInterest: mine.has(key),
        myCity: myCity !== '' && norm(city) === myCity,
      };
      entry.authorIds.add(review.userId);
      entry.tierIds[tier].add(review.userId);
      entry.reviews += 1;
      entry.ratingTotal += Math.max(0, review.rating ?? 0);
      if ((review.rating ?? 0) >= 4) entry.positive += 1;
      byPair.set(pairKey, entry);
    }
  }
  const connectedOf = (entry: Entry) => entry.authorIds.size
    - entry.tierIds.none.size;
  const rows = [...byPair.values()]
    .sort((a, b) => connectedOf(b) - connectedOf(a)
      || b.reviews - a.reviews
      || `${norm(a.interest)}|${norm(a.city)}`
        .localeCompare(`${norm(b.interest)}|${norm(b.city)}`))
    .slice(0, 5)
    .map((entry): RirfRow => ({
      interest: entry.interest,
      city: entry.city,
      authors: entry.authorIds.size,
      reviews: entry.reviews,
      averageRating: entry.reviews === 0 ? 0
        : Math.round((entry.ratingTotal / entry.reviews) * 10) / 10,
      positive: entry.positive,
      mutual: entry.tierIds.mutual.size,
      following: entry.tierIds.following.size,
      follower: entry.tierIds.follower.size,
      none: entry.tierIds.none.size,
      connectedSharePercent: share(
        connectedOf(entry), entry.authorIds.size),
      sharePercent: share(entry.reviews, reviews90d),
      myInterest: entry.myInterest,
      myCity: entry.myCity,
    }));
  return {
    rows,
    reviews90d,
    authors: authorIds.size,
    connected: connectedIds.size,
    pairs: byPair.size,
    unknown,
    connectedSharePercent: share(connectedIds.size, authorIds.size),
    quiet: tiers === null || reviews90d === 0,
  };
}

// --- 4. Board category x hashtag trend -----------------------------------

export type BchtRow = {
  category: string;
  tag: string;
  posts14d: number;
  prior14d: number;
  direction: TrendDirection;
  authors: number;
  photoPosts: number;
  sharePercent: number;
  latestPostId: string;
};

export type Bcht = {
  rows: BchtRow[];
  tagged14d: number;
  prior14d: number;
  posts14d: number;
  pairs: number;
  untagged14d: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeBcht(input: {
  posts: {
    id: string; userId: string; body: string;
    createdAt: string; kind: string; category: string;
    photoUrl?: string | null; photoPath?: string | null;
  }[];
  now?: Date;
}): Bcht {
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
  const rows = [...byPair.values()]
    .filter((entry) => entry.recentIds.size > 0)
    .sort((a, b) => b.recentIds.size - a.recentIds.size
      || b.priorIds.size - a.priorIds.size
      || `${norm(a.category)}|${norm(a.tag)}`
        .localeCompare(`${norm(b.category)}|${norm(b.tag)}`))
    .slice(0, 5)
    .map((entry): BchtRow => ({
      category: entry.category,
      tag: entry.tag,
      posts14d: entry.recentIds.size,
      prior14d: entry.priorIds.size,
      direction: directionOf(
        entry.recentIds.size, entry.priorIds.size),
      authors: entry.authorIds.size,
      photoPosts: entry.photoPosts,
      sharePercent: share(entry.recentIds.size, tagged14d),
      latestPostId: entry.latestPostId,
    }));
  return {
    rows,
    tagged14d,
    prior14d,
    posts14d,
    pairs: byPair.size,
    untagged14d,
    direction: directionOf(tagged14d, prior14d),
    quiet: tagged14d === 0 && prior14d === 0,
  };
}

// --- 5. Cheer photo trend -------------------------------------------------

export type CcptRow = {
  kind: 'photo' | 'text';
  cheers14d: number;
  prior14d: number;
  direction: TrendDirection;
  checkins: number;
  cheerers: number;
  sharePercent: number;
};

export type Ccpt = {
  rows: CcptRow[];
  cheers14d: number;
  prior14d: number;
  photoCheers14d: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeCcpt(input: {
  checkins: {
    id: string; userId: string;
    photoUrl?: string | null; photoPath?: string | null;
    reviewStatus?: string | null;
  }[];
  cheers: {
    id: string; checkinId: string; userId: string;
    createdAt: string;
  }[];
  now?: Date;
}): Ccpt {
  const now = input.now ?? new Date();
  const checkinOf = new Map<string, {
    userId: string; photo: boolean; rejected: boolean;
  }>();
  for (const checkin of input.checkins) {
    if (!checkin.id || checkinOf.has(checkin.id)) continue;
    checkinOf.set(checkin.id, {
      userId: checkin.userId,
      photo: Boolean(checkin.photoUrl || checkin.photoPath),
      rejected: checkin.reviewStatus === 'rejected',
    });
  }
  type Entry = {
    recent: number; prior: number;
    checkinIds: Set<string>; cheererIds: Set<string>;
  };
  const byKind: Record<'photo' | 'text', Entry> = {
    photo: {
      recent: 0, prior: 0,
      checkinIds: new Set<string>(), cheererIds: new Set<string>(),
    },
    text: {
      recent: 0, prior: 0,
      checkinIds: new Set<string>(), cheererIds: new Set<string>(),
    },
  };
  const seen = new Set<string>();
  let cheers14d = 0;
  let prior14d = 0;
  for (const cheer of input.cheers) {
    if (!cheer.id || seen.has(cheer.id)) continue;
    const checkin = checkinOf.get(cheer.checkinId);
    if (!checkin || checkin.rejected) continue;
    if (cheer.userId && cheer.userId === checkin.userId) continue;
    const created = timeOf(cheer.createdAt);
    if (!Number.isFinite(created) || created > now.getTime()
      || created < now.getTime() - 28 * DAY_MS) continue;
    seen.add(cheer.id);
    const entry = byKind[checkin.photo ? 'photo' : 'text'];
    if (created >= now.getTime() - 14 * DAY_MS) {
      entry.recent += 1;
      cheers14d += 1;
      entry.checkinIds.add(cheer.checkinId);
      if (cheer.userId) entry.cheererIds.add(cheer.userId);
    } else {
      entry.prior += 1;
      prior14d += 1;
    }
  }
  const rows = (['photo', 'text'] as const)
    .filter((kind) => byKind[kind].recent > 0
      || byKind[kind].prior > 0)
    .map((kind): CcptRow => ({
      kind,
      cheers14d: byKind[kind].recent,
      prior14d: byKind[kind].prior,
      direction: directionOf(byKind[kind].recent, byKind[kind].prior),
      checkins: byKind[kind].checkinIds.size,
      cheerers: byKind[kind].cheererIds.size,
      sharePercent: share(byKind[kind].recent, cheers14d),
    }))
    .sort((a, b) => b.cheers14d - a.cheers14d);
  return {
    rows,
    cheers14d,
    prior14d,
    photoCheers14d: byKind.photo.recent,
    direction: directionOf(cheers14d, prior14d),
    quiet: cheers14d === 0 && prior14d === 0,
  };
}

// --- 6. My notification hashtags ------------------------------------------

export type MnhsRow = {
  tag: string;
  notifications: number;
  unread: number;
  kinds: number;
  sharePercent: number;
  latestType: string;
};

export type Mnhs = {
  rows: MnhsRow[];
  tagged90d: number;
  notifications90d: number;
  kinds: number;
  unreadTagged: number;
  untagged90d: number;
  quiet: boolean;
};

export function summarizeMnhs(input: {
  notifications: {
    id: string; type: string; targetLabel: string | null;
    read: boolean; createdAt: string;
  }[];
  now?: Date;
}): Mnhs {
  const now = input.now ?? new Date();
  type Entry = {
    tag: string; ids: Set<string>; unread: number;
    types: Set<string>; latestType: string; latestAt: number;
  };
  const byTag = new Map<string, Entry>();
  const seen = new Set<string>();
  let tagged90d = 0;
  let notifications90d = 0;
  let unreadTagged = 0;
  let untagged90d = 0;
  for (const notification of input.notifications) {
    if (!notification.id || seen.has(notification.id)) continue;
    const created = timeOf(notification.createdAt);
    if (!Number.isFinite(created) || created > now.getTime()
      || created < now.getTime() - 90 * DAY_MS) continue;
    seen.add(notification.id);
    notifications90d += 1;
    const tags = publicTags(notification.targetLabel ?? '');
    if (tags.length === 0) {
      untagged90d += 1;
      continue;
    }
    tagged90d += 1;
    if (!notification.read) unreadTagged += 1;
    for (const tag of tags) {
      const key = norm(tag);
      const entry = byTag.get(key) ?? {
        tag, ids: new Set<string>(), unread: 0,
        types: new Set<string>(), latestType: '', latestAt: 0,
      };
      if (!entry.ids.has(notification.id)) {
        entry.ids.add(notification.id);
        if (!notification.read) entry.unread += 1;
        if (notification.type) entry.types.add(notification.type);
        if (created >= entry.latestAt) {
          entry.latestAt = created;
          entry.latestType = notification.type ?? '';
        }
      }
      byTag.set(key, entry);
    }
  }
  const rows = [...byTag.values()]
    .sort((a, b) => b.ids.size - a.ids.size
      || b.unread - a.unread
      || norm(a.tag).localeCompare(norm(b.tag)))
    .slice(0, 5)
    .map((entry): MnhsRow => ({
      tag: entry.tag,
      notifications: entry.ids.size,
      unread: entry.unread,
      kinds: entry.types.size,
      sharePercent: share(entry.ids.size, notifications90d),
      latestType: entry.latestType,
    }));
  return {
    rows,
    tagged90d,
    notifications90d,
    kinds: byTag.size,
    unreadTagged,
    untagged90d,
    quiet: notifications90d === 0,
  };
}

// --- Admin aggregates ------------------------------------------------------

export type Batch96AdminMetrics = {
  hmhtwMeetups7d: number | null;
  hmhtwTags7d: number | null;
  hmhtwAttendees7d: number | null;
  ctriCheckins28d: number | null;
  ctriTriples28d: number | null;
  ctriParticipants28d: number | null;
  rirfAuthors90d: number | null;
  rirfPairs90d: number | null;
  rirfFollowPairs90d: number | null;
  bchtPosts14d: number | null;
  bchtPairs14d: number | null;
  bchtAuthors14d: number | null;
  ccptCheers14d: number | null;
  ccptPhotoCheers14d: number | null;
  ccptCheckins14d: number | null;
  mnhsNotifications90d: number | null;
  mnhsTags90d: number | null;
  mnhsUnread90d: number | null;
};

export const BATCH96_ADMIN_UNAVAILABLE: Batch96AdminMetrics = {
  hmhtwMeetups7d: null, hmhtwTags7d: null, hmhtwAttendees7d: null,
  ctriCheckins28d: null, ctriTriples28d: null,
  ctriParticipants28d: null,
  rirfAuthors90d: null, rirfPairs90d: null,
  rirfFollowPairs90d: null,
  bchtPosts14d: null, bchtPairs14d: null, bchtAuthors14d: null,
  ccptCheers14d: null, ccptPhotoCheers14d: null,
  ccptCheckins14d: null,
  mnhsNotifications90d: null, mnhsTags90d: null,
  mnhsUnread90d: null,
};

export function summarizeBatch96AdminMetrics(input: {
  meetups: {
    id: string; title: string; description: string;
    startsAt: string; seed?: boolean;
  }[] | null;
  meetupDescriptionKnown: boolean;
  rsvps: {
    eventId: string; userId: string; status: string;
  }[] | null;
  challenges: {
    id: string; topic: string; seed?: boolean;
  }[] | null;
  challengeTopicKnown: boolean;
  checkins: {
    id: string; challengeId: string; userId: string;
    createdAt: string; reviewStatus?: string | null;
    photoPath?: string | null;
  }[] | null;
  checkinPhotoKnown: boolean;
  profiles: {
    id: string; city: string; interests: string[];
    visibility?: string | null;
  }[] | null;
  profileCityKnown: boolean;
  profileInterestsKnown: boolean;
  reviews: {
    id: string; userId: string; rating: number;
    createdAt: string;
  }[] | null;
  follows: {
    followerId: string; followedId: string; status: string;
  }[] | null;
  boardPosts: {
    id: string; userId: string; body: string;
    createdAt: string; kind: string; category: string;
    photoPath?: string | null;
  }[] | null;
  boardCategoryKnown: boolean;
  cheers: {
    id: string; checkinId: string; userId: string;
    createdAt: string;
  }[] | null;
  notifications: {
    id: string; type: string; targetLabel: string | null;
    read: boolean; createdAt: string;
  }[] | null;
  now?: Date;
}): Batch96AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch96AdminMetrics = { ...BATCH96_ADMIN_UNAVAILABLE };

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

  // 1. Hashtagged meetups starting in the next 7 days,
  // their tag kinds and going attendees. Titles and host
  // descriptions are scanned for hashtags only.
  if (input.meetups !== null && input.meetupDescriptionKnown) {
    const tags = new Set<string>();
    const taggedIds = new Set<string>();
    for (const meetup of input.meetups) {
      if (meetup.seed) continue;
      if (/^\[(Sample|샘플)\]/.test(meetup.title ?? '')) continue;
      const starts = timeOf(meetup.startsAt);
      if (!Number.isFinite(starts) || starts < now.getTime()
        || starts > now.getTime() + 7 * DAY_MS) continue;
      const found = publicTags(
        `${meetup.title ?? ''} ${meetup.description ?? ''}`);
      if (found.length === 0) continue;
      taggedIds.add(meetup.id);
      for (const tag of found) tags.add(norm(tag));
    }
    metrics.hmhtwMeetups7d = taggedIds.size;
    metrics.hmhtwTags7d = tags.size;
    if (input.rsvps !== null) {
      const attendees = new Set<string>();
      for (const rsvp of input.rsvps) {
        if (rsvp.status === 'going' && taggedIds.has(rsvp.eventId)
          && rsvp.userId) {
          attendees.add(rsvp.userId);
        }
      }
      metrics.hmhtwAttendees7d = attendees.size;
    }
  }

  // 2. Placed check-ins of the last 28 days by challenge
  // topic, declared city and interest.
  if (input.challenges !== null && input.challengeTopicKnown
    && input.checkins !== null && profileKnown) {
    const summary = summarizeCtri({
      challenges: input.challenges.map((challenge) => ({
        id: challenge.id, title: '', topic: challenge.topic,
        seed: challenge.seed,
      })),
      checkins: input.checkins.map((checkin) => ({
        id: checkin.id,
        challengeId: checkin.challengeId,
        userId: checkin.userId,
        createdAt: checkin.createdAt,
        reviewStatus: checkin.reviewStatus,
        city: profileOf.get(checkin.userId)?.city ?? '',
        interests: profileOf.get(checkin.userId)?.interests ?? [],
      })),
      myInterests: [],
      myCity: '',
      now,
    });
    metrics.ctriCheckins28d = summary.checkins28d - summary.unknown;
    metrics.ctriTriples28d = summary.triples;
    metrics.ctriParticipants28d = summary.participants;
  }

  // 3. Review authors of the last 90 days placed by
  // interest and city, their pairs and follow pairs.
  if (input.reviews !== null && profileKnown) {
    const placed = new Map<string, {
      city: string; interests: string[];
    }>();
    for (const review of input.reviews) {
      if (!review.userId || placed.has(review.userId)) continue;
      const created = timeOf(review.createdAt);
      if (!Number.isFinite(created) || created > now.getTime()
        || created < now.getTime() - 90 * DAY_MS) continue;
      const profile = profileOf.get(review.userId);
      if (!profile
        || uniqueLabels(profile.interests).length === 0
        || !profile.city.trim()) continue;
      placed.set(review.userId, profile);
    }
    const pairs = new Set<string>();
    for (const profile of placed.values()) {
      for (const [key] of uniqueLabels(profile.interests)) {
        pairs.add(`${key}|${norm(profile.city)}`);
      }
    }
    metrics.rirfAuthors90d = placed.size;
    metrics.rirfPairs90d = pairs.size;
    if (input.follows !== null) {
      const counted = new Set<string>();
      for (const follow of input.follows) {
        if (follow.status && follow.status !== 'active') continue;
        if (!placed.has(follow.followerId)
          || !placed.has(follow.followedId)
          || follow.followerId === follow.followedId) continue;
        counted.add(
          [follow.followerId, follow.followedId].sort().join('|'));
      }
      metrics.rirfFollowPairs90d = counted.size;
    }
  }

  // 4. Tagged board posts of the last 14 days, their
  // category-hashtag pairs and authors.
  if (input.boardPosts !== null && input.boardCategoryKnown) {
    const summary = summarizeBcht({
      posts: input.boardPosts.map((post) => ({
        id: post.id, userId: post.userId, body: post.body,
        createdAt: post.createdAt, kind: post.kind,
        category: post.category, photoPath: post.photoPath,
      })),
      now,
    });
    metrics.bchtPosts14d = summary.tagged14d;
    metrics.bchtPairs14d = summary.pairs;
    const authors = new Set<string>();
    for (const post of input.boardPosts) {
      if (post.kind === 'announcement') continue;
      const created = timeOf(post.createdAt);
      if (!Number.isFinite(created) || created > now.getTime()
        || created < now.getTime() - 14 * DAY_MS) continue;
      if (publicTags(post.body).length > 0 && post.userId) {
        authors.add(post.userId);
      }
    }
    metrics.bchtAuthors14d = authors.size;
  }

  // 5. Cheers of the last 14 days, photo cheers and
  // cheered check-ins.
  if (input.checkins !== null && input.checkinPhotoKnown
    && input.cheers !== null) {
    const summary = summarizeCcpt({
      checkins: input.checkins.map((checkin) => ({
        id: checkin.id, userId: checkin.userId,
        photoPath: checkin.photoPath,
        reviewStatus: checkin.reviewStatus,
      })),
      cheers: input.cheers,
      now,
    });
    metrics.ccptCheers14d = summary.cheers14d;
    metrics.ccptPhotoCheers14d = summary.photoCheers14d;
    metrics.ccptCheckins14d = summary.rows.reduce(
      (total, row) => total + row.checkins, 0);
  }

  // 6. Hashtagged notifications of the last 90 days,
  // their tag kinds and unread count. Titles and
  // excerpts are scanned for hashtags only.
  if (input.notifications !== null) {
    const summary = summarizeMnhs({
      notifications: input.notifications,
      now,
    });
    metrics.mnhsNotifications90d = summary.tagged90d;
    metrics.mnhsTags90d = summary.kinds;
    metrics.mnhsUnread90d = summary.unreadTagged;
  }

  return metrics;
}
