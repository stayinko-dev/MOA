import { extractHashtags } from '../feed/composeTools';
import { regionOfLocation } from '../explore/exploreBrowse';

/**
 * Batch unit 85, six units in one PR, no migration:
 * 1. Feed photo hashtag summary: hashtags on photo posts
 *    of the last 30 days. Sample, scheduled and internal
 *    marker tags never count.
 * 2. Explore group topic x region trend: meetups of the
 *    next 28 days against the following 28 days by group
 *    topic and meetup region. Scheduled supply, not search
 *    demand; unlocated meetups stay unplaced.
 * 3. Meetup attendee region rank trend: declared cities
 *    ranked by RSVPs of the last 14 days with the earlier
 *    cohort rank. Private or undeclared cities stay unknown.
 * 4. Group member interest rank trend: declared interests
 *    ranked by members who joined in the last 28 days with
 *    the earlier cohort rank. Private profiles stay unknown.
 * 5. Challenge check-in photo ranking: members ranked by
 *    photo check-ins of the last 28 days with the prior
 *    28 days rank. Rejected check-ins never count.
 * 6. My comment weekly trend: my comments in the last
 *    four weeks against the prior 28 days. Bodies are only
 *    measured for length, never quoted.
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

function cleanList(values: string[] | undefined): string[] {
  return [...new Set((values ?? []).map(norm).filter(Boolean))];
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

// --- 1. Feed photo hashtag summary --------------------------------------

export type PhotoHashtagRow = {
  tag: string;
  photoPosts: number;
  photos: number;
  authors: number;
  reactions: number;
  recent7d: number;
  multiPhoto: number;
  sharePercent: number;
  latestPostId: string;
};

export type PhotoHashtagSummary = {
  rows: PhotoHashtagRow[];
  taggedPhotoPosts: number;
  untaggedPhotoPosts: number;
  photos: number;
  authors: number;
  kinds: number;
  reactions: number;
  recent7d: number;
  quiet: boolean;
};

export function summarizePhotoHashtagSummary(input: {
  posts: {
    id: string; authorId: string; body: string; createdAt: string;
    imageUrls?: string[]; likeCount?: number; commentCount?: number;
    sample?: boolean; scheduledAt?: string | null;
  }[];
  now?: Date;
}): PhotoHashtagSummary {
  const now = input.now ?? new Date();
  type Entry = Omit<PhotoHashtagRow, 'authors' | 'sharePercent'> & {
    authorIds: Set<string>; latestAt: string;
  };
  const byTag = new Map<string, Entry>();
  const seen = new Set<string>();
  const authors = new Set<string>();
  let taggedPhotoPosts = 0;
  let untaggedPhotoPosts = 0;
  let photos = 0;
  let reactions = 0;
  let recent7d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.sample
      || post.scheduledAt) continue;
    const images = (post.imageUrls ?? []).filter(Boolean);
    if (images.length === 0) continue;
    const time = timeOf(post.createdAt);
    if (!inPastWindow(time, now, 30)) continue;
    seen.add(post.id);
    const tags = [...new Map(
      extractHashtags(post.body ?? '')
        .map((tag): [string, string] => [norm(tag), tag.trim()])
        .filter(([key]) => key !== '' && !key.startsWith('moa')),
    ).entries()];
    if (tags.length === 0) {
      untaggedPhotoPosts += 1;
      continue;
    }
    taggedPhotoPosts += 1;
    photos += images.length;
    if (post.authorId) authors.add(post.authorId);
    const postReactions = Math.max(0, post.likeCount || 0)
      + Math.max(0, post.commentCount || 0);
    reactions += postReactions;
    const recent = inPastWindow(time, now, 7);
    if (recent) recent7d += 1;
    for (const [key, label] of tags) {
      const entry = byTag.get(key) ?? {
        tag: label, photoPosts: 0, photos: 0,
        authorIds: new Set<string>(), reactions: 0,
        recent7d: 0, multiPhoto: 0,
        latestPostId: '', latestAt: '',
      };
      entry.photoPosts += 1;
      entry.photos += images.length;
      if (post.authorId) entry.authorIds.add(post.authorId);
      entry.reactions += postReactions;
      if (recent) entry.recent7d += 1;
      if (images.length > 1) entry.multiPhoto += 1;
      if (post.createdAt > entry.latestAt) {
        entry.latestAt = post.createdAt;
        entry.latestPostId = post.id;
      }
      byTag.set(key, entry);
    }
  }
  const attributed = [...byTag.values()]
    .reduce((sum, entry) => sum + entry.photoPosts, 0);
  const rows = [...byTag.values()]
    .map(({ authorIds, latestAt: _latestAt, ...row }): PhotoHashtagRow => ({
      ...row,
      authors: authorIds.size,
      sharePercent: share(row.photoPosts, attributed),
    }))
    .sort((a, b) => b.photoPosts - a.photoPosts
      || b.reactions - a.reactions || a.tag.localeCompare(b.tag))
    .slice(0, 5);
  return {
    rows,
    taggedPhotoPosts,
    untaggedPhotoPosts,
    photos,
    authors: authors.size,
    kinds: byTag.size,
    reactions,
    recent7d,
    quiet: taggedPhotoPosts === 0,
  };
}

// --- 2. Explore group topic x region trend ------------------------------

export type GroupTopicRegionTrendRow = {
  topic: string;
  region: string;
  next28d: number;
  following28d: number;
  direction: TrendDirection;
  groups: number;
  going: number;
  openJoin: number;
  myGroups: number;
  sharePercent: number;
  representativeGroupId: string;
  representativeGroupName: string;
  nextStartsAt: string;
};

export type GroupTopicRegionTrend = {
  rows: GroupTopicRegionTrendRow[];
  next28d: number;
  following28d: number;
  pairs: number;
  groups: number;
  unplaced: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeGroupTopicRegionTrend(input: {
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
}): GroupTopicRegionTrend {
  const now = input.now ?? new Date();
  const groupById = new Map<string, (typeof input.groups)[number]>();
  for (const group of input.groups) {
    if (!group.id || group.sample || group.seed
      || group.status === 'archived' || groupById.has(group.id)) continue;
    groupById.set(group.id, group);
  }
  type Entry = {
    topic: string; region: string;
    next28d: number; following28d: number;
    groups: Set<string>; going: number;
    openJoin: Set<string>; myGroups: Set<string>;
    byGroup: Map<string, number>; nextStartsAt: string;
  };
  const byPair = new Map<string, Entry>();
  const seen = new Set<string>();
  let next28d = 0;
  let following28d = 0;
  let unplaced = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()
      || time >= now.getTime() + 56 * DAY_MS) continue;
    seen.add(meetup.id);
    const group = groupById.get(meetup.communityId);
    const region = regionOfLocation(meetup.location);
    const recent = time < now.getTime() + 28 * DAY_MS;
    if (!group || !region) {
      unplaced += 1;
      continue;
    }
    if (recent) next28d += 1;
    else following28d += 1;
    const topic = norm(group.topic) || 'general';
    const key = `${topic}:${norm(region)}`;
    const entry = byPair.get(key) ?? {
      topic, region, next28d: 0, following28d: 0,
      groups: new Set<string>(), going: 0,
      openJoin: new Set<string>(), myGroups: new Set<string>(),
      byGroup: new Map<string, number>(), nextStartsAt: '',
    };
    if (recent) {
      entry.next28d += 1;
      entry.groups.add(group.id);
      entry.going += Math.max(0, meetup.goingCount || 0);
      if (group.joinPolicy === 'open') entry.openJoin.add(group.id);
      if (group.member) entry.myGroups.add(group.id);
      entry.byGroup.set(group.id,
        (entry.byGroup.get(group.id) ?? 0) + 1);
      if (!entry.nextStartsAt || meetup.startsAt < entry.nextStartsAt) {
        entry.nextStartsAt = meetup.startsAt;
      }
    } else {
      entry.following28d += 1;
    }
    byPair.set(key, entry);
  }
  const rows = [...byPair.values()]
    .filter((entry) => entry.next28d > 0)
    .map((entry): GroupTopicRegionTrendRow => {
      const top = [...entry.byGroup.entries()]
        .sort((a, b) => b[1] - a[1])[0];
      return {
        topic: entry.topic,
        region: entry.region,
        next28d: entry.next28d,
        following28d: entry.following28d,
        direction: directionOf(entry.next28d, entry.following28d),
        groups: entry.groups.size,
        going: entry.going,
        openJoin: entry.openJoin.size,
        myGroups: entry.myGroups.size,
        sharePercent: share(entry.next28d, next28d),
        representativeGroupId: top?.[0] ?? '',
        representativeGroupName: top
          ? groupById.get(top[0])?.name ?? '' : '',
        nextStartsAt: entry.nextStartsAt,
      };
    })
    .sort((a, b) => b.next28d - a.next28d || b.groups - a.groups
      || b.going - a.going || a.topic.localeCompare(b.topic)
      || a.region.localeCompare(b.region))
    .slice(0, 5);
  const groups = new Set<string>();
  for (const entry of byPair.values()) {
    for (const id of entry.groups) groups.add(id);
  }
  return {
    rows,
    next28d,
    following28d,
    pairs: byPair.size,
    groups: groups.size,
    unplaced,
    direction: directionOf(next28d, following28d),
    quiet: next28d === 0 && following28d === 0,
  };
}

// --- 3. Meetup attendee region rank trend -------------------------------

export type AttendeeRegionRankTrendRow = {
  city: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  recent: number;
  earlier: number;
  total: number;
  recentSharePercent: number;
  earlierSharePercent: number;
  mine: boolean;
};

export type AttendeeRegionRankTrend = {
  rows: AttendeeRegionRankTrendRow[];
  attendees: number;
  recentAttendees: number;
  earlierAttendees: number;
  known: number;
  unknown: number;
  unknownDate: number;
  kinds: number;
  quiet: boolean;
};

export function summarizeAttendeeRegionRankTrend(input: {
  attendees: { userId: string; city?: string; mine?: boolean }[];
  rsvpDates: { userId: string; createdAt: string }[];
  now?: Date;
}): AttendeeRegionRankTrend {
  const now = input.now ?? new Date();
  const dateByUser = new Map<string, number>();
  for (const row of input.rsvpDates) {
    const time = timeOf(row.createdAt);
    if (!row.userId || !Number.isFinite(time)
      || time > now.getTime()) continue;
    const prior = dateByUser.get(row.userId);
    if (prior === undefined || time < prior) {
      dateByUser.set(row.userId, time);
    }
  }
  type Entry = {
    city: string; recent: number; earlier: number; mine: boolean;
  };
  const byCity = new Map<string, Entry>();
  const seen = new Set<string>();
  let attendees = 0;
  let recentAttendees = 0;
  let earlierAttendees = 0;
  let known = 0;
  let unknown = 0;
  let unknownDate = 0;
  let recentKnown = 0;
  let earlierKnown = 0;
  for (const attendee of input.attendees) {
    if (!attendee.userId || seen.has(attendee.userId)) continue;
    seen.add(attendee.userId);
    attendees += 1;
    const city = (attendee.city ?? '').trim();
    if (city) known += 1;
    else unknown += 1;
    const time = dateByUser.get(attendee.userId);
    if (time === undefined) {
      unknownDate += 1;
      continue;
    }
    const recent = inPastWindow(time, now, 14);
    if (recent) recentAttendees += 1;
    else earlierAttendees += 1;
    if (!city) continue;
    if (recent) recentKnown += 1;
    else earlierKnown += 1;
    const key = norm(city);
    const entry = byCity.get(key) ?? {
      city, recent: 0, earlier: 0, mine: false,
    };
    if (recent) entry.recent += 1;
    else entry.earlier += 1;
    if (attendee.mine) entry.mine = true;
    byCity.set(key, entry);
  }
  const all = [...byCity.values()].map((entry) => ({
    city: entry.city,
    recent: entry.recent,
    earlier: entry.earlier,
    priorScore: entry.earlier,
    total: entry.recent + entry.earlier,
    recentSharePercent: share(entry.recent, recentKnown),
    earlierSharePercent: share(entry.earlier, earlierKnown),
    mine: entry.mine,
  }));
  const rows = rankRows(all, (row) => row.recent,
    (row) => norm(row.city))
    .map(({ priorScore: _priorScore, ...row }) => row);
  return {
    rows,
    attendees,
    recentAttendees,
    earlierAttendees,
    known,
    unknown,
    unknownDate,
    kinds: byCity.size,
    quiet: attendees < 2 || known === 0
      || recentAttendees + earlierAttendees === 0,
  };
}

// --- 4. Group member interest rank trend --------------------------------

export type MemberInterestRankTrendRow = {
  interest: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  recentMembers: number;
  earlierMembers: number;
  recentSharePercent: number;
  earlierSharePercent: number;
  activeAuthors28d: number;
  mine: boolean;
};

export type MemberInterestRankTrend = {
  rows: MemberInterestRankTrendRow[];
  recentMembers: number;
  earlierMembers: number;
  knownRecent: number;
  knownEarlier: number;
  kinds: number;
  unknown: number;
  unknownJoinDate: number;
  quiet: boolean;
};

export function summarizeMemberInterestRankTrend(input: {
  members: {
    userId: string; status: string; joinedAt?: string | null;
    interests?: string[]; visibility?: string | null;
    mine?: boolean;
  }[];
  posts: {
    id: string; userId: string; createdAt: string; kind?: string;
  }[];
  now?: Date;
}): MemberInterestRankTrend {
  const now = input.now ?? new Date();
  const activeAuthors = new Set<string>();
  for (const post of input.posts) {
    if (post.kind === 'announcement') continue;
    if (inPastWindow(timeOf(post.createdAt), now, 28)
      && post.userId) activeAuthors.add(post.userId);
  }
  const byInterest = new Map<string, {
    recent: Set<string>; earlier: Set<string>;
    active: Set<string>; mine: boolean;
  }>();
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
    const interests = member.visibility === 'private' && !member.mine
      ? [] : cleanList(member.interests);
    if (interests.length === 0) {
      unknown += 1;
      continue;
    }
    if (recent) knownRecent += 1;
    else knownEarlier += 1;
    for (const interest of interests) {
      const entry = byInterest.get(interest) ?? {
        recent: new Set<string>(), earlier: new Set<string>(),
        active: new Set<string>(), mine: false,
      };
      (recent ? entry.recent : entry.earlier).add(member.userId);
      if (activeAuthors.has(member.userId)) {
        entry.active.add(member.userId);
      }
      if (member.mine) entry.mine = true;
      byInterest.set(interest, entry);
    }
  }
  const all = [...byInterest.entries()].map(([interest, entry]) => ({
    interest,
    recentMembers: entry.recent.size,
    earlierMembers: entry.earlier.size,
    priorScore: entry.earlier.size,
    recentSharePercent: share(entry.recent.size, knownRecent),
    earlierSharePercent: share(entry.earlier.size, knownEarlier),
    activeAuthors28d: entry.active.size,
    mine: entry.mine,
  }));
  const rows = rankRows(all, (row) => row.recentMembers,
    (row) => row.interest)
    .map(({ priorScore: _priorScore, ...row }) => row);
  return {
    rows,
    recentMembers,
    earlierMembers,
    knownRecent,
    knownEarlier,
    kinds: byInterest.size,
    unknown,
    unknownJoinDate,
    quiet: knownRecent + knownEarlier === 0,
  };
}

// --- 5. Challenge check-in photo ranking --------------------------------

export type CheckinPhotoRankRow = {
  userId: string;
  displayName: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  photoCheckins: number;
  priorPhotoCheckins: number;
  checkins: number;
  photoSharePercent: number;
  cheers: number;
  mine: boolean;
};

export type CheckinPhotoRank = {
  rows: CheckinPhotoRankRow[];
  photoCheckins: number;
  priorPhotoCheckins: number;
  checkins: number;
  authors: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeCheckinPhotoRank(input: {
  checkins: {
    id: string; userId: string; displayName?: string;
    photoUrl?: string | null; createdAt: string;
    reviewStatus?: string | null; mine?: boolean;
  }[];
  cheers?: { id: string; checkinId: string }[];
  now?: Date;
}): CheckinPhotoRank {
  const now = input.now ?? new Date();
  const cheersByCheckin = new Map<string, number>();
  const seenCheers = new Set<string>();
  for (const cheer of input.cheers ?? []) {
    if (!cheer.id || seenCheers.has(cheer.id) || !cheer.checkinId) {
      continue;
    }
    seenCheers.add(cheer.id);
    cheersByCheckin.set(cheer.checkinId,
      (cheersByCheckin.get(cheer.checkinId) ?? 0) + 1);
  }
  type Entry = {
    userId: string; displayName: string;
    photoCheckins: number; priorPhotoCheckins: number;
    checkins: number; cheers: number; mine: boolean;
  };
  const byAuthor = new Map<string, Entry>();
  const seen = new Set<string>();
  let photoCheckins = 0;
  let priorPhotoCheckins = 0;
  let checkins = 0;
  for (const checkin of input.checkins) {
    if (!checkin.id || seen.has(checkin.id) || !checkin.userId
      || checkin.reviewStatus === 'rejected') continue;
    const time = timeOf(checkin.createdAt);
    if (!inPastWindow(time, now, 56)) continue;
    seen.add(checkin.id);
    const recent = inPastWindow(time, now, 28);
    const entry = byAuthor.get(checkin.userId) ?? {
      userId: checkin.userId,
      displayName: checkin.displayName ?? '',
      photoCheckins: 0, priorPhotoCheckins: 0,
      checkins: 0, cheers: 0, mine: false,
    };
    if (!entry.displayName && checkin.displayName) {
      entry.displayName = checkin.displayName;
    }
    if (checkin.mine) entry.mine = true;
    if (recent) {
      checkins += 1;
      entry.checkins += 1;
      if (checkin.photoUrl) {
        photoCheckins += 1;
        entry.photoCheckins += 1;
        entry.cheers += cheersByCheckin.get(checkin.id) ?? 0;
      }
    } else if (checkin.photoUrl) {
      priorPhotoCheckins += 1;
      entry.priorPhotoCheckins += 1;
    }
    byAuthor.set(checkin.userId, entry);
  }
  const all = [...byAuthor.values()]
    .filter((entry) => entry.photoCheckins > 0
      || entry.priorPhotoCheckins > 0)
    .map((entry) => ({
      userId: entry.userId,
      displayName: entry.displayName,
      photoCheckins: entry.photoCheckins,
      priorPhotoCheckins: entry.priorPhotoCheckins,
      priorScore: entry.priorPhotoCheckins,
      checkins: entry.checkins,
      photoSharePercent: share(entry.photoCheckins, entry.checkins),
      cheers: entry.cheers,
      mine: entry.mine,
    }));
  const rows = rankRows(all, (row) => row.photoCheckins,
    (row) => row.userId)
    .map(({ priorScore: _priorScore, ...row }) => row);
  return {
    rows,
    photoCheckins,
    priorPhotoCheckins,
    checkins,
    authors: all.filter((row) => row.photoCheckins > 0).length,
    direction: directionOf(photoCheckins, priorPhotoCheckins),
    quiet: photoCheckins === 0 && priorPhotoCheckins === 0,
  };
}

// --- 6. My comment weekly trend -----------------------------------------

export type MyCommentWeekLabel =
  'thisWeek' | 'weeksAgo1' | 'weeksAgo2' | 'weeksAgo3';

export type MyCommentWeeklyTrendWeek = {
  label: MyCommentWeekLabel;
  comments: number;
  replies: number;
  posts: number;
};

export type MyCommentWeeklyTrend = {
  weeks: MyCommentWeeklyTrendWeek[];
  comments28d: number;
  priorComments28d: number;
  replies28d: number;
  posts28d: number;
  activeDays28d: number;
  averageLength: number;
  today: number;
  bestWeek: MyCommentWeekLabel | '';
  direction: TrendDirection;
  quiet: boolean;
};

const WEEK_LABELS: MyCommentWeekLabel[] = [
  'thisWeek', 'weeksAgo1', 'weeksAgo2', 'weeksAgo3',
];

export function summarizeMyCommentWeeklyTrend(input: {
  comments: {
    id: string; postId: string; parentId: string | null;
    body: string; createdAt: string;
  }[] | null;
  now?: Date;
}): MyCommentWeeklyTrend {
  const empty: MyCommentWeeklyTrend = {
    weeks: WEEK_LABELS.map((label) => ({
      label, comments: 0, replies: 0, posts: 0,
    })),
    comments28d: 0, priorComments28d: 0, replies28d: 0,
    posts28d: 0, activeDays28d: 0, averageLength: 0,
    today: 0, bestWeek: '', direction: 'flat', quiet: true,
  };
  if (input.comments === null) return empty;
  const now = input.now ?? new Date();
  const buckets = WEEK_LABELS.map(() => ({
    comments: 0, replies: 0, posts: new Set<string>(),
  }));
  const seen = new Set<string>();
  const posts = new Set<string>();
  const days = new Set<string>();
  let comments28d = 0;
  let priorComments28d = 0;
  let replies28d = 0;
  let lengthSum = 0;
  let today = 0;
  const todayKey = now.toDateString();
  for (const comment of input.comments) {
    if (!comment.id || seen.has(comment.id)) continue;
    const time = timeOf(comment.createdAt);
    if (!inPastWindow(time, now, 56)) continue;
    seen.add(comment.id);
    if (!inPastWindow(time, now, 28)) {
      priorComments28d += 1;
      continue;
    }
    comments28d += 1;
    const ageDays = (now.getTime() - time) / DAY_MS;
    const bucket = buckets[Math.min(3, Math.floor(ageDays / 7))];
    bucket.comments += 1;
    if (comment.parentId) {
      bucket.replies += 1;
      replies28d += 1;
    }
    if (comment.postId) {
      bucket.posts.add(comment.postId);
      posts.add(comment.postId);
    }
    const date = new Date(time);
    days.add(date.toDateString());
    if (date.toDateString() === todayKey) today += 1;
    lengthSum += (comment.body ?? '').trim().length;
  }
  const weeks = buckets.map((bucket, index) => ({
    label: WEEK_LABELS[index],
    comments: bucket.comments,
    replies: bucket.replies,
    posts: bucket.posts.size,
  }));
  const best = [...weeks].sort((a, b) => b.comments - a.comments
    || b.replies - a.replies)[0];
  return {
    weeks,
    comments28d,
    priorComments28d,
    replies28d,
    posts28d: posts.size,
    activeDays28d: days.size,
    averageLength: comments28d === 0 ? 0
      : Math.round(lengthSum / comments28d),
    today,
    bestWeek: best && best.comments > 0 ? best.label : '',
    direction: directionOf(comments28d, priorComments28d),
    quiet: comments28d === 0 && priorComments28d === 0,
  };
}

// --- Admin aggregates (counts only) ------------------------------------

export type Batch85AdminMetrics = {
  photoHashtagPosts30d: number | null;
  photoHashtagAuthors30d: number | null;
  photoHashtagTags30d: number | null;
  groupTopicRegionTrendNext28d: number | null;
  groupTopicRegionTrendFollowing28d: number | null;
  groupTopicRegionTrendPairs56d: number | null;
  attendeeRegionRankTrendRecent14d: number | null;
  attendeeRegionRankTrendEarlier: number | null;
  attendeeRegionRankTrendKinds: number | null;
  memberInterestRankTrendRecent28d: number | null;
  memberInterestRankTrendEarlier: number | null;
  memberInterestRankTrendKinds: number | null;
  checkinPhotoRankPhotos28d: number | null;
  checkinPhotoRankPrior28d: number | null;
  checkinPhotoRankAuthors28d: number | null;
  myCommentWeeklyTrendComments28d: number | null;
  myCommentWeeklyTrendPrior28d: number | null;
  myCommentWeeklyTrendMembers28d: number | null;
};

export const BATCH85_ADMIN_UNAVAILABLE: Batch85AdminMetrics = {
  photoHashtagPosts30d: null,
  photoHashtagAuthors30d: null,
  photoHashtagTags30d: null,
  groupTopicRegionTrendNext28d: null,
  groupTopicRegionTrendFollowing28d: null,
  groupTopicRegionTrendPairs56d: null,
  attendeeRegionRankTrendRecent14d: null,
  attendeeRegionRankTrendEarlier: null,
  attendeeRegionRankTrendKinds: null,
  memberInterestRankTrendRecent28d: null,
  memberInterestRankTrendEarlier: null,
  memberInterestRankTrendKinds: null,
  checkinPhotoRankPhotos28d: null,
  checkinPhotoRankPrior28d: null,
  checkinPhotoRankAuthors28d: null,
  myCommentWeeklyTrendComments28d: null,
  myCommentWeeklyTrendPrior28d: null,
  myCommentWeeklyTrendMembers28d: null,
};

export function summarizeBatch85AdminMetrics(input: {
  posts: {
    id: string; userId: string; body: string; createdAt: string;
  }[] | null;
  media: { postId: string; mediaType: string }[] | null;
  mediaTypeKnown: boolean;
  groups: {
    id: string; topic: string; status: string; seed: boolean;
  }[] | null;
  groupTopicKnown: boolean;
  events: {
    id: string; communityId: string; startsAt: string;
    location: string | null; seed: boolean;
  }[] | null;
  rsvps: {
    eventId: string; userId: string; status: string;
    createdAt: string; city: string; visibility: string | null;
  }[] | null;
  rsvpCityKnown: boolean;
  members: {
    communityId: string; userId: string; status: string;
    joinedAt: string; interests: string[];
    visibility: string | null;
  }[] | null;
  memberInterestKnown: boolean;
  checkins: {
    id: string; userId: string; createdAt: string;
    photoPath: string; reviewStatus: string;
  }[] | null;
  checkinPhotoKnown: boolean;
  comments: {
    id: string; userId: string; createdAt: string;
  }[] | null;
  now?: Date;
}): Batch85AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch85AdminMetrics = { ...BATCH85_ADMIN_UNAVAILABLE };

  // 1. Photo posts with hashtags. Bodies are only scanned
  //    for tags here and never reported.
  if (input.posts !== null && input.media !== null
    && input.mediaTypeKnown) {
    const photoPostIds = new Set(input.media
      .filter((row) => row.mediaType === 'image')
      .map((row) => row.postId).filter(Boolean));
    const summary = summarizePhotoHashtagSummary({
      posts: input.posts.map((post) => ({
        id: post.id, authorId: post.userId, body: post.body,
        createdAt: post.createdAt,
        imageUrls: photoPostIds.has(post.id) ? ['photo'] : [],
      })),
      now,
    });
    metrics.photoHashtagPosts30d = summary.taggedPhotoPosts;
    metrics.photoHashtagAuthors30d = summary.authors;
    metrics.photoHashtagTags30d = summary.kinds;
  }

  // 2. Topic x region meetup supply, next vs following 28d.
  if (input.groups !== null && input.events !== null
    && input.groupTopicKnown) {
    const summary = summarizeGroupTopicRegionTrend({
      groups: input.groups.map((group) => ({
        id: group.id, name: '', topic: group.topic,
        joinPolicy: '', member: false, sample: false,
        seed: group.seed, status: group.status,
      })),
      meetups: input.events.map((event) => ({
        id: event.id, communityId: event.communityId,
        startsAt: event.startsAt, location: event.location,
        goingCount: 0, sample: false, seed: event.seed,
      })),
      now,
    });
    metrics.groupTopicRegionTrendNext28d = summary.next28d;
    metrics.groupTopicRegionTrendFollowing28d = summary.following28d;
    metrics.groupTopicRegionTrendPairs56d = summary.pairs;
  }

  // 3. Going RSVPs by declared city, recent 14d vs earlier.
  //    Seed meetups excluded when the flag is readable.
  if (input.rsvps !== null && input.rsvpCityKnown) {
    const seedEvents = new Set((input.events ?? [])
      .filter((event) => event.seed).map((event) => event.id));
    const going = input.rsvps.filter((rsvp) =>
      rsvp.status === 'going' && rsvp.userId
      && !seedEvents.has(rsvp.eventId));
    const summary = summarizeAttendeeRegionRankTrend({
      attendees: going.map((rsvp) => ({
        userId: `${rsvp.eventId}:${rsvp.userId}`,
        city: rsvp.visibility === 'private' ? '' : rsvp.city,
      })),
      rsvpDates: going.map((rsvp) => ({
        userId: `${rsvp.eventId}:${rsvp.userId}`,
        createdAt: rsvp.createdAt,
      })),
      now,
    });
    metrics.attendeeRegionRankTrendRecent14d =
      summary.recentAttendees;
    metrics.attendeeRegionRankTrendEarlier =
      summary.earlierAttendees;
    metrics.attendeeRegionRankTrendKinds = summary.kinds;
  }

  // 4. Active memberships by declared interest, joined in
  //    the last 28 days against earlier memberships.
  if (input.members !== null && input.memberInterestKnown) {
    const summary = summarizeMemberInterestRankTrend({
      members: input.members.map((member) => ({
        userId: `${member.communityId}:${member.userId}`,
        status: member.status,
        joinedAt: member.joinedAt,
        interests: member.interests,
        visibility: member.visibility,
      })),
      posts: [],
      now,
    });
    metrics.memberInterestRankTrendRecent28d = summary.recentMembers;
    metrics.memberInterestRankTrendEarlier = summary.earlierMembers;
    metrics.memberInterestRankTrendKinds = summary.kinds;
  }

  // 5. Photo check-ins, last 28 days against prior 28 days.
  if (input.checkins !== null && input.checkinPhotoKnown) {
    const summary = summarizeCheckinPhotoRank({
      checkins: input.checkins.map((checkin) => ({
        id: checkin.id, userId: checkin.userId,
        createdAt: checkin.createdAt,
        photoUrl: checkin.photoPath ? 'photo' : null,
        reviewStatus: checkin.reviewStatus,
      })),
      now,
    });
    metrics.checkinPhotoRankPhotos28d = summary.photoCheckins;
    metrics.checkinPhotoRankPrior28d = summary.priorPhotoCheckins;
    metrics.checkinPhotoRankAuthors28d = summary.authors;
  }

  // 6. Comments of the last 28 days against prior 28 days.
  if (input.comments !== null) {
    const seen = new Set<string>();
    const members = new Set<string>();
    let recent = 0;
    let prior = 0;
    for (const comment of input.comments) {
      if (!comment.id || seen.has(comment.id)) continue;
      const time = timeOf(comment.createdAt);
      if (!inPastWindow(time, now, 56)) continue;
      seen.add(comment.id);
      if (inPastWindow(time, now, 28)) {
        recent += 1;
        if (comment.userId) members.add(comment.userId);
      } else {
        prior += 1;
      }
    }
    metrics.myCommentWeeklyTrendComments28d = recent;
    metrics.myCommentWeeklyTrendPrior28d = prior;
    metrics.myCommentWeeklyTrendMembers28d = members.size;
  }

  return metrics;
}
