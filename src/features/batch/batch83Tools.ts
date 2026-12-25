import { regionOfLocation } from '../explore/exploreBrowse';

/**
 * Batch unit 83, six units in one PR, no migration:
 * 1. Feed topic comment ranking: topics ranked by the
 *    comment totals of posts created in the last 14 days,
 *    with the prior 14 days rank and movement. The feed
 *    loads comment counts, not comment dates, so this is
 *    post-date based and says so. Sample and scheduled
 *    posts never count.
 * 2. Explore meetup category x region trend: real meetups
 *    of the next 28 days against the following 28 days by
 *    category and place region. This is scheduled supply,
 *    not search demand. Meetups without a readable place
 *    or category stay unplaced, never guessed.
 * 3. Meetup attendee interest rank trend: declared
 *    interests ranked among attendees who RSVPed in the
 *    last 14 days, with the earlier cohort rank. Private
 *    profiles' interests stay unknown.
 * 4. Group member follow trend: new follow links between
 *    me and active group members in the last 28 days
 *    against the prior 28 days. Only my own links are
 *    read; links between other members are not shown.
 * 5. Challenge cheer ranking: members ranked by cheers
 *    given in the last 28 days, with the prior 28 days
 *    rank. Cheers on rejected check-ins never count and
 *    cheer bodies are never summarized.
 * 6. My post weekly trend: my posts of the last four
 *    weeks against the prior 28 days. Reactions are the
 *    cumulative counts on those posts, and says so.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles, topics,
 * city names and bodies are never reported.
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

function cleanList(values: string[] | undefined): string[] {
  return [...new Set((values ?? []).map(norm).filter(Boolean))];
}

export type RankMovement = 'up' | 'down' | 'same' | 'new';

/** Tied ranks (1, 2, 2, 4) by descending score. */
function tiedRanks<T>(
  rows: T[],
  score: (row: T) => number,
): Map<T, number> {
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

function movementOf(
  rank: number,
  priorRank: number | null,
): RankMovement {
  if (priorRank === null) return 'new';
  if (rank < priorRank) return 'up';
  if (rank > priorRank) return 'down';
  return 'same';
}

// --- 1. Feed topic comment ranking -------------------------------------

export type TopicCommentRankRow = {
  topic: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  comments: number;
  priorComments: number;
  posts: number;
  authors: number;
  sharePercent: number;
  averagePerPost: number;
  representativePostId: string;
};

export type TopicCommentRank = {
  rows: TopicCommentRankRow[];
  comments: number;
  priorComments: number;
  posts: number;
  kinds: number;
  untopicedComments: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeTopicCommentRank(input: {
  posts: {
    id: string; authorId: string; createdAt: string;
    commentCount: number; topics: string[];
    sample?: boolean; scheduledAt?: string | null;
  }[];
  now?: Date;
}): TopicCommentRank {
  const now = input.now ?? new Date();
  type Entry = {
    comments: number; priorComments: number;
    posts: Set<string>; authors: Set<string>;
    representativePostId: string; representativeComments: number;
  };
  const byTopic = new Map<string, Entry>();
  const seen = new Set<string>();
  let comments = 0;
  let priorComments = 0;
  let posts = 0;
  let untopicedComments = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.sample
      || post.scheduledAt) continue;
    const time = timeOf(post.createdAt);
    if (!inWindow(time, now, 28)) continue;
    const count = Math.max(0, Math.floor(post.commentCount || 0));
    if (count === 0) continue;
    seen.add(post.id);
    const recent = inWindow(time, now, 14);
    if (recent) {
      comments += count;
      posts += 1;
    } else {
      priorComments += count;
    }
    const topics = cleanList(post.topics);
    if (topics.length === 0) {
      if (recent) untopicedComments += count;
      continue;
    }
    for (const topic of topics) {
      const entry = byTopic.get(topic) ?? {
        comments: 0, priorComments: 0,
        posts: new Set<string>(), authors: new Set<string>(),
        representativePostId: '', representativeComments: -1,
      };
      if (recent) {
        entry.comments += count;
        entry.posts.add(post.id);
        if (post.authorId) entry.authors.add(post.authorId);
        if (count > entry.representativeComments) {
          entry.representativeComments = count;
          entry.representativePostId = post.id;
        }
      } else {
        entry.priorComments += count;
      }
      byTopic.set(topic, entry);
    }
  }
  const attributed = [...byTopic.values()]
    .reduce((sum, entry) => sum + entry.comments, 0);
  const all = [...byTopic.entries()].map(([topic, entry]) => ({
    topic,
    comments: entry.comments,
    priorComments: entry.priorComments,
    posts: entry.posts.size,
    authors: entry.authors.size,
    sharePercent: share(entry.comments, attributed),
    averagePerPost: entry.posts.size === 0 ? 0
      : Math.round((entry.comments / entry.posts.size) * 10) / 10,
    representativePostId: entry.representativePostId,
  }));
  const recentSorted = all.filter((row) => row.comments > 0)
    .sort((a, b) => b.comments - a.comments
      || b.posts - a.posts || a.topic.localeCompare(b.topic));
  const priorSorted = all.filter((row) => row.priorComments > 0)
    .sort((a, b) => b.priorComments - a.priorComments
      || a.topic.localeCompare(b.topic));
  const ranks = tiedRanks(recentSorted, (row) => row.comments);
  const priorRanks = tiedRanks(
    priorSorted, (row) => row.priorComments);
  const rows = recentSorted.slice(0, 5).map((row) => {
    const rank = ranks.get(row) ?? 0;
    const priorRow = priorSorted.find(
      (item) => item.topic === row.topic);
    const priorRank = priorRow
      ? priorRanks.get(priorRow) ?? null : null;
    return {
      ...row,
      rank,
      priorRank,
      movement: movementOf(rank, priorRank),
    };
  });
  return {
    rows,
    comments,
    priorComments,
    posts,
    kinds: recentSorted.length,
    untopicedComments,
    direction: directionOf(comments, priorComments),
    quiet: comments === 0 && priorComments === 0,
  };
}

// --- 2. Explore meetup category x region trend -------------------------

export type CategoryRegionTrendRow = {
  category: string;
  region: string;
  next: number;
  following: number;
  goingNext: number;
  freeNext: number;
  sharePercent: number;
  direction: TrendDirection;
  representativeMeetupId: string;
  representativeTitle: string;
};

export type CategoryRegionTrend = {
  rows: CategoryRegionTrendRow[];
  meetupsNext: number;
  meetupsFollowing: number;
  pairs: number;
  categories: number;
  regions: number;
  unplaced: number;
  goingNext: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeCategoryRegionTrend(input: {
  meetups: {
    id: string; topic: string; title: string;
    startsAt: string; location: string | null;
    goingCount: number; waitlistCount?: number;
    priceKrw?: number; sample: boolean; seed?: boolean;
  }[];
  now?: Date;
}): CategoryRegionTrend {
  const now = input.now ?? new Date();
  type Entry = {
    category: string; region: string;
    next: number; following: number;
    goingNext: number; freeNext: number;
    representativeMeetupId: string;
    representativeTitle: string; representativeStartsAt: string;
  };
  const byPair = new Map<string, Entry>();
  const seen = new Set<string>();
  let meetupsNext = 0;
  let meetupsFollowing = 0;
  let unplaced = 0;
  let goingNext = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()
      || time >= now.getTime() + 56 * DAY_MS) continue;
    seen.add(meetup.id);
    const next = time < now.getTime() + 28 * DAY_MS;
    const category = norm(meetup.topic ?? '');
    const region = regionOfLocation(meetup.location);
    if (!category || !region) {
      unplaced += 1;
      continue;
    }
    const demand = Math.max(0, meetup.goingCount || 0)
      + Math.max(0, meetup.waitlistCount || 0);
    if (next) {
      meetupsNext += 1;
      goingNext += demand;
    } else {
      meetupsFollowing += 1;
    }
    const key = `${category}MOA${region}`;
    const entry = byPair.get(key) ?? {
      category, region, next: 0, following: 0,
      goingNext: 0, freeNext: 0,
      representativeMeetupId: '', representativeTitle: '',
      representativeStartsAt: '',
    };
    if (next) {
      entry.next += 1;
      entry.goingNext += demand;
      if ((meetup.priceKrw ?? 0) <= 0) entry.freeNext += 1;
      if (!entry.representativeStartsAt
        || meetup.startsAt < entry.representativeStartsAt) {
        entry.representativeStartsAt = meetup.startsAt;
        entry.representativeMeetupId = meetup.id;
        entry.representativeTitle = meetup.title;
      }
    } else {
      entry.following += 1;
    }
    byPair.set(key, entry);
  }
  const rows = [...byPair.values()]
    .sort((a, b) => b.next - a.next
      || b.goingNext - a.goingNext
      || b.following - a.following
      || a.category.localeCompare(b.category)
      || a.region.localeCompare(b.region))
    .slice(0, 5)
    .map((entry): CategoryRegionTrendRow => ({
      category: entry.category,
      region: entry.region,
      next: entry.next,
      following: entry.following,
      goingNext: entry.goingNext,
      freeNext: entry.freeNext,
      sharePercent: share(entry.next, meetupsNext),
      direction: directionOf(entry.next, entry.following),
      representativeMeetupId: entry.representativeMeetupId,
      representativeTitle: entry.representativeTitle,
    }));
  return {
    rows,
    meetupsNext,
    meetupsFollowing,
    pairs: byPair.size,
    categories: new Set(
      [...byPair.values()].map((entry) => entry.category)).size,
    regions: new Set(
      [...byPair.values()].map((entry) => entry.region)).size,
    unplaced,
    goingNext,
    direction: directionOf(meetupsNext, meetupsFollowing),
    quiet: meetupsNext === 0 && meetupsFollowing === 0,
  };
}

// --- 3. Meetup attendee interest rank trend ----------------------------

export type AttendeeInterestRankTrendRow = {
  interest: string;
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

export type AttendeeInterestRankTrend = {
  rows: AttendeeInterestRankTrendRow[];
  attendees: number;
  recentAttendees: number;
  earlierAttendees: number;
  unknownDate: number;
  withInterests: number;
  kinds: number;
  quiet: boolean;
};

export function summarizeAttendeeInterestRankTrend(input: {
  attendees: {
    userId: string; interests?: string[];
    visibility?: string | null; mine?: boolean;
  }[];
  rsvpDates: { userId: string; createdAt: string }[];
  myInterests: string[];
  now?: Date;
}): AttendeeInterestRankTrend {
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
  const myInterests = new Set(cleanList(input.myInterests));
  type Entry = { recent: number; earlier: number };
  const byInterest = new Map<string, Entry>();
  const seen = new Set<string>();
  let attendees = 0;
  let recentAttendees = 0;
  let earlierAttendees = 0;
  let unknownDate = 0;
  let withInterests = 0;
  for (const attendee of input.attendees) {
    if (!attendee.userId || seen.has(attendee.userId)) continue;
    seen.add(attendee.userId);
    attendees += 1;
    const interests = attendee.visibility === 'private'
      && !attendee.mine ? [] : cleanList(attendee.interests);
    if (interests.length > 0) withInterests += 1;
    const time = dateByUser.get(attendee.userId);
    if (time === undefined) {
      unknownDate += 1;
      continue;
    }
    const recent = inWindow(time, now, 14);
    if (recent) recentAttendees += 1;
    else earlierAttendees += 1;
    for (const interest of interests) {
      const entry = byInterest.get(interest)
        ?? { recent: 0, earlier: 0 };
      if (recent) entry.recent += 1;
      else entry.earlier += 1;
      byInterest.set(interest, entry);
    }
  }
  const all = [...byInterest.entries()].map(([interest, entry]) => ({
    interest,
    recent: entry.recent,
    earlier: entry.earlier,
    total: entry.recent + entry.earlier,
    recentSharePercent: share(entry.recent, recentAttendees),
    earlierSharePercent: share(entry.earlier, earlierAttendees),
    mine: myInterests.has(interest),
  }));
  const recentSorted = all.filter((row) => row.recent > 0)
    .sort((a, b) => b.recent - a.recent
      || b.total - a.total || a.interest.localeCompare(b.interest));
  const earlierSorted = all.filter((row) => row.earlier > 0)
    .sort((a, b) => b.earlier - a.earlier
      || a.interest.localeCompare(b.interest));
  const ranks = tiedRanks(recentSorted, (row) => row.recent);
  const priorRanks = tiedRanks(earlierSorted, (row) => row.earlier);
  const rows = recentSorted.slice(0, 5).map((row) => {
    const rank = ranks.get(row) ?? 0;
    const priorRow = earlierSorted.find(
      (item) => item.interest === row.interest);
    const priorRank = priorRow
      ? priorRanks.get(priorRow) ?? null : null;
    return {
      ...row,
      rank,
      priorRank,
      movement: movementOf(rank, priorRank),
    };
  });
  return {
    rows,
    attendees,
    recentAttendees,
    earlierAttendees,
    unknownDate,
    withInterests,
    kinds: byInterest.size,
    quiet: attendees < 2 || byInterest.size === 0
      || recentAttendees + earlierAttendees === 0,
  };
}

// --- 4. Group member follow trend --------------------------------------

export type MemberFollowTrendRow = {
  userId: string;
  displayName: string;
  relation: 'mutual' | 'following' | 'follower' | 'none';
  newestLink: 'recent' | 'prior' | 'older' | 'unknown' | 'none';
  sharedInterests: number;
};

export type MemberFollowTrend = {
  rows: MemberFollowTrendRow[];
  members: number;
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

export function summarizeMemberFollowTrend(input: {
  members: {
    userId: string; displayName: string;
    status?: string; mine?: boolean;
    interests?: string[]; visibility?: string | null;
  }[];
  myUserId: string | null;
  myInterests?: string[];
  links: {
    followerId: string; followedId: string;
    status: string; createdAt: string;
  }[] | null;
  now?: Date;
}): MemberFollowTrend {
  const empty: MemberFollowTrend = {
    rows: [], members: 0, connected: 0,
    connectedSharePercent: 0, linksRecent: 0, linksPrior: 0,
    followingRecent: 0, followerRecent: 0, mutualRecent: 0,
    direction: 'flat', unknownDates: 0, quiet: true,
  };
  if (input.links === null || !input.myUserId) return empty;
  const now = input.now ?? new Date();
  const myId = input.myUserId;
  const myInterests = new Set(cleanList(input.myInterests));
  const others = new Map<string, (typeof input.members)[number]>();
  for (const member of input.members) {
    if (!member.userId || member.mine
      || member.userId === myId
      || (member.status && member.status !== 'active')
      || others.has(member.userId)) continue;
    others.set(member.userId, member);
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
      if (time >= now.getTime() - 28 * DAY_MS) {
        linksRecent += 1;
        entry.recentDirections.add(iFollow ? 'out' : 'in');
        if (iFollow) followingRecent += 1;
        else followerRecent += 1;
      } else if (time >= now.getTime() - 56 * DAY_MS) {
        linksPrior += 1;
      }
    }
    byUser.set(otherId, entry);
  }
  let mutualRecent = 0;
  const rows: MemberFollowTrendRow[] = [];
  for (const [userId, member] of others) {
    const entry = byUser.get(userId);
    if (entry && entry.recentDirections.size === 2) {
      mutualRecent += 1;
    }
    const newestLink: MemberFollowTrendRow['newestLink'] = !entry
      ? 'none'
      : !Number.isFinite(entry.newest) ? 'unknown'
        : entry.newest >= now.getTime() - 28 * DAY_MS ? 'recent'
          : entry.newest >= now.getTime() - 56 * DAY_MS ? 'prior'
            : 'older';
    const interests = member.visibility === 'private'
      ? [] : cleanList(member.interests);
    rows.push({
      userId,
      displayName: member.displayName || '',
      relation: entry?.iFollow && entry?.followsMe ? 'mutual'
        : entry?.iFollow ? 'following'
          : entry?.followsMe ? 'follower' : 'none',
      newestLink,
      sharedInterests: interests
        .filter((interest) => myInterests.has(interest)).length,
    });
  }
  const linkRank = {
    recent: 0, prior: 1, older: 2, unknown: 3, none: 4,
  };
  rows.sort((a, b) => linkRank[a.newestLink] - linkRank[b.newestLink]
    || b.sharedInterests - a.sharedInterests
    || a.displayName.localeCompare(b.displayName));
  const connected = rows
    .filter((row) => row.relation !== 'none').length;
  return {
    rows: rows.slice(0, 5),
    members: rows.length,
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

// --- 5. Challenge cheer ranking ----------------------------------------

export type CheerRankRow = {
  userId: string;
  displayName: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  cheers: number;
  priorCheers: number;
  cheeredCheckins: number;
  cheeredMembers: number;
  sharePercent: number;
  mine: boolean;
};

export type CheerRank = {
  rows: CheerRankRow[];
  cheers: number;
  priorCheers: number;
  authors: number;
  cheeredCheckins: number;
  mostCheeredName: string;
  mostCheeredCount: number;
  myCheers: number;
  cheersForMe: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeCheerRank(input: {
  cheers: {
    id: string; checkinId: string; userId: string;
    displayName?: string; createdAt: string; mine?: boolean;
  }[];
  checkins: {
    id: string; userId: string; displayName?: string;
    mine?: boolean; reviewStatus?: string;
  }[];
  now?: Date;
}): CheerRank {
  const now = input.now ?? new Date();
  const checkinById = new Map<string, (typeof input.checkins)[number]>();
  for (const checkin of input.checkins) {
    if (!checkin.id || checkin.reviewStatus === 'rejected'
      || checkinById.has(checkin.id)) continue;
    checkinById.set(checkin.id, checkin);
  }
  type Entry = {
    displayName: string; cheers: number; priorCheers: number;
    cheeredCheckins: Set<string>; cheeredMembers: Set<string>;
    mine: boolean;
  };
  const byAuthor = new Map<string, Entry>();
  const received = new Map<string, { name: string; count: number }>();
  const seen = new Set<string>();
  const cheeredCheckins = new Set<string>();
  let cheers = 0;
  let priorCheers = 0;
  let myCheers = 0;
  let cheersForMe = 0;
  for (const cheer of input.cheers) {
    if (!cheer.id || seen.has(cheer.id) || !cheer.userId) continue;
    const checkin = checkinById.get(cheer.checkinId);
    // Cheers on rejected or unreadable check-ins never count.
    if (!checkin) continue;
    const time = timeOf(cheer.createdAt);
    if (!inWindow(time, now, 56)) continue;
    seen.add(cheer.id);
    const recent = inWindow(time, now, 28);
    const entry = byAuthor.get(cheer.userId) ?? {
      displayName: cheer.displayName || '',
      cheers: 0, priorCheers: 0,
      cheeredCheckins: new Set<string>(),
      cheeredMembers: new Set<string>(),
      mine: false,
    };
    if (cheer.mine) entry.mine = true;
    if (!entry.displayName && cheer.displayName) {
      entry.displayName = cheer.displayName;
    }
    if (recent) {
      cheers += 1;
      entry.cheers += 1;
      entry.cheeredCheckins.add(cheer.checkinId);
      if (checkin.userId) entry.cheeredMembers.add(checkin.userId);
      cheeredCheckins.add(cheer.checkinId);
      if (cheer.mine) myCheers += 1;
      else if (checkin.mine) cheersForMe += 1;
      if (checkin.userId && checkin.userId !== cheer.userId) {
        const got = received.get(checkin.userId)
          ?? { name: checkin.displayName || '', count: 0 };
        got.count += 1;
        if (!got.name && checkin.displayName) {
          got.name = checkin.displayName;
        }
        received.set(checkin.userId, got);
      }
    } else {
      priorCheers += 1;
      entry.priorCheers += 1;
    }
    byAuthor.set(cheer.userId, entry);
  }
  const all = [...byAuthor.entries()].map(([userId, entry]) => ({
    userId,
    displayName: entry.displayName,
    cheers: entry.cheers,
    priorCheers: entry.priorCheers,
    cheeredCheckins: entry.cheeredCheckins.size,
    cheeredMembers: entry.cheeredMembers.size,
    sharePercent: share(entry.cheers, cheers),
    mine: entry.mine,
  }));
  const recentSorted = all.filter((row) => row.cheers > 0)
    .sort((a, b) => b.cheers - a.cheers
      || b.cheeredMembers - a.cheeredMembers
      || a.displayName.localeCompare(b.displayName));
  const priorSorted = all.filter((row) => row.priorCheers > 0)
    .sort((a, b) => b.priorCheers - a.priorCheers
      || a.displayName.localeCompare(b.displayName));
  const ranks = tiedRanks(recentSorted, (row) => row.cheers);
  const priorRanks = tiedRanks(priorSorted, (row) => row.priorCheers);
  const rows = recentSorted.slice(0, 5).map((row) => {
    const rank = ranks.get(row) ?? 0;
    const priorRow = priorSorted.find(
      (item) => item.userId === row.userId);
    const priorRank = priorRow
      ? priorRanks.get(priorRow) ?? null : null;
    return {
      ...row,
      rank,
      priorRank,
      movement: movementOf(rank, priorRank),
    };
  });
  const mostCheered = [...received.values()]
    .sort((a, b) => b.count - a.count
      || a.name.localeCompare(b.name))[0];
  return {
    rows,
    cheers,
    priorCheers,
    authors: recentSorted.length,
    cheeredCheckins: cheeredCheckins.size,
    mostCheeredName: mostCheered?.name ?? '',
    mostCheeredCount: mostCheered?.count ?? 0,
    myCheers,
    cheersForMe,
    direction: directionOf(cheers, priorCheers),
    quiet: cheers === 0 && priorCheers === 0,
  };
}

// --- 6. My post weekly trend -------------------------------------------

export type MyPostWeekLabel =
  'thisWeek' | 'weeksAgo1' | 'weeksAgo2' | 'weeksAgo3';

export type MyPostWeeklyTrendWeek = {
  label: MyPostWeekLabel;
  posts: number;
  reactions: number;
  photoPosts: number;
  activeDays: number;
};

export type MyPostWeeklyTrend = {
  weeks: MyPostWeeklyTrendWeek[];
  posts28d: number;
  priorPosts28d: number;
  reactions28d: number;
  priorReactions28d: number;
  likes28d: number;
  comments28d: number;
  photoPosts28d: number;
  activeDays28d: number;
  topics28d: number;
  topTopic: string;
  bestWeek: MyPostWeekLabel | '';
  direction: TrendDirection;
  quiet: boolean;
};

const WEEK_LABELS: MyPostWeekLabel[] = [
  'thisWeek', 'weeksAgo1', 'weeksAgo2', 'weeksAgo3',
];

export function summarizeMyPostWeeklyTrend(input: {
  posts: {
    id: string; createdAt: string; likeCount?: number;
    commentCount?: number; topics?: string[];
    imageCount?: number; scheduledAt?: string | null;
  }[];
  now?: Date;
}): MyPostWeeklyTrend {
  const now = input.now ?? new Date();
  const buckets = WEEK_LABELS.map(() => ({
    posts: 0, reactions: 0, photoPosts: 0,
    days: new Set<string>(),
  }));
  const seen = new Set<string>();
  const days28d = new Set<string>();
  const topicCounts = new Map<string, number>();
  let posts28d = 0;
  let priorPosts28d = 0;
  let reactions28d = 0;
  let priorReactions28d = 0;
  let likes28d = 0;
  let comments28d = 0;
  let photoPosts28d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.scheduledAt) continue;
    const time = timeOf(post.createdAt);
    if (!inWindow(time, now, 56)) continue;
    seen.add(post.id);
    const likes = Math.max(0, Math.floor(post.likeCount || 0));
    const comments = Math.max(0, Math.floor(post.commentCount || 0));
    const reactions = likes + comments;
    const ageDays = (now.getTime() - time) / DAY_MS;
    if (ageDays >= 28) {
      priorPosts28d += 1;
      priorReactions28d += reactions;
      continue;
    }
    const bucket = buckets[Math.min(3, Math.floor(ageDays / 7))];
    bucket.posts += 1;
    bucket.reactions += reactions;
    if ((post.imageCount ?? 0) > 0) {
      bucket.photoPosts += 1;
      photoPosts28d += 1;
    }
    const day = new Date(time).toDateString();
    bucket.days.add(day);
    days28d.add(day);
    posts28d += 1;
    reactions28d += reactions;
    likes28d += likes;
    comments28d += comments;
    for (const topic of cleanList(post.topics)) {
      topicCounts.set(topic, (topicCounts.get(topic) ?? 0) + 1);
    }
  }
  const weeks = buckets.map((bucket, index) => ({
    label: WEEK_LABELS[index],
    posts: bucket.posts,
    reactions: bucket.reactions,
    photoPosts: bucket.photoPosts,
    activeDays: bucket.days.size,
  }));
  const best = [...weeks].sort((a, b) => b.posts - a.posts
    || b.reactions - a.reactions)[0];
  const topTopic = [...topicCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0]
    ?? '';
  return {
    weeks,
    posts28d,
    priorPosts28d,
    reactions28d,
    priorReactions28d,
    likes28d,
    comments28d,
    photoPosts28d,
    activeDays28d: days28d.size,
    topics28d: topicCounts.size,
    topTopic,
    bestWeek: best && best.posts > 0 ? best.label : '',
    direction: directionOf(posts28d, priorPosts28d),
    quiet: posts28d === 0 && priorPosts28d === 0,
  };
}

// --- Admin aggregates (counts only) ------------------------------------

export type Batch83AdminMetrics = {
  topicCommentRankComments14d: number | null;
  topicCommentRankPosts14d: number | null;
  topicCommentRankKinds14d: number | null;
  categoryRegionTrendNext28d: number | null;
  categoryRegionTrendFollowing28d: number | null;
  categoryRegionTrendPairs56d: number | null;
  attendeeInterestRankTrendRecent14d: number | null;
  attendeeInterestRankTrendEarlier: number | null;
  attendeeInterestRankTrendKinds: number | null;
  memberFollowTrendLinks28d: number | null;
  memberFollowTrendPrior28d: number | null;
  memberFollowTrendGroups: number | null;
  cheerRankCheers28d: number | null;
  cheerRankPrior28d: number | null;
  cheerRankAuthors28d: number | null;
  myPostWeeklyTrendPosts28d: number | null;
  myPostWeeklyTrendPrior28d: number | null;
  myPostWeeklyTrendAuthors28d: number | null;
};

export const BATCH83_ADMIN_UNAVAILABLE: Batch83AdminMetrics = {
  topicCommentRankComments14d: null,
  topicCommentRankPosts14d: null,
  topicCommentRankKinds14d: null,
  categoryRegionTrendNext28d: null,
  categoryRegionTrendFollowing28d: null,
  categoryRegionTrendPairs56d: null,
  attendeeInterestRankTrendRecent14d: null,
  attendeeInterestRankTrendEarlier: null,
  attendeeInterestRankTrendKinds: null,
  memberFollowTrendLinks28d: null,
  memberFollowTrendPrior28d: null,
  memberFollowTrendGroups: null,
  cheerRankCheers28d: null,
  cheerRankPrior28d: null,
  cheerRankAuthors28d: null,
  myPostWeeklyTrendPosts28d: null,
  myPostWeeklyTrendPrior28d: null,
  myPostWeeklyTrendAuthors28d: null,
};

export function summarizeBatch83AdminMetrics(input: {
  posts: {
    id: string; userId: string; createdAt: string;
  }[] | null;
  postTopics: { postId: string; topic: string }[] | null;
  comments: {
    id: string; postId: string; createdAt: string;
  }[] | null;
  events: {
    id: string; topic: string; startsAt: string;
    location: string | null; seed: boolean;
  }[] | null;
  eventTopicKnown: boolean;
  rsvps: {
    eventId: string; userId: string; status: string;
    createdAt: string; interests: string[];
    visibility: string | null;
  }[] | null;
  rsvpInterestsKnown: boolean;
  members: {
    communityId: string; userId: string; status: string;
  }[] | null;
  follows: {
    followerId: string; followedId: string;
    status: string; createdAt: string;
  }[] | null;
  cheers: {
    id: string; checkinId: string; userId: string;
    createdAt: string;
  }[] | null;
  checkins: {
    id: string; userId: string; reviewStatus: string;
  }[] | null;
  now?: Date;
}): Batch83AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch83AdminMetrics = {
    ...BATCH83_ADMIN_UNAVAILABLE,
  };

  // 1. Comments on posts of the last 14 days, by topic supply.
  //    The panel ranks by post date, so admin counts the same
  //    cohort instead of comment dates.
  if (input.posts !== null && input.comments !== null) {
    const recentPosts = new Map<string, string>();
    for (const post of input.posts) {
      if (post.id && inWindow(timeOf(post.createdAt), now, 14)) {
        recentPosts.set(post.id, post.userId);
      }
    }
    const commentedPosts = new Set<string>();
    let commentTotal = 0;
    for (const comment of input.comments) {
      if (!comment.id || !recentPosts.has(comment.postId)) continue;
      commentTotal += 1;
      commentedPosts.add(comment.postId);
    }
    metrics.topicCommentRankComments14d = commentTotal;
    metrics.topicCommentRankPosts14d = commentedPosts.size;
    if (input.postTopics !== null) {
      metrics.topicCommentRankKinds14d = new Set(
        input.postTopics
          .filter((row) => commentedPosts.has(row.postId))
          .map((row) => norm(row.topic)).filter(Boolean)).size;
    }
  }

  // 2. Category x region scheduled supply.
  if (input.events !== null && input.eventTopicKnown) {
    const summary = summarizeCategoryRegionTrend({
      meetups: input.events.map((event) => ({
        id: event.id, topic: event.topic, title: '',
        startsAt: event.startsAt, location: event.location,
        goingCount: 0, sample: false, seed: event.seed,
      })),
      now,
    });
    metrics.categoryRegionTrendNext28d = summary.meetupsNext;
    metrics.categoryRegionTrendFollowing28d =
      summary.meetupsFollowing;
    metrics.categoryRegionTrendPairs56d = summary.pairs;
  }

  // 3. Going RSVPs of the last 14 days against earlier ones,
  //    with declared-interest kinds of the recent cohort.
  if (input.rsvps !== null) {
    const going = input.rsvps.filter(
      (rsvp) => rsvp.userId && rsvp.status === 'going'
        && Number.isFinite(timeOf(rsvp.createdAt))
        && timeOf(rsvp.createdAt) <= now.getTime());
    const recent = going.filter(
      (rsvp) => inWindow(timeOf(rsvp.createdAt), now, 14));
    metrics.attendeeInterestRankTrendRecent14d =
      new Set(recent.map((rsvp) => rsvp.userId)).size;
    metrics.attendeeInterestRankTrendEarlier = new Set(
      going.filter((rsvp) => !inWindow(
        timeOf(rsvp.createdAt), now, 14))
        .map((rsvp) => rsvp.userId)).size;
    if (input.rsvpInterestsKnown) {
      const kinds = new Set<string>();
      for (const rsvp of recent) {
        if (rsvp.visibility === 'private') continue;
        for (const interest of cleanList(rsvp.interests)) {
          kinds.add(interest);
        }
      }
      metrics.attendeeInterestRankTrendKinds = kinds.size;
    }
  }

  // 4. Follow links whose two members share an active group,
  //    by link age. Group count is groups with such a link
  //    in the last 56 days.
  if (input.members !== null && input.follows !== null) {
    const groupsByUser = new Map<string, Set<string>>();
    for (const member of input.members) {
      if (!member.userId || !member.communityId
        || member.status !== 'active') continue;
      const groups = groupsByUser.get(member.userId)
        ?? new Set<string>();
      groups.add(member.communityId);
      groupsByUser.set(member.userId, groups);
    }
    let linksRecent = 0;
    let linksPrior = 0;
    const activeGroups = new Set<string>();
    const seenLinks = new Set<string>();
    for (const link of input.follows) {
      if (link.status !== 'active'
        || link.followerId === link.followedId) continue;
      const key = `${link.followerId}->${link.followedId}`;
      if (seenLinks.has(key)) continue;
      const mine = groupsByUser.get(link.followerId);
      const theirs = groupsByUser.get(link.followedId);
      if (!mine || !theirs) continue;
      const shared = [...mine].filter((group) => theirs.has(group));
      if (shared.length === 0) continue;
      const time = timeOf(link.createdAt);
      if (!inWindow(time, now, 56)) continue;
      seenLinks.add(key);
      for (const group of shared) activeGroups.add(group);
      if (inWindow(time, now, 28)) linksRecent += 1;
      else linksPrior += 1;
    }
    metrics.memberFollowTrendLinks28d = linksRecent;
    metrics.memberFollowTrendPrior28d = linksPrior;
    metrics.memberFollowTrendGroups = activeGroups.size;
  }

  // 5. Cheers on readable, non-rejected check-ins.
  if (input.cheers !== null && input.checkins !== null) {
    const summary = summarizeCheerRank({
      cheers: input.cheers,
      checkins: input.checkins,
      now,
    });
    metrics.cheerRankCheers28d = summary.cheers;
    metrics.cheerRankPrior28d = summary.priorCheers;
    metrics.cheerRankAuthors28d = summary.authors;
  }

  // 6. Posts of the last 28 days against the prior 28 days.
  if (input.posts !== null) {
    const recent = input.posts.filter(
      (post) => post.id
        && inWindow(timeOf(post.createdAt), now, 28));
    metrics.myPostWeeklyTrendPosts28d = recent.length;
    metrics.myPostWeeklyTrendPrior28d = input.posts.filter(
      (post) => post.id
        && inWindow(timeOf(post.createdAt), now, 56)
        && !inWindow(timeOf(post.createdAt), now, 28)).length;
    metrics.myPostWeeklyTrendAuthors28d = new Set(
      recent.map((post) => post.userId).filter(Boolean)).size;
  }

  return metrics;
}
