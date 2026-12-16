import { extractHashtags } from '../feed/composeTools';

/**
 * Batch unit 84, six units in one PR, no migration:
 * 1. Home my-interest month: this calendar month against
 *    last month per declared interest (posts, reactions,
 *    meetups, challenges, groups). Sample, seed and
 *    scheduled rows never count.
 * 2. Explore challenge category x region ranking: joins of
 *    the last 28 days ranked by challenge category and the
 *    participant's declared city, with the prior 28 days
 *    rank. Challenges have no region of their own; private
 *    or undeclared cities stay unknown, never guessed.
 * 3. Meetup review interest summary: declared interests of
 *    review authors with review counts and average rating.
 *    Private profiles stay unknown for others.
 * 4. Group board hashtag trend: hashtags of the last 28
 *    days against the prior 28 days. Announcements and
 *    internal markers are excluded.
 * 5. Challenge participant interest rank trend: interests
 *    ranked by check-ins of the last 14 days with the
 *    prior 14 days rank. Rejected check-ins never count.
 * 6. My meetup weekly trend: meetups I RSVPed going to or
 *    hosted in the last four weeks against the prior 28
 *    days, plus the next 7 days. RSVP is not attendance
 *    proof and the panel says so.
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

function inWindow(time: number, now: Date, days: number): boolean {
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

function monthRange(now: Date): {
  thisStart: number; nextStart: number; priorStart: number;
} {
  const thisStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const nextStart = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
  const priorStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
  return { thisStart, nextStart, priorStart };
}

// --- 1. Home my-interest month ------------------------------------------

export type MyInterestMonthRow = {
  interest: string;
  posts: number;
  priorPosts: number;
  direction: TrendDirection;
  reactions: number;
  authors: number;
  meetups: number;
  going: number;
  challenges: number;
  groups: number;
  nextMeetupId: string;
  nextMeetupTitle: string;
};

export type MyInterestMonth = {
  rows: MyInterestMonthRow[];
  interests: number;
  activeInterests: number;
  posts: number;
  priorPosts: number;
  meetups: number;
  challenges: number;
  groups: number;
  quiet: boolean;
};

export function summarizeMyInterestMonth(input: {
  interests: string[];
  posts: {
    id: string; authorId: string; createdAt: string;
    topics?: string[]; likeCount?: number; commentCount?: number;
    sample?: boolean; scheduledAt?: string | null;
  }[];
  meetups: {
    id: string; topic: string; title: string; startsAt: string;
    goingCount?: number; sample?: boolean; seed?: boolean;
  }[];
  challenges: {
    id: string; topic: string; startsOn: string; endsOn: string;
    seed?: boolean;
  }[];
  groups: {
    id: string; topic: string; sample?: boolean; seed?: boolean;
    status?: string;
  }[];
  now?: Date;
}): MyInterestMonth {
  const now = input.now ?? new Date();
  const { thisStart, nextStart, priorStart } = monthRange(now);
  const interests = cleanList(input.interests);
  type Entry = Omit<MyInterestMonthRow, 'direction' | 'authors'> & {
    authorSet: Set<string>; nextAt: string;
  };
  const byInterest = new Map<string, Entry>();
  for (const interest of interests) {
    byInterest.set(interest, {
      interest, posts: 0, priorPosts: 0, reactions: 0,
      authorSet: new Set<string>(), meetups: 0, going: 0,
      challenges: 0, groups: 0, nextMeetupId: '',
      nextMeetupTitle: '', nextAt: '',
    });
  }
  const seenPosts = new Set<string>();
  for (const post of input.posts) {
    if (!post.id || seenPosts.has(post.id) || post.sample
      || post.scheduledAt) continue;
    const time = timeOf(post.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()
      || time < priorStart) continue;
    seenPosts.add(post.id);
    const current = time >= thisStart;
    const reactions = Math.max(0, post.likeCount || 0)
      + Math.max(0, post.commentCount || 0);
    for (const topic of cleanList(post.topics)) {
      const entry = byInterest.get(topic);
      if (!entry) continue;
      if (current) {
        entry.posts += 1;
        entry.reactions += reactions;
        if (post.authorId) entry.authorSet.add(post.authorId);
      } else {
        entry.priorPosts += 1;
      }
    }
  }
  const seenMeetups = new Set<string>();
  for (const meetup of input.meetups) {
    if (!meetup.id || seenMeetups.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    const entry = byInterest.get(norm(meetup.topic));
    if (!entry) continue;
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < thisStart
      || time >= nextStart) continue;
    seenMeetups.add(meetup.id);
    entry.meetups += 1;
    entry.going += Math.max(0, meetup.goingCount || 0);
    if (time >= now.getTime()
      && (!entry.nextAt || meetup.startsAt < entry.nextAt)) {
      entry.nextAt = meetup.startsAt;
      entry.nextMeetupId = meetup.id;
      entry.nextMeetupTitle = meetup.title;
    }
  }
  const seenChallenges = new Set<string>();
  for (const challenge of input.challenges) {
    if (!challenge.id || seenChallenges.has(challenge.id)
      || challenge.seed) continue;
    const entry = byInterest.get(norm(challenge.topic));
    if (!entry) continue;
    const starts = timeOf(challenge.startsOn);
    const ends = timeOf(challenge.endsOn);
    if (!Number.isFinite(starts) || !Number.isFinite(ends)) continue;
    // Overlaps this calendar month.
    if (ends < thisStart - DAY_MS || starts >= nextStart) continue;
    seenChallenges.add(challenge.id);
    entry.challenges += 1;
  }
  const seenGroups = new Set<string>();
  for (const group of input.groups) {
    if (!group.id || seenGroups.has(group.id) || group.sample
      || group.seed || group.status === 'archived') continue;
    const entry = byInterest.get(norm(group.topic));
    if (!entry) continue;
    seenGroups.add(group.id);
    entry.groups += 1;
  }
  const allRows = [...byInterest.values()]
    .map(({ authorSet, nextAt: _nextAt, ...row }): MyInterestMonthRow => ({
      ...row,
      authors: authorSet.size,
      direction: directionOf(row.posts, row.priorPosts),
    }))
    .sort((a, b) => (b.posts + b.meetups + b.challenges)
      - (a.posts + a.meetups + a.challenges)
      || b.reactions - a.reactions
      || a.interest.localeCompare(b.interest));
  const totals = {
    posts: allRows.reduce((sum, row) => sum + row.posts, 0),
    priorPosts: allRows.reduce((sum, row) => sum + row.priorPosts, 0),
    meetups: allRows.reduce((sum, row) => sum + row.meetups, 0),
    challenges: allRows.reduce((sum, row) => sum + row.challenges, 0),
    groups: allRows.reduce((sum, row) => sum + row.groups, 0),
  };
  return {
    rows: allRows.slice(0, 5),
    interests: interests.length,
    activeInterests: allRows.filter((row) => row.posts > 0
      || row.meetups > 0 || row.challenges > 0).length,
    ...totals,
    quiet: interests.length === 0
      || (totals.posts === 0 && totals.priorPosts === 0
        && totals.meetups === 0 && totals.challenges === 0),
  };
}

// --- 2. Explore challenge category x region ranking ---------------------

export type ChallengeCategoryRegionRow = {
  category: string;
  region: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  joins: number;
  priorJoins: number;
  members: number;
  challenges: number;
  sharePercent: number;
  mine: boolean;
  representativeChallengeId: string;
  representativeTitle: string;
};

export type ChallengeCategoryRegionRank = {
  rows: ChallengeCategoryRegionRow[];
  joins: number;
  priorJoins: number;
  pairs: number;
  categories: number;
  regions: number;
  unknown: number;
  unknownDates: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeChallengeCategoryRegionRank(input: {
  challenges: {
    id: string; title: string; topic: string; seed?: boolean;
  }[];
  participants: {
    challengeId: string; userId: string; joinedAt: string;
  }[];
  cities: Record<string, string>;
  myCity?: string;
  now?: Date;
}): ChallengeCategoryRegionRank {
  const now = input.now ?? new Date();
  const challengeById = new Map<string, { title: string; topic: string }>();
  for (const challenge of input.challenges) {
    if (challenge.id && !challenge.seed) {
      challengeById.set(challenge.id, {
        title: challenge.title, topic: norm(challenge.topic),
      });
    }
  }
  type Entry = {
    category: string; region: string;
    joins: number; priorJoins: number;
    members: Set<string>; challenges: Set<string>;
    byChallenge: Map<string, number>;
  };
  const byPair = new Map<string, Entry>();
  const seen = new Set<string>();
  let joins = 0;
  let priorJoins = 0;
  let unknown = 0;
  let unknownDates = 0;
  for (const participant of input.participants) {
    const challenge = challengeById.get(participant.challengeId);
    if (!challenge || !participant.userId) continue;
    const key = `${participant.challengeId}:${participant.userId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const time = timeOf(participant.joinedAt);
    if (!Number.isFinite(time) || time > now.getTime()) {
      unknownDates += 1;
      continue;
    }
    if (!inWindow(time, now, 56)) continue;
    const recent = inWindow(time, now, 28);
    const city = (input.cities[participant.userId] ?? '').trim();
    if (!challenge.topic || !city) {
      if (recent) unknown += 1;
      continue;
    }
    if (recent) joins += 1;
    else priorJoins += 1;
    const pairKey = `${challenge.topic} ${norm(city)}`;
    const entry = byPair.get(pairKey) ?? {
      category: challenge.topic, region: city,
      joins: 0, priorJoins: 0,
      members: new Set<string>(), challenges: new Set<string>(),
      byChallenge: new Map<string, number>(),
    };
    if (recent) {
      entry.joins += 1;
      entry.members.add(participant.userId);
      entry.challenges.add(participant.challengeId);
      entry.byChallenge.set(participant.challengeId,
        (entry.byChallenge.get(participant.challengeId) ?? 0) + 1);
    } else {
      entry.priorJoins += 1;
    }
    byPair.set(pairKey, entry);
  }
  const myCity = norm(input.myCity ?? '');
  const all = [...byPair.values()].map((entry) => {
    const top = [...entry.byChallenge.entries()]
      .sort((a, b) => b[1] - a[1])[0];
    return {
      category: entry.category,
      region: entry.region,
      joins: entry.joins,
      priorJoins: entry.priorJoins,
      members: entry.members.size,
      challenges: entry.challenges.size,
      sharePercent: share(entry.joins, joins),
      mine: myCity !== '' && norm(entry.region) === myCity,
      representativeChallengeId: top?.[0] ?? '',
      representativeTitle: top
        ? challengeById.get(top[0])?.title ?? '' : '',
    };
  });
  const recentSorted = all.filter((row) => row.joins > 0)
    .sort((a, b) => b.joins - a.joins || b.members - a.members
      || a.category.localeCompare(b.category)
      || a.region.localeCompare(b.region));
  const priorSorted = all.filter((row) => row.priorJoins > 0)
    .sort((a, b) => b.priorJoins - a.priorJoins
      || a.category.localeCompare(b.category)
      || a.region.localeCompare(b.region));
  const ranks = tiedRanks(recentSorted, (row) => row.joins);
  const priorRanks = tiedRanks(priorSorted, (row) => row.priorJoins);
  const rows = recentSorted.slice(0, 5).map((row) => {
    const rank = ranks.get(row) ?? 0;
    const priorRow = priorSorted.find(
      (item) => item.category === row.category
        && norm(item.region) === norm(row.region));
    const priorRank = priorRow
      ? priorRanks.get(priorRow) ?? null : null;
    return {
      ...row, rank, priorRank,
      movement: movementOf(rank, priorRank),
    };
  });
  return {
    rows,
    joins,
    priorJoins,
    pairs: byPair.size,
    categories: new Set(all.map((row) => row.category)).size,
    regions: new Set(all.map((row) => norm(row.region))).size,
    unknown,
    unknownDates,
    direction: directionOf(joins, priorJoins),
    quiet: joins === 0 && priorJoins === 0,
  };
}

// --- 3. Meetup review interest summary ----------------------------------

export type ReviewInterestRow = {
  interest: string;
  reviews: number;
  authors: number;
  averageRating: number;
  positive: number;
  sharePercent: number;
  mine: boolean;
};

export type ReviewInterestSummary = {
  rows: ReviewInterestRow[];
  reviews: number;
  authors: number;
  kinds: number;
  knownReviews: number;
  unknownReviews: number;
  averageRating: number;
  quiet: boolean;
};

export function summarizeReviewInterestSummary(input: {
  reviews: {
    id: string; userId: string; rating: number; mine?: boolean;
  }[];
  interests: Record<string, string[]>;
  myInterests?: string[];
}): ReviewInterestSummary {
  const myInterests = new Set(cleanList(input.myInterests));
  type Entry = {
    reviews: number; authors: Set<string>;
    ratingSum: number; positive: number;
  };
  const byInterest = new Map<string, Entry>();
  const seen = new Set<string>();
  const authors = new Set<string>();
  let reviews = 0;
  let knownReviews = 0;
  let ratingSum = 0;
  for (const review of input.reviews) {
    if (!review.id || seen.has(review.id) || !review.userId) continue;
    seen.add(review.id);
    reviews += 1;
    authors.add(review.userId);
    const rating = Math.min(5, Math.max(0, review.rating || 0));
    ratingSum += rating;
    const interests = cleanList(input.interests[review.userId]);
    if (interests.length === 0) continue;
    knownReviews += 1;
    for (const interest of interests) {
      const entry = byInterest.get(interest) ?? {
        reviews: 0, authors: new Set<string>(),
        ratingSum: 0, positive: 0,
      };
      entry.reviews += 1;
      entry.authors.add(review.userId);
      entry.ratingSum += rating;
      if (rating >= 4) entry.positive += 1;
      byInterest.set(interest, entry);
    }
  }
  const attributed = [...byInterest.values()]
    .reduce((sum, entry) => sum + entry.reviews, 0);
  const rows = [...byInterest.entries()]
    .map(([interest, entry]): ReviewInterestRow => ({
      interest,
      reviews: entry.reviews,
      authors: entry.authors.size,
      averageRating: entry.reviews === 0 ? 0
        : Math.round((entry.ratingSum / entry.reviews) * 10) / 10,
      positive: entry.positive,
      sharePercent: share(entry.reviews, attributed),
      mine: myInterests.has(interest),
    }))
    .sort((a, b) => b.reviews - a.reviews || b.authors - a.authors
      || a.interest.localeCompare(b.interest))
    .slice(0, 5);
  return {
    rows,
    reviews,
    authors: authors.size,
    kinds: byInterest.size,
    knownReviews,
    unknownReviews: reviews - knownReviews,
    averageRating: reviews === 0 ? 0
      : Math.round((ratingSum / reviews) * 10) / 10,
    quiet: reviews === 0 || knownReviews === 0,
  };
}

// --- 4. Group board hashtag trend ---------------------------------------

export type BoardHashtagTrendRow = {
  tag: string;
  recent: number;
  prior: number;
  direction: TrendDirection;
  authors: number;
  photoPosts: number;
  sharePercent: number;
  latestPostId: string;
};

export type BoardHashtagTrend = {
  rows: BoardHashtagTrendRow[];
  taggedRecent: number;
  taggedPrior: number;
  kinds: number;
  authors: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeBoardHashtagTrend(input: {
  posts: {
    id: string; userId: string; body: string; createdAt: string;
    kind: string; photoUrl?: string | null;
  }[];
  now?: Date;
}): BoardHashtagTrend {
  const now = input.now ?? new Date();
  type Entry = {
    tag: string; recent: number; prior: number;
    authors: Set<string>; photoPosts: number;
    latestPostId: string; latestAt: string;
  };
  const byTag = new Map<string, Entry>();
  const seen = new Set<string>();
  const authors = new Set<string>();
  let taggedRecent = 0;
  let taggedPrior = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id)
      || post.kind === 'announcement') continue;
    const time = timeOf(post.createdAt);
    if (!inWindow(time, now, 56)) continue;
    seen.add(post.id);
    const tags = [...new Map(
      extractHashtags(post.body ?? '')
        .map((tag): [string, string] => [norm(tag), tag.trim()])
        .filter(([key]) => key !== '' && !key.startsWith('moa')),
    ).entries()];
    if (tags.length === 0) continue;
    const recent = inWindow(time, now, 28);
    if (recent) {
      taggedRecent += 1;
      if (post.userId) authors.add(post.userId);
    } else {
      taggedPrior += 1;
    }
    for (const [key, label] of tags) {
      const entry = byTag.get(key) ?? {
        tag: label, recent: 0, prior: 0,
        authors: new Set<string>(), photoPosts: 0,
        latestPostId: '', latestAt: '',
      };
      if (recent) {
        entry.recent += 1;
        if (post.userId) entry.authors.add(post.userId);
        if (post.photoUrl) entry.photoPosts += 1;
        if (post.createdAt > entry.latestAt) {
          entry.latestAt = post.createdAt;
          entry.latestPostId = post.id;
        }
      } else {
        entry.prior += 1;
      }
      byTag.set(key, entry);
    }
  }
  const attributed = [...byTag.values()]
    .reduce((sum, entry) => sum + entry.recent, 0);
  const rows = [...byTag.values()]
    .filter((entry) => entry.recent > 0)
    .map((entry): BoardHashtagTrendRow => ({
      tag: entry.tag,
      recent: entry.recent,
      prior: entry.prior,
      direction: directionOf(entry.recent, entry.prior),
      authors: entry.authors.size,
      photoPosts: entry.photoPosts,
      sharePercent: share(entry.recent, attributed),
      latestPostId: entry.latestPostId,
    }))
    .sort((a, b) => b.recent - a.recent || b.authors - a.authors
      || a.tag.localeCompare(b.tag))
    .slice(0, 5);
  return {
    rows,
    taggedRecent,
    taggedPrior,
    kinds: [...byTag.values()].filter((e) => e.recent > 0).length,
    authors: authors.size,
    direction: directionOf(taggedRecent, taggedPrior),
    quiet: taggedRecent === 0 && taggedPrior === 0,
  };
}

// --- 5. Challenge participant interest rank trend -----------------------

export type ParticipantInterestRankTrendRow = {
  interest: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  participants: number;
  checkins: number;
  priorCheckins: number;
  active: number;
  averageProgress: number;
  completed: number;
  sharePercent: number;
  mine: boolean;
};

export type ParticipantInterestRankTrend = {
  rows: ParticipantInterestRankTrendRow[];
  checkins: number;
  priorCheckins: number;
  knownCheckins: number;
  kinds: number;
  unknown: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeParticipantInterestRankTrend(input: {
  participants: {
    userId: string; progress: number; completed: boolean;
    mine: boolean;
  }[];
  interests: Record<string, string[]>;
  checkins: {
    id?: string; userId: string; createdAt: string;
    reviewStatus?: string | null;
  }[];
  now?: Date;
}): ParticipantInterestRankTrend {
  const now = input.now ?? new Date();
  const participantById = new Map(
    input.participants.filter((p) => p.userId)
      .map((p) => [p.userId, p]));
  const interestsOf = (userId: string) =>
    cleanList(input.interests[userId]);
  type Entry = {
    participants: Set<string>; checkins: number;
    priorCheckins: number; active: Set<string>;
    progressSum: number; completed: number; mine: boolean;
  };
  const byInterest = new Map<string, Entry>();
  for (const participant of participantById.values()) {
    for (const interest of interestsOf(participant.userId)) {
      const entry = byInterest.get(interest) ?? {
        participants: new Set<string>(), checkins: 0,
        priorCheckins: 0, active: new Set<string>(),
        progressSum: 0, completed: 0, mine: false,
      };
      entry.participants.add(participant.userId);
      entry.progressSum += Math.min(
        100, Math.max(0, participant.progress || 0));
      if (participant.completed) entry.completed += 1;
      if (participant.mine) entry.mine = true;
      byInterest.set(interest, entry);
    }
  }
  const seenCheckins = new Set<string>();
  let checkins = 0;
  let priorCheckins = 0;
  let knownCheckins = 0;
  let unknown = 0;
  for (const checkin of input.checkins) {
    if (!participantById.has(checkin.userId)
      || checkin.reviewStatus === 'rejected') continue;
    if (checkin.id) {
      if (seenCheckins.has(checkin.id)) continue;
      seenCheckins.add(checkin.id);
    }
    const time = timeOf(checkin.createdAt);
    if (!inWindow(time, now, 28)) continue;
    const recent = inWindow(time, now, 14);
    if (recent) checkins += 1;
    else priorCheckins += 1;
    const interests = interestsOf(checkin.userId);
    if (interests.length === 0) {
      if (recent) unknown += 1;
      continue;
    }
    if (recent) knownCheckins += 1;
    for (const interest of interests) {
      const entry = byInterest.get(interest);
      if (!entry) continue;
      if (recent) {
        entry.checkins += 1;
        entry.active.add(checkin.userId);
      } else {
        entry.priorCheckins += 1;
      }
    }
  }
  const attributed = [...byInterest.values()]
    .reduce((sum, entry) => sum + entry.checkins, 0);
  const all = [...byInterest.entries()].map(([interest, entry]) => ({
    interest,
    participants: entry.participants.size,
    checkins: entry.checkins,
    priorCheckins: entry.priorCheckins,
    active: entry.active.size,
    averageProgress: entry.participants.size === 0 ? 0
      : Math.round(entry.progressSum / entry.participants.size),
    completed: entry.completed,
    sharePercent: share(entry.checkins, attributed),
    mine: entry.mine,
  }));
  const recentSorted = all.filter((row) => row.checkins > 0)
    .sort((a, b) => b.checkins - a.checkins
      || b.active - a.active || a.interest.localeCompare(b.interest));
  const priorSorted = all.filter((row) => row.priorCheckins > 0)
    .sort((a, b) => b.priorCheckins - a.priorCheckins
      || a.interest.localeCompare(b.interest));
  const ranks = tiedRanks(recentSorted, (row) => row.checkins);
  const priorRanks = tiedRanks(priorSorted, (row) => row.priorCheckins);
  const rows = recentSorted.slice(0, 5).map((row) => {
    const rank = ranks.get(row) ?? 0;
    const priorRow = priorSorted.find(
      (item) => item.interest === row.interest);
    const priorRank = priorRow
      ? priorRanks.get(priorRow) ?? null : null;
    return {
      ...row, rank, priorRank,
      movement: movementOf(rank, priorRank),
    };
  });
  return {
    rows,
    checkins,
    priorCheckins,
    knownCheckins,
    kinds: recentSorted.length,
    unknown,
    direction: directionOf(checkins, priorCheckins),
    quiet: knownCheckins === 0 && priorCheckins === 0,
  };
}

// --- 6. My meetup weekly trend ------------------------------------------

export type MyMeetupWeekLabel =
  'thisWeek' | 'weeksAgo1' | 'weeksAgo2' | 'weeksAgo3';

export type MyMeetupWeeklyTrendWeek = {
  label: MyMeetupWeekLabel;
  going: number;
  hosting: number;
  groups: number;
};

export type MyMeetupWeeklyTrend = {
  weeks: MyMeetupWeeklyTrendWeek[];
  going28d: number;
  priorGoing28d: number;
  hosting28d: number;
  groups28d: number;
  weekend28d: number;
  upcoming7d: number;
  waitlistedUpcoming: number;
  nextMeetupId: string;
  nextMeetupTitle: string;
  bestWeek: MyMeetupWeekLabel | '';
  direction: TrendDirection;
  quiet: boolean;
};

const WEEK_LABELS: MyMeetupWeekLabel[] = [
  'thisWeek', 'weeksAgo1', 'weeksAgo2', 'weeksAgo3',
];

export function summarizeMyMeetupWeeklyTrend(input: {
  meetups: {
    id: string; title: string; communityId: string;
    startsAt: string; myStatus: string; hosting: boolean;
    seed?: boolean;
  }[] | null;
  now?: Date;
}): MyMeetupWeeklyTrend {
  const empty: MyMeetupWeeklyTrend = {
    weeks: WEEK_LABELS.map((label) => ({
      label, going: 0, hosting: 0, groups: 0,
    })),
    going28d: 0, priorGoing28d: 0, hosting28d: 0, groups28d: 0,
    weekend28d: 0, upcoming7d: 0, waitlistedUpcoming: 0,
    nextMeetupId: '', nextMeetupTitle: '', bestWeek: '',
    direction: 'flat', quiet: true,
  };
  if (input.meetups === null) return empty;
  const now = input.now ?? new Date();
  const buckets = WEEK_LABELS.map(() => ({
    going: 0, hosting: 0, groups: new Set<string>(),
  }));
  const seen = new Set<string>();
  const groups28d = new Set<string>();
  let going28d = 0;
  let priorGoing28d = 0;
  let hosting28d = 0;
  let weekend28d = 0;
  let upcoming7d = 0;
  let waitlistedUpcoming = 0;
  let nextMeetupId = '';
  let nextMeetupTitle = '';
  let nextAt = '';
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.seed) continue;
    const going = meetup.myStatus === 'going';
    const waitlisted = meetup.myStatus === 'waitlisted';
    if (!going && !waitlisted && !meetup.hosting) continue;
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time)) continue;
    seen.add(meetup.id);
    if (time > now.getTime()) {
      if (time <= now.getTime() + 7 * DAY_MS) {
        if (going || meetup.hosting) upcoming7d += 1;
        if (waitlisted && !meetup.hosting) waitlistedUpcoming += 1;
      }
      if ((going || meetup.hosting)
        && (!nextAt || meetup.startsAt < nextAt)) {
        nextAt = meetup.startsAt;
        nextMeetupId = meetup.id;
        nextMeetupTitle = meetup.title;
      }
      continue;
    }
    const ageDays = (now.getTime() - time) / DAY_MS;
    if (ageDays >= 56) continue;
    if (ageDays >= 28) {
      if (going) priorGoing28d += 1;
      continue;
    }
    const bucket = buckets[Math.min(3, Math.floor(ageDays / 7))];
    if (going) {
      bucket.going += 1;
      going28d += 1;
      const day = new Date(time).getDay();
      if (day === 0 || day === 6) weekend28d += 1;
    }
    if (meetup.hosting) {
      bucket.hosting += 1;
      hosting28d += 1;
    }
    if ((going || meetup.hosting) && meetup.communityId) {
      bucket.groups.add(meetup.communityId);
      groups28d.add(meetup.communityId);
    }
  }
  const weeks = buckets.map((bucket, index) => ({
    label: WEEK_LABELS[index],
    going: bucket.going,
    hosting: bucket.hosting,
    groups: bucket.groups.size,
  }));
  const best = [...weeks].sort((a, b) => b.going - a.going
    || b.hosting - a.hosting)[0];
  return {
    weeks,
    going28d,
    priorGoing28d,
    hosting28d,
    groups28d: groups28d.size,
    weekend28d,
    upcoming7d,
    waitlistedUpcoming,
    nextMeetupId,
    nextMeetupTitle,
    bestWeek: best && best.going > 0 ? best.label : '',
    direction: directionOf(going28d, priorGoing28d),
    quiet: going28d === 0 && priorGoing28d === 0
      && hosting28d === 0 && upcoming7d === 0,
  };
}

// --- Admin aggregates (counts only) ------------------------------------

export type Batch84AdminMetrics = {
  interestMonthPosts: number | null;
  interestMonthAuthors: number | null;
  interestMonthKinds: number | null;
  challengeCategoryRegionJoins28d: number | null;
  challengeCategoryRegionPrior28d: number | null;
  challengeCategoryRegionPairs28d: number | null;
  reviewInterestReviews90d: number | null;
  reviewInterestAuthors90d: number | null;
  reviewInterestKinds90d: number | null;
  boardHashtagTrend28d: number | null;
  boardHashtagTrendPrior28d: number | null;
  boardHashtagTrendTags28d: number | null;
  participantInterestRankTrendCheckins14d: number | null;
  participantInterestRankTrendPrior14d: number | null;
  participantInterestRankTrendKinds: number | null;
  myMeetupWeeklyTrendGoing28d: number | null;
  myMeetupWeeklyTrendPrior28d: number | null;
  myMeetupWeeklyTrendMembers28d: number | null;
};

export const BATCH84_ADMIN_UNAVAILABLE: Batch84AdminMetrics = {
  interestMonthPosts: null,
  interestMonthAuthors: null,
  interestMonthKinds: null,
  challengeCategoryRegionJoins28d: null,
  challengeCategoryRegionPrior28d: null,
  challengeCategoryRegionPairs28d: null,
  reviewInterestReviews90d: null,
  reviewInterestAuthors90d: null,
  reviewInterestKinds90d: null,
  boardHashtagTrend28d: null,
  boardHashtagTrendPrior28d: null,
  boardHashtagTrendTags28d: null,
  participantInterestRankTrendCheckins14d: null,
  participantInterestRankTrendPrior14d: null,
  participantInterestRankTrendKinds: null,
  myMeetupWeeklyTrendGoing28d: null,
  myMeetupWeeklyTrendPrior28d: null,
  myMeetupWeeklyTrendMembers28d: null,
};

export function summarizeBatch84AdminMetrics(input: {
  posts: {
    id: string; userId: string; createdAt: string;
  }[] | null;
  postTopics: { postId: string; topic: string }[] | null;
  challenges: {
    id: string; topic: string; seed: boolean;
  }[] | null;
  challengeTopicKnown: boolean;
  participants: {
    challengeId: string; userId: string; joinedAt: string;
  }[] | null;
  profiles: {
    id: string; city: string; interests: string[];
    visibility: string | null;
  }[] | null;
  profileCityKnown: boolean;
  profileInterestsKnown: boolean;
  reviews: {
    id: string; userId: string; createdAt: string;
  }[] | null;
  boardPosts: {
    id: string; userId: string; body: string; createdAt: string;
    kind: string;
  }[] | null;
  checkins: {
    id: string; userId: string; createdAt: string;
    reviewStatus: string;
  }[] | null;
  events: {
    id: string; startsAt: string; seed: boolean;
  }[] | null;
  rsvps: {
    eventId: string; userId: string; status: string;
  }[] | null;
  now?: Date;
}): Batch84AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch84AdminMetrics = { ...BATCH84_ADMIN_UNAVAILABLE };
  const { thisStart } = monthRange(now);

  // 1. Posts of this calendar month with topic supply.
  if (input.posts !== null) {
    const month = input.posts.filter((post) => post.id
      && timeOf(post.createdAt) >= thisStart
      && timeOf(post.createdAt) <= now.getTime());
    metrics.interestMonthPosts = month.length;
    metrics.interestMonthAuthors = new Set(
      month.map((post) => post.userId).filter(Boolean)).size;
    if (input.postTopics !== null) {
      const monthIds = new Set(month.map((post) => post.id));
      metrics.interestMonthKinds = new Set(
        input.postTopics
          .filter((row) => monthIds.has(row.postId))
          .map((row) => norm(row.topic)).filter(Boolean)).size;
    }
  }

  const cityByUser = new Map<string, string>();
  const interestsByUser: Record<string, string[]> = {};
  if (input.profiles !== null) {
    for (const profile of input.profiles) {
      if (!profile.id || profile.visibility === 'private') continue;
      if (profile.city) cityByUser.set(profile.id, profile.city);
      interestsByUser[profile.id] = profile.interests ?? [];
    }
  }

  // 2. Category x declared-city joins.
  if (input.challenges !== null && input.participants !== null
    && input.profiles !== null && input.challengeTopicKnown
    && input.profileCityKnown) {
    const summary = summarizeChallengeCategoryRegionRank({
      challenges: input.challenges.map((challenge) => ({
        id: challenge.id, title: '', topic: challenge.topic,
        seed: challenge.seed,
      })),
      participants: input.participants,
      cities: Object.fromEntries(cityByUser),
      now,
    });
    metrics.challengeCategoryRegionJoins28d = summary.joins;
    metrics.challengeCategoryRegionPrior28d = summary.priorJoins;
    metrics.challengeCategoryRegionPairs28d = summary.pairs;
  }

  // 3. Reviews of the last 90 days with declared interests.
  if (input.reviews !== null) {
    const recent = input.reviews.filter((review) => review.id
      && review.userId && inWindow(timeOf(review.createdAt), now, 90));
    metrics.reviewInterestReviews90d = recent.length;
    metrics.reviewInterestAuthors90d = new Set(
      recent.map((review) => review.userId)).size;
    if (input.profiles !== null && input.profileInterestsKnown) {
      const kinds = new Set<string>();
      for (const review of recent) {
        for (const interest of cleanList(
          interestsByUser[review.userId])) {
          kinds.add(interest);
        }
      }
      metrics.reviewInterestKinds90d = kinds.size;
    }
  }

  // 4. Board hashtag supply. Bodies are only scanned for
  //    tags here and never reported.
  if (input.boardPosts !== null) {
    const summary = summarizeBoardHashtagTrend({
      posts: input.boardPosts,
      now,
    });
    metrics.boardHashtagTrend28d = summary.taggedRecent;
    metrics.boardHashtagTrendPrior28d = summary.taggedPrior;
    metrics.boardHashtagTrendTags28d = summary.kinds;
  }

  // 5. Check-ins of members with declared interests.
  if (input.checkins !== null && input.profiles !== null
    && input.profileInterestsKnown) {
    const participantIds = [...new Set(
      input.checkins.map((checkin) => checkin.userId)
        .filter(Boolean))];
    const summary = summarizeParticipantInterestRankTrend({
      participants: participantIds.map((userId) => ({
        userId, progress: 0, completed: false, mine: false,
      })),
      interests: interestsByUser,
      checkins: input.checkins,
      now,
    });
    metrics.participantInterestRankTrendCheckins14d =
      summary.knownCheckins;
    metrics.participantInterestRankTrendPrior14d =
      summary.priorCheckins;
    metrics.participantInterestRankTrendKinds = summary.kinds;
  }

  // 6. Going RSVPs to meetups held in the last 28 days
  //    against the prior 28 days. Seed meetups excluded
  //    when the flag is readable.
  if (input.events !== null && input.rsvps !== null) {
    const recentEvents = new Set<string>();
    const priorEvents = new Set<string>();
    for (const event of input.events) {
      if (!event.id || event.seed) continue;
      const time = timeOf(event.startsAt);
      if (!Number.isFinite(time) || time > now.getTime()) continue;
      if (inWindow(time, now, 28)) recentEvents.add(event.id);
      else if (inWindow(time, now, 56)) priorEvents.add(event.id);
    }
    const going = input.rsvps.filter(
      (rsvp) => rsvp.status === 'going' && rsvp.userId);
    const recentGoing = going.filter(
      (rsvp) => recentEvents.has(rsvp.eventId));
    metrics.myMeetupWeeklyTrendGoing28d = recentGoing.length;
    metrics.myMeetupWeeklyTrendPrior28d = going.filter(
      (rsvp) => priorEvents.has(rsvp.eventId)).length;
    metrics.myMeetupWeeklyTrendMembers28d = new Set(
      recentGoing.map((rsvp) => rsvp.userId)).size;
  }

  return metrics;
}
