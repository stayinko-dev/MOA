import { extractHashtags } from '../feed/composeTools';
import { regionOfLocation } from '../explore/exploreBrowse';

/**
 * Batch unit 94, six units in one PR, no migration:
 * 1. Home my comments this week: my comments of the last
 *    7 days against the prior 7, by hashtag in the comment
 *    or its post. Bodies are scanned for hashtags only,
 *    never quoted; the recent-100 read is stated.
 * 2. Explore group topic x region x interest summary:
 *    groups placed by where their next 28 days of meetups
 *    happen, crossed with the declared interests of their
 *    active members. Private profiles stay unknown;
 *    sample, seed and archived groups never count.
 * 3. Meetup review interest x region summary: reviews of
 *    the last 90 days by the author's declared interest
 *    and city, with average rating. Private profiles stay
 *    unknown, never guessed.
 * 4. Group board category x hashtag summary: board posts
 *    of the last 30 days by category and hashtag.
 *    Announcements and internal #MOA markers never count.
 * 5. Challenge check-in cheer x photo summary: cheers of
 *    the last 28 days split by whether the cheered
 *    check-in carries a photo, with the most-cheered
 *    members. Rejected check-ins and cheers on my own
 *    check-ins from myself never count; cheer text is
 *    never summarized.
 * 6. My challenge hashtag summary: hashtags in the titles
 *    and descriptions of challenges I joined or created,
 *    overlapping 90 days either way. Seed challenges and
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

export type TrendDirection = 'up' | 'down' | 'flat' | 'new';

function directionOf(current: number, prior: number): TrendDirection {
  if (prior === 0) return current === 0 ? 'flat' : 'new';
  return current > prior ? 'up' : current < prior ? 'down' : 'flat';
}

// --- 1. Home my comments this week ---------------------------------------

export type HcwRow = {
  tag: string;
  comments: number;
  replies: number;
  posts: number;
  sharePercent: number;
  latestPostId: string;
};

export type Hcw = {
  rows: HcwRow[];
  comments7d: number;
  prior7d: number;
  replies7d: number;
  posts7d: number;
  today: number;
  activeDays7d: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeHcw(input: {
  comments: {
    id: string; postId: string; parentId: string | null;
    body: string; postBody?: string; createdAt: string;
  }[];
  now?: Date;
}): Hcw {
  const now = input.now ?? new Date();
  type Entry = {
    tag: string; comments: number; replies: number;
    postIds: Set<string>; latestPostId: string; latestAt: number;
  };
  const byTag = new Map<string, Entry>();
  const seen = new Set<string>();
  const postIds = new Set<string>();
  const activeDays = new Set<string>();
  let comments7d = 0;
  let prior7d = 0;
  let replies7d = 0;
  let today = 0;
  const todayKey = now.toISOString().slice(0, 10);
  for (const comment of input.comments) {
    if (!comment.id || seen.has(comment.id)) continue;
    const created = timeOf(comment.createdAt);
    if (!Number.isFinite(created) || created > now.getTime()) continue;
    if (created >= now.getTime() - 14 * DAY_MS
      && created < now.getTime() - 7 * DAY_MS) {
      seen.add(comment.id);
      prior7d += 1;
      continue;
    }
    if (!inPastWindow(created, now, 7)) continue;
    seen.add(comment.id);
    comments7d += 1;
    if (comment.parentId) replies7d += 1;
    if (comment.postId) postIds.add(comment.postId);
    const dayKey = new Date(created).toISOString().slice(0, 10);
    activeDays.add(dayKey);
    if (dayKey === todayKey) today += 1;
    const tags = publicTags(
      `${comment.body ?? ''} ${comment.postBody ?? ''}`);
    for (const tag of tags) {
      const key = norm(tag);
      const entry = byTag.get(key) ?? {
        tag, comments: 0, replies: 0, postIds: new Set<string>(),
        latestPostId: '', latestAt: 0,
      };
      entry.comments += 1;
      if (comment.parentId) entry.replies += 1;
      if (comment.postId) entry.postIds.add(comment.postId);
      if (created >= entry.latestAt) {
        entry.latestAt = created;
        entry.latestPostId = comment.postId ?? '';
      }
      byTag.set(key, entry);
    }
  }
  const rows = [...byTag.values()]
    .sort((a, b) => b.comments - a.comments
      || b.postIds.size - a.postIds.size
      || norm(a.tag).localeCompare(norm(b.tag)))
    .slice(0, 5)
    .map((entry): HcwRow => ({
      tag: entry.tag,
      comments: entry.comments,
      replies: entry.replies,
      posts: entry.postIds.size,
      sharePercent: share(entry.comments, comments7d),
      latestPostId: entry.latestPostId,
    }));
  return {
    rows,
    comments7d,
    prior7d,
    replies7d,
    posts7d: postIds.size,
    today,
    activeDays7d: activeDays.size,
    direction: directionOf(comments7d, prior7d),
    quiet: comments7d === 0 && prior7d === 0,
  };
}

// --- 2. Explore group topic x region x interest summary ------------------

export type GtriRow = {
  topic: string;
  region: string;
  interest: string;
  groups: number;
  meetups: number;
  going: number;
  members: number;
  myGroups: number;
  sharePercent: number;
  myInterest: boolean;
  representativeGroupId: string;
  representativeName: string;
};

export type Gtri = {
  rows: GtriRow[];
  groups: number;
  meetups28d: number;
  triples: number;
  members: number;
  unplaced: number;
  unknown: number;
  quiet: boolean;
};

export function summarizeGtri(input: {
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
  myInterests: string[];
  now?: Date;
}): Gtri {
  const now = input.now ?? new Date();
  const groupById = new Map<string, (typeof input.groups)[number]>();
  for (const group of input.groups) {
    if (!group.id || group.sample || group.seed
      || group.status === 'archived' || groupById.has(group.id)) {
      continue;
    }
    groupById.set(group.id, group);
  }
  // Place each group by its next-28-days meetup regions.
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
    memberIds: Set<string>; myGroupIds: Set<string>;
    byGroup: Map<string, number>; myInterest: boolean;
  };
  const byTriple = new Map<string, Entry>();
  const placedMembers = new Set<string>();
  let unknown = 0;
  for (const member of input.members ?? []) {
    const group = groupById.get(member.communityId);
    const regions = regionsByGroup.get(member.communityId);
    if (!group || !regions || !member.userId) continue;
    const interests = [...new Map(
      (member.interests ?? [])
        .map((value) => [norm(value), value.trim()] as const)
        .filter(([key]) => key),
    ).entries()];
    if (interests.length === 0) {
      unknown += 1;
      continue;
    }
    placedMembers.add(member.userId);
    const topic = norm(group.topic) || 'general';
    for (const [region, cell] of regions) {
      for (const [key, label] of interests) {
        const tripleKey = `${topic}|${norm(region)}|${key}`;
        const entry = byTriple.get(tripleKey) ?? {
          topic, region, interest: label,
          groupIds: new Set<string>(), meetups: 0, going: 0,
          memberIds: new Set<string>(), myGroupIds: new Set<string>(),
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
        entry.memberIds.add(member.userId);
        byTriple.set(tripleKey, entry);
      }
    }
  }
  const rows = [...byTriple.values()]
    .sort((a, b) => b.memberIds.size - a.memberIds.size
      || b.groupIds.size - a.groupIds.size
      || `${a.topic}|${norm(a.region)}|${norm(a.interest)}`
        .localeCompare(
          `${b.topic}|${norm(b.region)}|${norm(b.interest)}`))
    .slice(0, 5)
    .map((entry): GtriRow => {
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
    unplaced: groupById.size - regionsByGroup.size,
    unknown,
    quiet: input.members === null || rows.length === 0,
  };
}

// --- 3. Meetup review interest x region summary --------------------------

export type RirsRow = {
  interest: string;
  city: string;
  reviews: number;
  authors: number;
  averageRating: number;
  positive: number;
  sharePercent: number;
  myInterest: boolean;
  myCity: boolean;
};

export type Rirs = {
  rows: RirsRow[];
  reviews90d: number;
  authors: number;
  pairs: number;
  unknown: number;
  quiet: boolean;
};

export function summarizeRirs(input: {
  reviews: {
    id: string; userId: string; rating: number; createdAt: string;
  }[];
  /** Declared interests and city per author; private
   *  profiles are absent or empty and stay unknown. */
  profiles: Record<string, { interests: string[]; city: string }>;
  myInterests: string[];
  myCity: string;
  now?: Date;
}): Rirs {
  const now = input.now ?? new Date();
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  const myCity = norm(input.myCity);
  type Entry = {
    interest: string; city: string; reviews: number;
    authorIds: Set<string>; ratingSum: number; positive: number;
    myInterest: boolean; myCity: boolean;
  };
  const byPair = new Map<string, Entry>();
  const seen = new Set<string>();
  const authorIds = new Set<string>();
  let reviews90d = 0;
  let unknown = 0;
  for (const review of input.reviews) {
    if (!review.id || seen.has(review.id) || !review.userId) continue;
    if (!inPastWindow(timeOf(review.createdAt), now, 90)) continue;
    seen.add(review.id);
    const profile = input.profiles[review.userId];
    const interests = [...new Map(
      (profile?.interests ?? [])
        .map((value) => [norm(value), value.trim()] as const)
        .filter(([key]) => key),
    ).entries()];
    const city = (profile?.city ?? '').trim();
    if (interests.length === 0 || !city) {
      unknown += 1;
      continue;
    }
    reviews90d += 1;
    authorIds.add(review.userId);
    const rating = Math.min(5, Math.max(0, review.rating || 0));
    for (const [key, label] of interests) {
      const pairKey = `${key}|${norm(city)}`;
      const entry = byPair.get(pairKey) ?? {
        interest: label, city, reviews: 0,
        authorIds: new Set<string>(), ratingSum: 0, positive: 0,
        myInterest: mine.has(key),
        myCity: myCity !== '' && norm(city) === myCity,
      };
      entry.reviews += 1;
      entry.authorIds.add(review.userId);
      entry.ratingSum += rating;
      if (rating >= 4) entry.positive += 1;
      byPair.set(pairKey, entry);
    }
  }
  const rows = [...byPair.values()]
    .sort((a, b) => b.reviews - a.reviews
      || b.authorIds.size - a.authorIds.size
      || `${norm(a.interest)}|${norm(a.city)}`
        .localeCompare(`${norm(b.interest)}|${norm(b.city)}`))
    .slice(0, 5)
    .map((entry): RirsRow => ({
      interest: entry.interest,
      city: entry.city,
      reviews: entry.reviews,
      authors: entry.authorIds.size,
      averageRating: entry.reviews === 0 ? 0
        : Math.round((entry.ratingSum / entry.reviews) * 10) / 10,
      positive: entry.positive,
      sharePercent: share(entry.reviews, reviews90d),
      myInterest: entry.myInterest,
      myCity: entry.myCity,
    }));
  return {
    rows,
    reviews90d,
    authors: authorIds.size,
    pairs: byPair.size,
    unknown,
    quiet: rows.length === 0,
  };
}

// --- 4. Group board category x hashtag summary ---------------------------

export type BchsRow = {
  category: string;
  tag: string;
  posts: number;
  authors: number;
  photoPosts: number;
  sharePercent: number;
  latestPostId: string;
};

export type Bchs = {
  rows: BchsRow[];
  tagged30d: number;
  posts30d: number;
  pairs: number;
  untagged30d: number;
  quiet: boolean;
};

export function summarizeBchs(input: {
  posts: {
    id: string; userId: string; body: string; createdAt: string;
    kind: string; category: string; photoUrl?: string | null;
  }[];
  now?: Date;
}): Bchs {
  const now = input.now ?? new Date();
  type Entry = {
    category: string; tag: string; posts: number;
    authorIds: Set<string>; photoPosts: number;
    latestPostId: string; latestAt: number;
  };
  const byPair = new Map<string, Entry>();
  const seen = new Set<string>();
  let tagged30d = 0;
  let posts30d = 0;
  let untagged30d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id)
      || post.kind === 'announcement') continue;
    const created = timeOf(post.createdAt);
    if (!inPastWindow(created, now, 30)) continue;
    seen.add(post.id);
    posts30d += 1;
    const tags = publicTags(post.body);
    if (tags.length === 0) {
      untagged30d += 1;
      continue;
    }
    tagged30d += 1;
    const category = norm(post.category) || 'general';
    for (const tag of tags) {
      const key = `${category}|${norm(tag)}`;
      const entry = byPair.get(key) ?? {
        category, tag, posts: 0, authorIds: new Set<string>(),
        photoPosts: 0, latestPostId: '', latestAt: 0,
      };
      entry.posts += 1;
      if (post.userId) entry.authorIds.add(post.userId);
      if (post.photoUrl) entry.photoPosts += 1;
      if (created >= entry.latestAt) {
        entry.latestAt = created;
        entry.latestPostId = post.id;
      }
      byPair.set(key, entry);
    }
  }
  const rows = [...byPair.values()]
    .sort((a, b) => b.posts - a.posts
      || b.authorIds.size - a.authorIds.size
      || `${a.category}|${norm(a.tag)}`
        .localeCompare(`${b.category}|${norm(b.tag)}`))
    .slice(0, 5)
    .map((entry): BchsRow => ({
      category: entry.category,
      tag: entry.tag,
      posts: entry.posts,
      authors: entry.authorIds.size,
      photoPosts: entry.photoPosts,
      sharePercent: share(entry.posts, tagged30d),
      latestPostId: entry.latestPostId,
    }));
  return {
    rows,
    tagged30d,
    posts30d,
    pairs: byPair.size,
    untagged30d,
    quiet: rows.length === 0,
  };
}

// --- 5. Challenge check-in cheer x photo summary -------------------------

export type CcpsRow = {
  userId: string;
  displayName: string;
  cheers: number;
  photoCheers: number;
  checkins: number;
  photoCheckins: number;
  sharePercent: number;
  mine: boolean;
};

export type Ccps = {
  rows: CcpsRow[];
  cheers28d: number;
  photoCheers28d: number;
  textCheers28d: number;
  cheeredCheckins: number;
  photoCheeredCheckins: number;
  authors: number;
  photoSharePercent: number;
  quiet: boolean;
};

export function summarizeCcps(input: {
  checkins: {
    id: string; userId: string; displayName: string;
    photoUrl: string | null; reviewStatus?: string | null;
    mine?: boolean;
  }[];
  cheers: {
    id: string; checkinId: string; userId: string;
    createdAt: string; mine?: boolean;
  }[];
  now?: Date;
}): Ccps {
  const now = input.now ?? new Date();
  const checkinById = new Map<string, (typeof input.checkins)[number]>();
  for (const checkin of input.checkins) {
    if (!checkin.id || checkin.reviewStatus === 'rejected'
      || checkinById.has(checkin.id)) continue;
    checkinById.set(checkin.id, checkin);
  }
  type Entry = {
    userId: string; displayName: string; cheers: number;
    photoCheers: number; checkinIds: Set<string>;
    photoCheckinIds: Set<string>; mine: boolean;
  };
  const byAuthor = new Map<string, Entry>();
  const seen = new Set<string>();
  const cheeredIds = new Set<string>();
  const photoCheeredIds = new Set<string>();
  const cheerAuthors = new Set<string>();
  let cheers28d = 0;
  let photoCheers28d = 0;
  for (const cheer of input.cheers) {
    if (!cheer.id || seen.has(cheer.id)) continue;
    if (!inPastWindow(timeOf(cheer.createdAt), now, 28)) continue;
    const checkin = checkinById.get(cheer.checkinId);
    if (!checkin) continue;
    // My cheer on my own check-in is not applause.
    if (cheer.mine && checkin.mine) continue;
    seen.add(cheer.id);
    cheers28d += 1;
    if (cheer.userId) cheerAuthors.add(cheer.userId);
    cheeredIds.add(checkin.id);
    const hasPhoto = Boolean(checkin.photoUrl);
    if (hasPhoto) {
      photoCheers28d += 1;
      photoCheeredIds.add(checkin.id);
    }
    const entry = byAuthor.get(checkin.userId) ?? {
      userId: checkin.userId,
      displayName: checkin.displayName ?? '',
      cheers: 0, photoCheers: 0, checkinIds: new Set<string>(),
      photoCheckinIds: new Set<string>(),
      mine: checkin.mine === true,
    };
    entry.cheers += 1;
    if (hasPhoto) entry.photoCheers += 1;
    entry.checkinIds.add(checkin.id);
    if (hasPhoto) entry.photoCheckinIds.add(checkin.id);
    byAuthor.set(checkin.userId, entry);
  }
  const rows = [...byAuthor.values()]
    .sort((a, b) => b.cheers - a.cheers
      || b.photoCheers - a.photoCheers
      || a.userId.localeCompare(b.userId))
    .slice(0, 5)
    .map((entry): CcpsRow => ({
      userId: entry.userId,
      displayName: entry.displayName,
      cheers: entry.cheers,
      photoCheers: entry.photoCheers,
      checkins: entry.checkinIds.size,
      photoCheckins: entry.photoCheckinIds.size,
      sharePercent: share(entry.cheers, cheers28d),
      mine: entry.mine,
    }));
  return {
    rows,
    cheers28d,
    photoCheers28d,
    textCheers28d: cheers28d - photoCheers28d,
    cheeredCheckins: cheeredIds.size,
    photoCheeredCheckins: photoCheeredIds.size,
    authors: cheerAuthors.size,
    photoSharePercent: share(photoCheers28d, cheers28d),
    quiet: cheers28d === 0,
  };
}

// --- 6. My challenge hashtag summary -------------------------------------

export type MchhsRow = {
  tag: string;
  challenges: number;
  created: number;
  joined: number;
  active: number;
  sharePercent: number;
  latestTitle: string;
};

export type Mchhs = {
  rows: MchhsRow[];
  taggedChallenges: number;
  myChallenges: number;
  kinds: number;
  untagged: number;
  quiet: boolean;
};

export function summarizeMchhs(input: {
  challenges: {
    id: string; title: string; description: string;
    startsOn: string; endsOn: string;
    joined: boolean; mine: boolean; seed?: boolean;
  }[];
  now?: Date;
}): Mchhs {
  const now = input.now ?? new Date();
  type Entry = {
    tag: string; challengeIds: Set<string>; created: number;
    joined: number; active: number;
    latestTitle: string; latestAt: number;
  };
  const byTag = new Map<string, Entry>();
  const seen = new Set<string>();
  let taggedChallenges = 0;
  let myChallenges = 0;
  let untagged = 0;
  for (const challenge of input.challenges) {
    if (!challenge.id || seen.has(challenge.id) || challenge.seed) {
      continue;
    }
    if (!challenge.mine && !challenge.joined) continue;
    const starts = timeOf(challenge.startsOn);
    const ends = timeOf(challenge.endsOn);
    if (!Number.isFinite(starts) || !Number.isFinite(ends)
      || ends < now.getTime() - 90 * DAY_MS
      || starts > now.getTime() + 90 * DAY_MS) continue;
    seen.add(challenge.id);
    myChallenges += 1;
    const tags = publicTags(
      `${challenge.title ?? ''} ${challenge.description ?? ''}`);
    if (tags.length === 0) {
      untagged += 1;
      continue;
    }
    taggedChallenges += 1;
    const active = starts <= now.getTime()
      && ends >= now.getTime() - DAY_MS;
    for (const tag of tags) {
      const key = norm(tag);
      const entry = byTag.get(key) ?? {
        tag, challengeIds: new Set<string>(), created: 0,
        joined: 0, active: 0, latestTitle: '', latestAt: 0,
      };
      if (!entry.challengeIds.has(challenge.id)) {
        entry.challengeIds.add(challenge.id);
        if (challenge.mine) entry.created += 1;
        if (challenge.joined) entry.joined += 1;
        if (active) entry.active += 1;
        if (starts >= entry.latestAt) {
          entry.latestAt = starts;
          entry.latestTitle = challenge.title ?? '';
        }
      }
      byTag.set(key, entry);
    }
  }
  const rows = [...byTag.values()]
    .sort((a, b) => b.challengeIds.size - a.challengeIds.size
      || b.active - a.active
      || norm(a.tag).localeCompare(norm(b.tag)))
    .slice(0, 5)
    .map((entry): MchhsRow => ({
      tag: entry.tag,
      challenges: entry.challengeIds.size,
      created: entry.created,
      joined: entry.joined,
      active: entry.active,
      sharePercent: share(entry.challengeIds.size, taggedChallenges),
      latestTitle: entry.latestTitle,
    }));
  return {
    rows,
    taggedChallenges,
    myChallenges,
    kinds: byTag.size,
    untagged,
    quiet: rows.length === 0,
  };
}

// --- Admin aggregates ----------------------------------------------------

export type Batch94AdminMetrics = {
  hcwComments7d: number | null;
  hcwPrior7d: number | null;
  hcwMembers7d: number | null;
  gtriGroups: number | null;
  gtriTriples: number | null;
  gtriMeetups28d: number | null;
  rirsReviews90d: number | null;
  rirsPairs90d: number | null;
  rirsAuthors90d: number | null;
  bchsPosts30d: number | null;
  bchsPairs30d: number | null;
  bchsAuthors30d: number | null;
  ccpsCheers28d: number | null;
  ccpsPhotoCheered28d: number | null;
  ccpsAuthors28d: number | null;
  mchhsChallenges90d: number | null;
  mchhsTags90d: number | null;
  mchhsMembers90d: number | null;
};

export const BATCH94_ADMIN_UNAVAILABLE: Batch94AdminMetrics = {
  hcwComments7d: null, hcwPrior7d: null, hcwMembers7d: null,
  gtriGroups: null, gtriTriples: null, gtriMeetups28d: null,
  rirsReviews90d: null, rirsPairs90d: null, rirsAuthors90d: null,
  bchsPosts30d: null, bchsPairs30d: null, bchsAuthors30d: null,
  ccpsCheers28d: null, ccpsPhotoCheered28d: null,
  ccpsAuthors28d: null,
  mchhsChallenges90d: null, mchhsTags90d: null,
  mchhsMembers90d: null,
};

export function summarizeBatch94AdminMetrics(input: {
  comments: {
    id: string; userId: string; createdAt: string;
  }[] | null;
  groups: {
    id: string; name: string; topic: string;
    status?: string; seed?: boolean;
  }[] | null;
  groupTopicKnown: boolean;
  meetups: {
    id: string; communityId: string; startsAt: string;
    location: string | null; seed?: boolean;
  }[] | null;
  members: {
    communityId: string; userId: string; status: string;
  }[] | null;
  profiles: {
    id: string; city: string; interests: string[];
    visibility?: string | null;
  }[] | null;
  profileCityKnown: boolean;
  profileInterestsKnown: boolean;
  reviews: {
    id: string; userId: string; rating: number; createdAt: string;
  }[] | null;
  boardPosts: {
    id: string; communityId: string; userId: string; body: string;
    createdAt: string; kind: string; category: string;
    photoPath: string | null;
  }[] | null;
  boardCategoryKnown: boolean;
  boardKindKnown: boolean;
  checkins: {
    id: string; userId: string; photoPath: string | null;
    reviewStatus?: string | null;
  }[] | null;
  checkinPhotoKnown: boolean;
  cheers: {
    id: string; checkinId: string; userId: string;
    createdAt: string;
  }[] | null;
  challenges: {
    id: string; title: string; description: string;
    startsOn: string; endsOn: string; createdBy: string;
    seed?: boolean;
  }[] | null;
  challengeDescriptionKnown: boolean;
  participants: { challengeId: string; userId: string }[] | null;
  now?: Date;
}): Batch94AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch94AdminMetrics = { ...BATCH94_ADMIN_UNAVAILABLE };

  // 1. Comments of the last 7 days, the prior 7 and the
  // members who wrote them. Bodies are never read here.
  if (input.comments !== null) {
    let current = 0;
    let prior = 0;
    const members = new Set<string>();
    const seen = new Set<string>();
    for (const comment of input.comments) {
      if (!comment.id || seen.has(comment.id)) continue;
      const created = timeOf(comment.createdAt);
      if (!Number.isFinite(created) || created > now.getTime()) {
        continue;
      }
      if (inPastWindow(created, now, 7)) {
        seen.add(comment.id);
        current += 1;
        if (comment.userId) members.add(comment.userId);
      } else if (created >= now.getTime() - 14 * DAY_MS) {
        seen.add(comment.id);
        prior += 1;
      }
    }
    metrics.hcwComments7d = current;
    metrics.hcwPrior7d = prior;
    metrics.hcwMembers7d = members.size;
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

  // 2. Groups placed by next-28-days meetups, their
  // topic-region-interest triples and those meetups.
  if (input.groups !== null && input.groupTopicKnown
    && input.meetups !== null && input.members !== null
    && input.profiles !== null && input.profileInterestsKnown) {
    const summary = summarizeGtri({
      groups: input.groups.map((group) => ({
        id: group.id, name: '',
        topic: group.topic, member: false,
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
      myInterests: [],
      now,
    });
    metrics.gtriGroups = summary.groups;
    metrics.gtriTriples = summary.triples;
    metrics.gtriMeetups28d = summary.meetups28d;
  }

  // 3. Reviews of the last 90 days placed by author
  // interest and city, their pairs and authors.
  if (input.reviews !== null && profileKnown) {
    const profiles: Record<string, {
      interests: string[]; city: string;
    }> = {};
    for (const [id, profile] of profileOf) profiles[id] = profile;
    const summary = summarizeRirs({
      reviews: input.reviews,
      profiles,
      myInterests: [],
      myCity: '',
      now,
    });
    metrics.rirsReviews90d = summary.reviews90d;
    metrics.rirsPairs90d = summary.pairs;
    metrics.rirsAuthors90d = summary.authors;
  }

  // 4. Hashtagged board posts of the last 30 days, their
  // category-hashtag pairs and authors. Bodies are scanned
  // for hashtags only, never reported.
  if (input.boardPosts !== null && input.boardCategoryKnown) {
    const summary = summarizeBchs({
      posts: input.boardPosts.map((post) => ({
        id: post.id, userId: post.userId, body: post.body,
        createdAt: post.createdAt,
        kind: input.boardKindKnown ? post.kind : 'post',
        category: post.category,
        photoUrl: post.photoPath,
      })),
      now,
    });
    metrics.bchsPosts30d = summary.tagged30d;
    metrics.bchsPairs30d = summary.pairs;
    const authors = new Set<string>();
    for (const post of input.boardPosts) {
      if (input.boardKindKnown && post.kind === 'announcement') {
        continue;
      }
      if (!inPastWindow(timeOf(post.createdAt), now, 30)) continue;
      if (publicTags(post.body).length === 0) continue;
      if (post.userId) authors.add(post.userId);
    }
    metrics.bchsAuthors30d = authors.size;
  }

  // 5. Cheers of the last 28 days on readable check-ins,
  // photo check-ins cheered and cheer authors. Self-cheers
  // cannot be told apart here, so the count is every cheer
  // on a non-rejected check-in, as labeled.
  if (input.checkins !== null && input.checkinPhotoKnown
    && input.cheers !== null) {
    const summary = summarizeCcps({
      checkins: input.checkins.map((checkin) => ({
        id: checkin.id, userId: checkin.userId, displayName: '',
        photoUrl: checkin.photoPath,
        reviewStatus: checkin.reviewStatus,
      })),
      cheers: input.cheers,
      now,
    });
    metrics.ccpsCheers28d = summary.cheers28d;
    metrics.ccpsPhotoCheered28d = summary.photoCheeredCheckins;
    metrics.ccpsAuthors28d = summary.authors;
  }

  // 6. Hashtagged challenges overlapping 90 days either
  // way, their tag kinds and connected members. Titles and
  // descriptions are scanned for hashtags only.
  if (input.challenges !== null && input.challengeDescriptionKnown) {
    const tags = new Set<string>();
    const taggedIds = new Set<string>();
    for (const challenge of input.challenges) {
      if (challenge.seed) continue;
      const starts = timeOf(challenge.startsOn);
      const ends = timeOf(challenge.endsOn);
      if (!Number.isFinite(starts) || !Number.isFinite(ends)
        || ends < now.getTime() - 90 * DAY_MS
        || starts > now.getTime() + 90 * DAY_MS) continue;
      const found = publicTags(
        `${challenge.title ?? ''} ${challenge.description ?? ''}`);
      if (found.length === 0) continue;
      taggedIds.add(challenge.id);
      for (const tag of found) tags.add(norm(tag));
    }
    metrics.mchhsChallenges90d = taggedIds.size;
    metrics.mchhsTags90d = tags.size;
    if (input.participants !== null) {
      const connected = new Set<string>();
      for (const challenge of input.challenges) {
        if (taggedIds.has(challenge.id) && challenge.createdBy) {
          connected.add(challenge.createdBy);
        }
      }
      for (const participant of input.participants) {
        if (taggedIds.has(participant.challengeId)
          && participant.userId) {
          connected.add(participant.userId);
        }
      }
      metrics.mchhsMembers90d = connected.size;
    }
  }

  return metrics;
}
