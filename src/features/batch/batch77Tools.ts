/**
 * Batch unit 77 pure logic, six units in one PR, no migration:
 * 1. Feed photo topic summary: real photo posts by declared
 *    topic. Sample and scheduled rows never count, and a
 *    photo post without a topic stays untopiced, not guessed.
 * 2. Explore challenge category trend: real challenges by
 *    topic with starts in the next 28 days against the
 *    following 28, plus who is active now. Scheduled supply,
 *    not search demand. Seed challenges are excluded.
 * 3. Meetup review trend: reviews over the last four weeks
 *    against the prior four, with average rating and the
 *    positive share. Counted from the reviews loaded here.
 * 4. Group member region ranking: active members by declared
 *    city, weighted with board activity in the last 28 days.
 *    Private profiles and undeclared cities stay unknown.
 * 5. Challenge cheer trend: cheer comments over the last
 *    four weeks against the prior four, with coverage of
 *    the check-ins loaded here. Bodies are never summarized.
 * 6. My challenge month: this calendar month against last
 *    month from my participation and check-in rows. Rejected
 *    check-ins never count.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles, topics,
 * cities and bodies are never reported.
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

function inPastWindow(time: number, now: Date, days: number): boolean {
  return Number.isFinite(time)
    && time >= now.getTime() - days * DAY_MS
    && time <= now.getTime();
}

export type TrendDirection = 'up' | 'down' | 'flat' | 'new';

function directionOf(current: number, prior: number): TrendDirection {
  if (current > 0 && prior === 0) return 'new';
  if (current > prior) return 'up';
  if (current < prior) return 'down';
  return 'flat';
}

export type WeekLabel = 'thisWeek' | 'weeksAgo1' | 'weeksAgo2'
  | 'weeksAgo3';

const WEEK_LABELS: WeekLabel[] = [
  'weeksAgo3', 'weeksAgo2', 'weeksAgo1', 'thisWeek',
];

function weekIndex(ageDays: number): number {
  return 3 - Math.min(3, Math.floor(ageDays / 7));
}

// --- 1. Feed photo topic summary ---------------------------------------

export type PhotoTopicRow = {
  topic: string;
  photoPosts: number;
  photos: number;
  authors: number;
  sharePercent: number;
  reactions: number;
  recent7d: number;
  multiPhoto: number;
  latestPostId: string;
  latestAuthor: string;
};

export type PhotoTopicSummary = {
  rows: PhotoTopicRow[];
  photoPosts: number;
  photos: number;
  authors: number;
  topics: number;
  untopiced: number;
  recent7d: number;
  quiet: boolean;
};

export function summarizePhotoTopicSummary(input: {
  posts: {
    id: string; authorId: string; displayName?: string;
    createdAt: string; topics?: string[]; imageUrls?: string[];
    likeCount?: number; commentCount?: number;
    sample?: boolean; scheduledAt?: string | null;
  }[];
  now?: Date;
}): PhotoTopicSummary {
  const now = input.now ?? new Date();
  type Entry = Omit<PhotoTopicRow, 'authors' | 'sharePercent'> & {
    authorIds: Set<string>; latestAt: string;
  };
  const byTopic = new Map<string, Entry>();
  const seen = new Set<string>();
  const authors = new Set<string>();
  let photoPosts = 0;
  let photos = 0;
  let untopiced = 0;
  let recent7d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.sample
      || post.scheduledAt) continue;
    const images = (post.imageUrls ?? []).filter(Boolean);
    if (images.length === 0) continue;
    const time = timeOf(post.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    seen.add(post.id);
    photoPosts += 1;
    photos += images.length;
    if (post.authorId) authors.add(post.authorId);
    const recent = inPastWindow(time, now, 7);
    if (recent) recent7d += 1;
    const topics = [...new Set(
      (post.topics ?? []).map(norm).filter(Boolean))];
    if (topics.length === 0) {
      untopiced += 1;
      continue;
    }
    const reactions = Math.max(0, post.likeCount || 0)
      + Math.max(0, post.commentCount || 0);
    for (const topic of topics) {
      const entry = byTopic.get(topic) ?? {
        topic, photoPosts: 0, photos: 0, authorIds: new Set<string>(),
        reactions: 0, recent7d: 0, multiPhoto: 0,
        latestPostId: '', latestAuthor: '', latestAt: '',
      };
      entry.photoPosts += 1;
      entry.photos += images.length;
      if (post.authorId) entry.authorIds.add(post.authorId);
      entry.reactions += reactions;
      if (recent) entry.recent7d += 1;
      if (images.length > 1) entry.multiPhoto += 1;
      if (post.createdAt > entry.latestAt) {
        entry.latestAt = post.createdAt;
        entry.latestPostId = post.id;
        entry.latestAuthor = post.displayName ?? '';
      }
      byTopic.set(topic, entry);
    }
  }
  const rows = [...byTopic.values()]
    .map(({ authorIds, latestAt: _latestAt, ...row }): PhotoTopicRow => ({
      ...row,
      authors: authorIds.size,
      sharePercent: share(row.photoPosts, photoPosts),
    }))
    .sort((a, b) => b.photoPosts - a.photoPosts
      || b.reactions - a.reactions
      || a.topic.localeCompare(b.topic))
    .slice(0, 5);
  return {
    rows,
    photoPosts,
    photos,
    authors: authors.size,
    topics: byTopic.size,
    untopiced,
    recent7d,
    quiet: photoPosts === 0,
  };
}

// --- 2. Explore challenge category trend -------------------------------

export type ChallengeCategoryTrendRow = {
  topic: string;
  active: number;
  next28d: number;
  following28d: number;
  direction: TrendDirection;
  ending28d: number;
  participants: number;
  joined: number;
  representativeId: string;
  representativeTitle: string;
};

export type ChallengeCategoryTrend = {
  rows: ChallengeCategoryTrendRow[];
  challenges: number;
  topics: number;
  active: number;
  next28d: number;
  following28d: number;
  joined: number;
  quiet: boolean;
};

export function summarizeChallengeCategoryTrend(input: {
  challenges: {
    id: string; title: string; topic: string;
    startsOn: string; endsOn: string;
    participantCount?: number; joined?: boolean; mine?: boolean;
    seed?: boolean;
  }[];
  now?: Date;
}): ChallengeCategoryTrend {
  const now = input.now ?? new Date();
  type Entry = Omit<ChallengeCategoryTrendRow,
    'direction' | 'representativeId' | 'representativeTitle'> & {
    representativeId: string;
    representativeTitle: string;
    representativeParticipants: number;
  };
  const byTopic = new Map<string, Entry>();
  const seen = new Set<string>();
  let challenges = 0;
  let active = 0;
  let next28d = 0;
  let following28d = 0;
  let joined = 0;
  for (const challenge of input.challenges) {
    if (!challenge.id || seen.has(challenge.id) || challenge.seed) {
      continue;
    }
    const topic = norm(challenge.topic);
    const starts = timeOf(challenge.startsOn);
    const ends = timeOf(challenge.endsOn);
    if (!topic || !Number.isFinite(starts) || !Number.isFinite(ends)) {
      continue;
    }
    // Keep challenges that are active now or start within 56 days.
    if (ends < now.getTime() - DAY_MS
      || starts > now.getTime() + 56 * DAY_MS) continue;
    seen.add(challenge.id);
    challenges += 1;
    const entry = byTopic.get(topic) ?? {
      topic, active: 0, next28d: 0, following28d: 0, ending28d: 0,
      participants: 0, joined: 0,
      representativeId: challenge.id,
      representativeTitle: challenge.title,
      representativeParticipants: -1,
    };
    const isActive = starts <= now.getTime() + DAY_MS
      && ends >= now.getTime() - DAY_MS;
    if (isActive) {
      entry.active += 1;
      active += 1;
      entry.participants += Math.max(0, challenge.participantCount || 0);
      if (ends <= now.getTime() + 28 * DAY_MS) entry.ending28d += 1;
    } else if (starts <= now.getTime() + 28 * DAY_MS) {
      entry.next28d += 1;
      next28d += 1;
    } else {
      entry.following28d += 1;
      following28d += 1;
    }
    if (challenge.joined || challenge.mine) {
      entry.joined += 1;
      joined += 1;
    }
    const participants = Math.max(0, challenge.participantCount || 0);
    if (participants > entry.representativeParticipants) {
      entry.representativeParticipants = participants;
      entry.representativeId = challenge.id;
      entry.representativeTitle = challenge.title;
    }
    byTopic.set(topic, entry);
  }
  const rows = [...byTopic.values()]
    .map(({ representativeParticipants: _p, ...row }):
      ChallengeCategoryTrendRow => ({
      ...row,
      direction: directionOf(row.following28d, row.next28d),
    }))
    .sort((a, b) => (b.active + b.next28d + b.following28d)
      - (a.active + a.next28d + a.following28d)
      || b.participants - a.participants
      || a.topic.localeCompare(b.topic))
    .slice(0, 5);
  return {
    rows,
    challenges,
    topics: byTopic.size,
    active,
    next28d,
    following28d,
    joined,
    quiet: challenges === 0,
  };
}

// --- 3. Meetup review trend --------------------------------------------

export type ReviewTrendWeek = {
  label: WeekLabel;
  reviews: number;
  averageRating: number;
  positive: number;
  authors: number;
};

export type ReviewTrend = {
  weeks: ReviewTrendWeek[];
  reviews28d: number;
  averageRating28d: number;
  positiveSharePercent: number;
  textReviews28d: number;
  authors28d: number;
  priorReviews28d: number;
  priorAverageRating: number;
  direction: TrendDirection;
  quiet: boolean;
};

function average(total: number, count: number): number {
  return count === 0 ? 0 : Math.round((total / count) * 10) / 10;
}

export function summarizeReviewTrend(input: {
  reviews: {
    id: string; userId: string; rating: number; body?: string;
    createdAt: string;
  }[];
  now?: Date;
}): ReviewTrend {
  const now = input.now ?? new Date();
  const buckets = WEEK_LABELS.map(() => ({
    reviews: 0, ratingTotal: 0, positive: 0,
    authors: new Set<string>(),
  }));
  const seen = new Set<string>();
  const authors28d = new Set<string>();
  let ratingTotal28d = 0;
  let positive28d = 0;
  let textReviews28d = 0;
  let priorReviews28d = 0;
  let priorRatingTotal = 0;
  for (const review of input.reviews) {
    if (!review.id || seen.has(review.id)) continue;
    const time = timeOf(review.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    const ageDays = (now.getTime() - time) / DAY_MS;
    if (ageDays >= 56) continue;
    seen.add(review.id);
    const rating = Math.min(5, Math.max(0, review.rating || 0));
    if (ageDays >= 28) {
      priorReviews28d += 1;
      priorRatingTotal += rating;
      continue;
    }
    const bucket = buckets[weekIndex(ageDays)];
    bucket.reviews += 1;
    bucket.ratingTotal += rating;
    if (rating >= 4) {
      bucket.positive += 1;
      positive28d += 1;
    }
    if (review.userId) {
      bucket.authors.add(review.userId);
      authors28d.add(review.userId);
    }
    ratingTotal28d += rating;
    if ((review.body ?? '').trim()) textReviews28d += 1;
  }
  const weeks = buckets.map((bucket, index): ReviewTrendWeek => ({
    label: WEEK_LABELS[index],
    reviews: bucket.reviews,
    averageRating: average(bucket.ratingTotal, bucket.reviews),
    positive: bucket.positive,
    authors: bucket.authors.size,
  }));
  const reviews28d = weeks.reduce((sum, week) => sum + week.reviews, 0);
  return {
    weeks,
    reviews28d,
    averageRating28d: average(ratingTotal28d, reviews28d),
    positiveSharePercent: share(positive28d, reviews28d),
    textReviews28d,
    authors28d: authors28d.size,
    priorReviews28d,
    priorAverageRating: average(priorRatingTotal, priorReviews28d),
    direction: directionOf(reviews28d, priorReviews28d),
    quiet: reviews28d === 0 && priorReviews28d === 0,
  };
}

// --- 4. Group member region ranking ------------------------------------

export type MemberRegionRankRow = {
  region: string;
  members: number;
  sharePercent: number;
  activeAuthors28d: number;
  boardPosts28d: number;
  newMembers28d: number;
  managers: number;
  mine: boolean;
};

export type MemberRegionRank = {
  rows: MemberRegionRankRow[];
  members: number;
  known: number;
  unknown: number;
  regions: number;
  activeAuthors28d: number;
  quiet: boolean;
};

export function summarizeMemberRegionRank(input: {
  members: {
    userId: string; city?: string; status?: string; role?: string;
    joinedAt?: string | null; mine?: boolean;
    visibility?: string | null;
  }[];
  posts: {
    id: string; userId: string; createdAt: string; kind?: string;
  }[];
  now?: Date;
}): MemberRegionRank {
  const now = input.now ?? new Date();
  type Entry = Omit<MemberRegionRankRow,
    'sharePercent' | 'activeAuthors28d'> & {
    activeAuthors: Set<string>;
  };
  const byRegion = new Map<string, Entry>();
  const regionByUser = new Map<string, string>();
  const seen = new Set<string>();
  let members = 0;
  let known = 0;
  let unknown = 0;
  for (const member of input.members) {
    if (!member.userId || seen.has(member.userId)
      || (member.status && member.status !== 'active')) continue;
    seen.add(member.userId);
    members += 1;
    const city = member.visibility === 'private' && !member.mine
      ? '' : (member.city ?? '').trim();
    if (!city) {
      unknown += 1;
      continue;
    }
    known += 1;
    regionByUser.set(member.userId, city);
    const entry = byRegion.get(city) ?? {
      region: city, members: 0, activeAuthors: new Set<string>(),
      boardPosts28d: 0, newMembers28d: 0, managers: 0, mine: false,
    };
    entry.members += 1;
    if (member.joinedAt
      && inPastWindow(timeOf(member.joinedAt), now, 28)) {
      entry.newMembers28d += 1;
    }
    if (member.role === 'host' || member.role === 'moderator') {
      entry.managers += 1;
    }
    if (member.mine) entry.mine = true;
    byRegion.set(city, entry);
  }
  const seenPosts = new Set<string>();
  const activeAuthors = new Set<string>();
  for (const post of input.posts) {
    if (!post.id || seenPosts.has(post.id)
      || post.kind === 'announcement') continue;
    const region = regionByUser.get(post.userId);
    if (!region) continue;
    if (!inPastWindow(timeOf(post.createdAt), now, 28)) continue;
    seenPosts.add(post.id);
    const entry = byRegion.get(region);
    if (!entry) continue;
    entry.boardPosts28d += 1;
    entry.activeAuthors.add(post.userId);
    activeAuthors.add(post.userId);
  }
  const rows = [...byRegion.values()]
    .map(({ activeAuthors: authors, ...row }): MemberRegionRankRow => ({
      ...row,
      activeAuthors28d: authors.size,
      sharePercent: share(row.members, known),
    }))
    .sort((a, b) => b.members - a.members
      || b.activeAuthors28d - a.activeAuthors28d
      || b.boardPosts28d - a.boardPosts28d
      || a.region.localeCompare(b.region))
    .slice(0, 5);
  return {
    rows,
    members,
    known,
    unknown,
    regions: byRegion.size,
    activeAuthors28d: activeAuthors.size,
    quiet: members < 2 || known === 0,
  };
}

// --- 5. Challenge cheer trend ------------------------------------------

export type CheerTrendWeek = {
  label: WeekLabel;
  cheers: number;
  authors: number;
  cheeredCheckins: number;
};

export type CheerTrend = {
  weeks: CheerTrendWeek[];
  cheers28d: number;
  authors28d: number;
  cheeredCheckins28d: number;
  checkins28d: number;
  coveragePercent: number;
  priorCheers28d: number;
  direction: TrendDirection;
  myCheers28d: number;
  cheersForMe28d: number;
  quiet: boolean;
};

export function summarizeCheerTrend(input: {
  cheers: {
    id: string; checkinId: string; userId: string;
    createdAt: string; mine?: boolean;
  }[];
  checkins: {
    id: string; userId: string; createdAt: string;
    mine?: boolean; reviewStatus?: string;
  }[];
  now?: Date;
}): CheerTrend {
  const now = input.now ?? new Date();
  const myCheckinIds = new Set<string>();
  const seenCheckins = new Set<string>();
  let checkins28d = 0;
  for (const checkin of input.checkins) {
    if (!checkin.id || seenCheckins.has(checkin.id)
      || checkin.reviewStatus === 'rejected') continue;
    seenCheckins.add(checkin.id);
    if (checkin.mine) myCheckinIds.add(checkin.id);
    if (inPastWindow(timeOf(checkin.createdAt), now, 28)) {
      checkins28d += 1;
    }
  }
  const buckets = WEEK_LABELS.map(() => ({
    cheers: 0, authors: new Set<string>(),
    cheered: new Set<string>(),
  }));
  const seen = new Set<string>();
  const authors28d = new Set<string>();
  const cheered28d = new Set<string>();
  let priorCheers28d = 0;
  let myCheers28d = 0;
  let cheersForMe28d = 0;
  for (const cheer of input.cheers) {
    if (!cheer.id || seen.has(cheer.id)) continue;
    const time = timeOf(cheer.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    const ageDays = (now.getTime() - time) / DAY_MS;
    if (ageDays >= 56) continue;
    seen.add(cheer.id);
    if (ageDays >= 28) {
      priorCheers28d += 1;
      continue;
    }
    const bucket = buckets[weekIndex(ageDays)];
    bucket.cheers += 1;
    if (cheer.userId) {
      bucket.authors.add(cheer.userId);
      authors28d.add(cheer.userId);
    }
    if (cheer.checkinId) {
      bucket.cheered.add(cheer.checkinId);
      cheered28d.add(cheer.checkinId);
    }
    if (cheer.mine) myCheers28d += 1;
    else if (myCheckinIds.has(cheer.checkinId)) cheersForMe28d += 1;
  }
  const weeks = buckets.map((bucket, index): CheerTrendWeek => ({
    label: WEEK_LABELS[index],
    cheers: bucket.cheers,
    authors: bucket.authors.size,
    cheeredCheckins: bucket.cheered.size,
  }));
  const cheers28d = weeks.reduce((sum, week) => sum + week.cheers, 0);
  return {
    weeks,
    cheers28d,
    authors28d: authors28d.size,
    cheeredCheckins28d: cheered28d.size,
    checkins28d,
    coveragePercent: share(
      Math.min(cheered28d.size, checkins28d), checkins28d),
    priorCheers28d,
    direction: directionOf(cheers28d, priorCheers28d),
    myCheers28d,
    cheersForMe28d,
    quiet: cheers28d === 0 && priorCheers28d === 0,
  };
}

// --- 6. My challenge month ---------------------------------------------

export type MyChallengeMonthRow = {
  id: string;
  title: string;
  topic: string;
  startsOn: string;
  endsOn: string;
  checkinsMonth: number;
  progress: number;
  completed: boolean;
  active: boolean;
};

export type MyChallengeMonth = {
  rows: MyChallengeMonthRow[];
  challenges: number;
  active: number;
  starting: number;
  ending: number;
  completed: number;
  checkinsMonth: number;
  priorCheckins: number;
  direction: TrendDirection;
  activeDays: number;
  photoCheckins: number;
  quiet: boolean;
};

export function summarizeMyChallengeMonth(input: {
  challenges: {
    id: string; title: string; topic: string;
    startsOn: string; endsOn: string; totalDays?: number;
    seed?: boolean;
  }[] | null;
  checkins: {
    id: string; challengeId: string; createdAt: string;
    checkinDate?: string; photoUrl?: string | null;
    reviewStatus?: string;
  }[] | null;
  now?: Date;
}): MyChallengeMonth {
  const now = input.now ?? new Date();
  const monthStart = new Date(
    now.getFullYear(), now.getMonth(), 1).getTime();
  const nextMonthStart = new Date(
    now.getFullYear(), now.getMonth() + 1, 1).getTime();
  const priorStart = new Date(
    now.getFullYear(), now.getMonth() - 1, 1).getTime();
  const monthByChallenge = new Map<string, number>();
  const totalByChallenge = new Map<string, number>();
  const days = new Set<string>();
  const seenCheckins = new Set<string>();
  let checkinsMonth = 0;
  let priorCheckins = 0;
  let photoCheckins = 0;
  for (const checkin of input.checkins ?? []) {
    if (!checkin.id || seenCheckins.has(checkin.id)
      || checkin.reviewStatus === 'rejected') continue;
    const time = timeOf(checkin.checkinDate || checkin.createdAt);
    if (!Number.isFinite(time)) continue;
    seenCheckins.add(checkin.id);
    totalByChallenge.set(checkin.challengeId,
      (totalByChallenge.get(checkin.challengeId) ?? 0) + 1);
    if (time >= monthStart && time < nextMonthStart) {
      checkinsMonth += 1;
      monthByChallenge.set(checkin.challengeId,
        (monthByChallenge.get(checkin.challengeId) ?? 0) + 1);
      days.add(new Date(time).toDateString());
      if (checkin.photoUrl) photoCheckins += 1;
    } else if (time >= priorStart && time < monthStart) {
      priorCheckins += 1;
    }
  }
  const seen = new Set<string>();
  const rows: MyChallengeMonthRow[] = [];
  let active = 0;
  let starting = 0;
  let ending = 0;
  let completed = 0;
  for (const challenge of input.challenges ?? []) {
    if (!challenge.id || seen.has(challenge.id) || challenge.seed) {
      continue;
    }
    const starts = timeOf(challenge.startsOn);
    const ends = timeOf(challenge.endsOn);
    if (!Number.isFinite(starts) || !Number.isFinite(ends)) continue;
    // Overlaps this calendar month.
    if (ends < monthStart - DAY_MS || starts >= nextMonthStart) continue;
    seen.add(challenge.id);
    const totalDays = Math.max(1, challenge.totalDays
      || Math.round((ends - starts) / DAY_MS) + 1);
    const total = totalByChallenge.get(challenge.id) ?? 0;
    const progress = Math.min(100, share(total, totalDays));
    const isCompleted = total >= totalDays;
    const isActive = starts <= now.getTime() + DAY_MS
      && ends >= now.getTime() - DAY_MS;
    if (isActive) active += 1;
    if (starts >= monthStart && starts < nextMonthStart) starting += 1;
    if (ends >= monthStart - DAY_MS && ends < nextMonthStart) {
      ending += 1;
    }
    if (isCompleted) completed += 1;
    rows.push({
      id: challenge.id,
      title: challenge.title,
      topic: norm(challenge.topic),
      startsOn: challenge.startsOn,
      endsOn: challenge.endsOn,
      checkinsMonth: monthByChallenge.get(challenge.id) ?? 0,
      progress,
      completed: isCompleted,
      active: isActive,
    });
  }
  rows.sort((a, b) => b.checkinsMonth - a.checkinsMonth
    || a.endsOn.localeCompare(b.endsOn));
  return {
    rows: rows.slice(0, 5),
    challenges: rows.length,
    active,
    starting,
    ending,
    completed,
    checkinsMonth,
    priorCheckins,
    direction: directionOf(checkinsMonth, priorCheckins),
    activeDays: days.size,
    photoCheckins,
    quiet: rows.length === 0 && checkinsMonth === 0
      && priorCheckins === 0,
  };
}

// --- Admin aggregates (counts only) ------------------------------------

export type Batch77AdminMetrics = {
  photoTopicPosts30d: number | null;
  photoTopicAuthors30d: number | null;
  photoTopicKinds30d: number | null;
  challengeCategoryTrendActive: number | null;
  challengeCategoryTrendNext28d: number | null;
  challengeCategoryTrendKinds: number | null;
  meetupReviewTrend28d: number | null;
  meetupReviewTrendPrior28d: number | null;
  meetupReviewTrendAuthors28d: number | null;
  memberRegionRankKnown: number | null;
  memberRegionRankKinds: number | null;
  memberRegionRankGroups: number | null;
  cheerTrend28d: number | null;
  cheerTrendPrior28d: number | null;
  cheerTrendAuthors28d: number | null;
  myChallengeMonthCheckins: number | null;
  myChallengeMonthMembers: number | null;
  myChallengeMonthChallenges: number | null;
};

export const BATCH77_ADMIN_UNAVAILABLE: Batch77AdminMetrics = {
  photoTopicPosts30d: null,
  photoTopicAuthors30d: null,
  photoTopicKinds30d: null,
  challengeCategoryTrendActive: null,
  challengeCategoryTrendNext28d: null,
  challengeCategoryTrendKinds: null,
  meetupReviewTrend28d: null,
  meetupReviewTrendPrior28d: null,
  meetupReviewTrendAuthors28d: null,
  memberRegionRankKnown: null,
  memberRegionRankKinds: null,
  memberRegionRankGroups: null,
  cheerTrend28d: null,
  cheerTrendPrior28d: null,
  cheerTrendAuthors28d: null,
  myChallengeMonthCheckins: null,
  myChallengeMonthMembers: null,
  myChallengeMonthChallenges: null,
};

export function summarizeBatch77AdminMetrics(input: {
  posts: { id: string; userId: string; createdAt: string }[] | null;
  topics: { postId: string; topic: string }[] | null;
  media: { postId: string; mediaType?: string }[] | null;
  mediaTypeKnown: boolean;
  challenges: {
    id: string; topic: string; startsOn: string; endsOn: string;
    seed?: boolean;
  }[] | null;
  challengeTopicKnown: boolean;
  reviews: {
    id: string; userId: string; createdAt: string;
  }[] | null;
  members: {
    communityId: string; userId: string; status: string;
    city: string; visibility?: string | null;
  }[] | null;
  memberCityKnown: boolean;
  cheers: {
    id: string; userId: string; createdAt: string;
  }[] | null;
  checkins: {
    id: string; challengeId: string; userId: string;
    createdAt: string; reviewStatus?: string;
  }[] | null;
  now?: Date;
}): Batch77AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch77AdminMetrics = { ...BATCH77_ADMIN_UNAVAILABLE };

  if (input.posts !== null && input.topics !== null
    && input.media !== null && input.mediaTypeKnown) {
    const photoPostIds = new Set<string>();
    for (const row of input.media) {
      if (row.postId && row.mediaType === 'image') {
        photoPostIds.add(row.postId);
      }
    }
    const authorByPost = new Map<string, string>();
    const recentPhotoIds = new Set<string>();
    for (const post of input.posts) {
      if (!post.id || authorByPost.has(post.id)) continue;
      authorByPost.set(post.id, post.userId);
      if (photoPostIds.has(post.id)
        && inPastWindow(timeOf(post.createdAt), now, 30)) {
        recentPhotoIds.add(post.id);
      }
    }
    const tagged = new Set<string>();
    const authors = new Set<string>();
    const kinds = new Set<string>();
    for (const row of input.topics) {
      if (!recentPhotoIds.has(row.postId)) continue;
      const topic = norm(row.topic);
      if (!topic) continue;
      tagged.add(row.postId);
      kinds.add(topic);
      const author = authorByPost.get(row.postId);
      if (author) authors.add(author);
    }
    metrics.photoTopicPosts30d = tagged.size;
    metrics.photoTopicAuthors30d = authors.size;
    metrics.photoTopicKinds30d = kinds.size;
  }

  if (input.challenges !== null && input.challengeTopicKnown) {
    const seen = new Set<string>();
    const kinds = new Set<string>();
    let active = 0;
    let next28d = 0;
    for (const challenge of input.challenges) {
      if (!challenge.id || seen.has(challenge.id) || challenge.seed) {
        continue;
      }
      const topic = norm(challenge.topic);
      const starts = timeOf(challenge.startsOn);
      const ends = timeOf(challenge.endsOn);
      if (!topic || !Number.isFinite(starts) || !Number.isFinite(ends)) {
        continue;
      }
      if (ends < now.getTime() - DAY_MS
        || starts > now.getTime() + 56 * DAY_MS) continue;
      seen.add(challenge.id);
      kinds.add(topic);
      if (starts <= now.getTime() + DAY_MS
        && ends >= now.getTime() - DAY_MS) active += 1;
      else if (starts <= now.getTime() + 28 * DAY_MS) next28d += 1;
    }
    metrics.challengeCategoryTrendActive = active;
    metrics.challengeCategoryTrendNext28d = next28d;
    metrics.challengeCategoryTrendKinds = kinds.size;
  }

  if (input.reviews !== null) {
    const seen = new Set<string>();
    const authors = new Set<string>();
    let current = 0;
    let prior = 0;
    for (const review of input.reviews) {
      if (!review.id || seen.has(review.id)) continue;
      const time = timeOf(review.createdAt);
      if (!Number.isFinite(time) || time > now.getTime()) continue;
      const ageDays = (now.getTime() - time) / DAY_MS;
      if (ageDays >= 56) continue;
      seen.add(review.id);
      if (ageDays < 28) {
        current += 1;
        if (review.userId) authors.add(review.userId);
      } else {
        prior += 1;
      }
    }
    metrics.meetupReviewTrend28d = current;
    metrics.meetupReviewTrendPrior28d = prior;
    metrics.meetupReviewTrendAuthors28d = authors.size;
  }

  if (input.members !== null && input.memberCityKnown) {
    const seen = new Set<string>();
    const kinds = new Set<string>();
    const groups = new Set<string>();
    let known = 0;
    for (const member of input.members) {
      const key = `${member.communityId}:${member.userId}`;
      if (!member.communityId || !member.userId || seen.has(key)
        || member.status !== 'active') continue;
      seen.add(key);
      const city = member.visibility === 'private'
        ? '' : (member.city ?? '').trim();
      if (!city) continue;
      known += 1;
      kinds.add(norm(city));
      groups.add(member.communityId);
    }
    metrics.memberRegionRankKnown = known;
    metrics.memberRegionRankKinds = kinds.size;
    metrics.memberRegionRankGroups = groups.size;
  }

  if (input.cheers !== null) {
    const seen = new Set<string>();
    const authors = new Set<string>();
    let current = 0;
    let prior = 0;
    for (const cheer of input.cheers) {
      if (!cheer.id || seen.has(cheer.id)) continue;
      const time = timeOf(cheer.createdAt);
      if (!Number.isFinite(time) || time > now.getTime()) continue;
      const ageDays = (now.getTime() - time) / DAY_MS;
      if (ageDays >= 56) continue;
      seen.add(cheer.id);
      if (ageDays < 28) {
        current += 1;
        if (cheer.userId) authors.add(cheer.userId);
      } else {
        prior += 1;
      }
    }
    metrics.cheerTrend28d = current;
    metrics.cheerTrendPrior28d = prior;
    metrics.cheerTrendAuthors28d = authors.size;
  }

  if (input.checkins !== null) {
    const monthStart = new Date(
      now.getFullYear(), now.getMonth(), 1).getTime();
    const nextMonthStart = new Date(
      now.getFullYear(), now.getMonth() + 1, 1).getTime();
    const seen = new Set<string>();
    const members = new Set<string>();
    const challenges = new Set<string>();
    let checkins = 0;
    for (const checkin of input.checkins) {
      if (!checkin.id || seen.has(checkin.id)
        || checkin.reviewStatus === 'rejected') continue;
      const time = timeOf(checkin.createdAt);
      if (!Number.isFinite(time) || time < monthStart
        || time >= nextMonthStart) continue;
      seen.add(checkin.id);
      checkins += 1;
      if (checkin.userId) members.add(checkin.userId);
      if (checkin.challengeId) challenges.add(checkin.challengeId);
    }
    metrics.myChallengeMonthCheckins = checkins;
    metrics.myChallengeMonthMembers = members.size;
    metrics.myChallengeMonthChallenges = challenges.size;
  }

  return metrics;
}
