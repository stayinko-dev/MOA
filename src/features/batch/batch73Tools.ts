import { regionOfLocation } from '../explore/exploreBrowse';

/**
 * Batch unit 73 pure logic, six units in one PR, no migration:
 * 1. Feed comment authors: who is carrying the discussion on
 *    the loaded post, replies included. Bodies are only
 *    measured for length, never summarized or reported.
 * 2. Explore meetup region trend: upcoming supply by region
 *    in the next 28 days against the following 28. Regions
 *    come from the written location text; no coordinates.
 * 3. Meetup review regions: declared profile cities of
 *    review authors, compared with the meetup's own region.
 *    Private or undeclared cities stay unknown.
 * 4. Group member interest ranking: declared interests of
 *    active members ranked with managers, new members and
 *    shared-with-me counts. Private profiles are excluded
 *    for other members; my own row still counts for me.
 * 5. Challenge check-in photo trend: photo check-ins in
 *    the last 28 days against the prior 28, with weekly
 *    buckets. Rejected check-ins never count.
 * 6. My comment week: my loaded recent comments in four
 *    weekly buckets, with posts touched and active days.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles and
 * bodies are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}

function inPastWindow(time: number, now: Date, days: number): boolean {
  return Number.isFinite(time)
    && time >= now.getTime() - days * DAY_MS
    && time <= now.getTime();
}

// --- 1. Feed comment authors ------------------------------------------

export type FeedCommentAuthorRow = {
  userId: string;
  displayName: string;
  username: string;
  comments: number;
  replies: number;
  repliesReceived: number;
  sharePercent: number;
  averageLength: number;
  lastAt: string;
  mine: boolean;
};

export type FeedCommentAuthors = {
  rows: FeedCommentAuthorRow[];
  total: number;
  authors: number;
  replies: number;
  recent7d: number;
  topSharePercent: number;
  quiet: boolean;
};

type CommentNode = {
  id: string;
  authorId: string;
  displayName: string;
  username: string;
  body: string;
  createdAt: string;
  mine: boolean;
  parentId: string | null;
  replies: CommentNode[];
};

export function summarizeFeedCommentAuthors(input: {
  comments: CommentNode[];
  now?: Date;
}): FeedCommentAuthors {
  const now = input.now ?? new Date();
  const flat: CommentNode[] = [];
  const seen = new Set<string>();
  const visit = (comment: CommentNode) => {
    if (!comment.id || seen.has(comment.id)) return;
    seen.add(comment.id);
    flat.push(comment);
    for (const reply of comment.replies ?? []) visit(reply);
  };
  for (const comment of input.comments) visit(comment);

  const authorByComment = new Map(
    flat.map((comment) => [comment.id, comment.authorId]));
  type Entry = Omit<FeedCommentAuthorRow, 'sharePercent' | 'averageLength'>
    & { lengthSum: number };
  const byAuthor = new Map<string, Entry>();
  let replies = 0;
  let recent7d = 0;
  for (const comment of flat) {
    if (!comment.authorId) continue;
    const entry = byAuthor.get(comment.authorId) ?? {
      userId: comment.authorId,
      displayName: comment.displayName,
      username: comment.username,
      comments: 0,
      replies: 0,
      repliesReceived: 0,
      lastAt: comment.createdAt,
      mine: comment.mine,
      lengthSum: 0,
    };
    entry.comments += 1;
    entry.lengthSum += comment.body.trim().length;
    if (comment.createdAt > entry.lastAt) entry.lastAt = comment.createdAt;
    if (comment.mine) entry.mine = true;
    if (comment.parentId) {
      entry.replies += 1;
      replies += 1;
      const parentAuthor = authorByComment.get(comment.parentId);
      if (parentAuthor && parentAuthor !== comment.authorId) {
        const parent = byAuthor.get(parentAuthor);
        if (parent) parent.repliesReceived += 1;
        else {
          // Parent may appear later in a partial tree; seed a row
          // that the parent's own visit will fill in by author id.
          byAuthor.set(parentAuthor, {
            userId: parentAuthor, displayName: '', username: '',
            comments: 0, replies: 0, repliesReceived: 1,
            lastAt: '', mine: false, lengthSum: 0,
          });
        }
      }
    }
    if (inPastWindow(timeOf(comment.createdAt), now, 7)) recent7d += 1;
    byAuthor.set(comment.authorId, entry);
  }
  const total = flat.filter((comment) => comment.authorId).length;
  const rows = [...byAuthor.values()]
    .filter((entry) => entry.comments > 0)
    .map((entry): FeedCommentAuthorRow => ({
      userId: entry.userId,
      displayName: entry.displayName,
      username: entry.username,
      comments: entry.comments,
      replies: entry.replies,
      repliesReceived: entry.repliesReceived,
      sharePercent: total === 0 ? 0
        : Math.round((entry.comments / total) * 100),
      averageLength: entry.comments === 0 ? 0
        : Math.round(entry.lengthSum / entry.comments),
      lastAt: entry.lastAt,
      mine: entry.mine,
    }))
    .sort((a, b) => b.comments - a.comments
      || b.repliesReceived - a.repliesReceived
      || b.lastAt.localeCompare(a.lastAt))
    .slice(0, 5);
  return {
    rows,
    total,
    authors: rows.length === 0 ? 0
      : [...byAuthor.values()].filter((e) => e.comments > 0).length,
    replies,
    recent7d,
    topSharePercent: rows[0]?.sharePercent ?? 0,
    quiet: total === 0,
  };
}

// --- 2. Explore meetup region trend -----------------------------------

export type MeetupRegionTrendRow = {
  region: string;
  next28d: number;
  following28d: number;
  going: number;
  free: number;
  sharePercent: number;
  direction: 'up' | 'down' | 'flat' | 'new';
  nextMeetupId: string;
  nextMeetupTitle: string;
};

export type MeetupRegionTrend = {
  rows: MeetupRegionTrendRow[];
  next28d: number;
  following28d: number;
  kinds: number;
  unknown: number;
  quiet: boolean;
};

export function summarizeMeetupRegionTrend(input: {
  meetups: {
    id: string; title: string; startsAt: string;
    location: string | null; goingCount: number;
    priceKrw: number; sample: boolean; seed?: boolean;
  }[];
  now?: Date;
}): MeetupRegionTrend {
  const now = input.now ?? new Date();
  const horizon28 = now.getTime() + 28 * DAY_MS;
  const horizon56 = now.getTime() + 56 * DAY_MS;
  type Entry = Omit<MeetupRegionTrendRow, 'sharePercent' | 'direction'>
    & { nextAt: string };
  const byRegion = new Map<string, Entry>();
  const seen = new Set<string>();
  let next28d = 0;
  let following28d = 0;
  let unknown = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    seen.add(meetup.id);
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()
      || time >= horizon56) continue;
    const recent = time < horizon28;
    if (recent) next28d += 1;
    else following28d += 1;
    const region = regionOfLocation(meetup.location);
    if (!region) {
      unknown += 1;
      continue;
    }
    const entry = byRegion.get(region) ?? {
      region, next28d: 0, following28d: 0, going: 0, free: 0,
      nextMeetupId: meetup.id, nextMeetupTitle: meetup.title,
      nextAt: meetup.startsAt,
    };
    if (recent) entry.next28d += 1;
    else entry.following28d += 1;
    entry.going += Math.max(0, meetup.goingCount || 0);
    if ((meetup.priceKrw || 0) <= 0) entry.free += 1;
    if (meetup.startsAt < entry.nextAt) {
      entry.nextAt = meetup.startsAt;
      entry.nextMeetupId = meetup.id;
      entry.nextMeetupTitle = meetup.title;
    }
    byRegion.set(region, entry);
  }
  const located = next28d + following28d - unknown;
  const rows = [...byRegion.values()]
    .map(({ nextAt: _nextAt, ...entry }): MeetupRegionTrendRow => ({
      ...entry,
      sharePercent: located === 0 ? 0
        : Math.round(((entry.next28d + entry.following28d) / located) * 100),
      direction: entry.following28d === 0 && entry.next28d > 0
        ? 'new' as const
        : entry.following28d > entry.next28d ? 'up' as const
          : entry.following28d < entry.next28d ? 'down' as const
            : 'flat' as const,
    }))
    .sort((a, b) => (b.next28d + b.following28d)
      - (a.next28d + a.following28d)
      || b.going - a.going
      || a.region.localeCompare(b.region))
    .slice(0, 5);
  return {
    rows,
    next28d,
    following28d,
    kinds: byRegion.size,
    unknown,
    quiet: next28d + following28d === 0,
  };
}

// --- 3. Meetup review regions -----------------------------------------

export type ReviewRegionRow = {
  city: string;
  reviews: number;
  authors: number;
  sharePercent: number;
  averageRating: number;
  positive: number;
  withText: number;
  meetupRegion: boolean;
};

export type ReviewRegions = {
  rows: ReviewRegionRow[];
  reviews: number;
  known: number;
  unknown: number;
  kinds: number;
  meetupRegion: string;
  sameRegionReviews: number;
  quiet: boolean;
};

export function summarizeReviewRegions(input: {
  reviews: {
    id: string; userId: string; rating: number; body: string;
  }[];
  cities: Record<string, string>;
  meetupLocation: string | null;
}): ReviewRegions {
  const meetupRegion = regionOfLocation(input.meetupLocation) ?? '';
  type Entry = {
    city: string; reviews: number; authors: Set<string>;
    ratingSum: number; positive: number; withText: number;
  };
  const byCity = new Map<string, Entry>();
  const seen = new Set<string>();
  let reviews = 0;
  let known = 0;
  for (const review of input.reviews) {
    if (!review.id || seen.has(review.id) || !review.userId) continue;
    seen.add(review.id);
    reviews += 1;
    const city = (input.cities[review.userId] ?? '').trim();
    if (!city) continue;
    known += 1;
    const key = norm(city);
    const entry = byCity.get(key) ?? {
      city, reviews: 0, authors: new Set<string>(),
      ratingSum: 0, positive: 0, withText: 0,
    };
    entry.reviews += 1;
    entry.authors.add(review.userId);
    entry.ratingSum += Math.max(0, Math.min(5, review.rating || 0));
    if ((review.rating || 0) >= 4) entry.positive += 1;
    if (review.body.trim()) entry.withText += 1;
    byCity.set(key, entry);
  }
  const rows = [...byCity.values()]
    .map((entry): ReviewRegionRow => ({
      city: entry.city,
      reviews: entry.reviews,
      authors: entry.authors.size,
      sharePercent: known === 0 ? 0
        : Math.round((entry.reviews / known) * 100),
      averageRating: entry.reviews === 0 ? 0
        : Math.round((entry.ratingSum / entry.reviews) * 10) / 10,
      positive: entry.positive,
      withText: entry.withText,
      meetupRegion: meetupRegion !== ''
        && norm(entry.city) === norm(meetupRegion),
    }))
    .sort((a, b) => b.reviews - a.reviews
      || b.averageRating - a.averageRating
      || a.city.localeCompare(b.city))
    .slice(0, 5);
  return {
    rows,
    reviews,
    known,
    unknown: reviews - known,
    kinds: byCity.size,
    meetupRegion,
    sameRegionReviews: rows.find((row) => row.meetupRegion)?.reviews ?? 0,
    quiet: known === 0,
  };
}

// --- 4. Group member interest ranking ---------------------------------

export type GroupInterestRankRow = {
  interest: string;
  members: number;
  sharePercent: number;
  managers: number;
  new30d: number;
  sharedWithMe: number;
  pairs: number;
  mine: boolean;
};

export type GroupInterestRank = {
  rows: GroupInterestRankRow[];
  activeMembers: number;
  membersWithInterests: number;
  kinds: number;
  sharedMembers: number;
  quiet: boolean;
};

export function summarizeGroupInterestRank(input: {
  members: {
    userId: string; status: string; role: string; mine?: boolean;
    joinedAt?: string | null; interests?: string[];
    visibility?: string | null;
  }[];
  myInterests: string[];
  now?: Date;
}): GroupInterestRank {
  const now = input.now ?? new Date();
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  type Entry = {
    interest: string; members: number; managers: number;
    new30d: number; sharedWithMe: number;
  };
  const byInterest = new Map<string, Entry>();
  const seen = new Set<string>();
  let activeMembers = 0;
  let membersWithInterests = 0;
  let sharedMembers = 0;
  for (const member of input.members) {
    if (!member.userId || seen.has(member.userId)
      || member.status !== 'active') continue;
    seen.add(member.userId);
    activeMembers += 1;
    if (!member.mine && member.visibility === 'private') continue;
    const declared = [...new Map(
      (member.interests ?? [])
        .map((interest): [string, string] =>
          [norm(interest), interest.trim()])
        .filter(([key]) => key !== '')).entries()];
    if (declared.length === 0) continue;
    membersWithInterests += 1;
    const shares = declared.some(([key]) => mine.has(key));
    if (!member.mine && shares) sharedMembers += 1;
    const joined = member.joinedAt ? timeOf(member.joinedAt) : NaN;
    const isNew = inPastWindow(joined, now, 30);
    for (const [key, label] of declared) {
      const entry = byInterest.get(key) ?? {
        interest: label, members: 0, managers: 0,
        new30d: 0, sharedWithMe: 0,
      };
      entry.members += 1;
      if (member.role === 'host' || member.role === 'moderator') {
        entry.managers += 1;
      }
      if (isNew) entry.new30d += 1;
      if (!member.mine && mine.has(key)) entry.sharedWithMe += 1;
      byInterest.set(key, entry);
    }
  }
  const rows = [...byInterest.entries()]
    .map(([key, entry]): GroupInterestRankRow => ({
      interest: entry.interest,
      members: entry.members,
      sharePercent: membersWithInterests === 0 ? 0
        : Math.round((entry.members / membersWithInterests) * 100),
      managers: entry.managers,
      new30d: entry.new30d,
      sharedWithMe: entry.sharedWithMe,
      pairs: (entry.members * (entry.members - 1)) / 2,
      mine: mine.has(key),
    }))
    .sort((a, b) => b.members - a.members
      || b.sharedWithMe - a.sharedWithMe
      || a.interest.localeCompare(b.interest))
    .slice(0, 5);
  return {
    rows,
    activeMembers,
    membersWithInterests,
    kinds: byInterest.size,
    sharedMembers,
    quiet: membersWithInterests === 0,
  };
}

// --- 5. Challenge check-in photo trend --------------------------------

export type CheckinPhotoTrend = {
  weeks: { label: string; photos: number; checkins: number }[];
  photos28d: number;
  photosPrior28d: number;
  checkins28d: number;
  sharePercent: number;
  authors28d: number;
  myPhotos28d: number;
  direction: 'up' | 'down' | 'flat' | 'new';
  quiet: boolean;
};

export function summarizeCheckinPhotoTrend(input: {
  checkins: {
    id: string; userId: string; photoUrl: string | null;
    createdAt: string; mine: boolean; reviewStatus: string;
  }[];
  now?: Date;
}): CheckinPhotoTrend {
  const now = input.now ?? new Date();
  const weeks = [3, 2, 1, 0].map((weeksAgo) => ({
    label: weeksAgo === 0 ? 'thisWeek' : `weeksAgo${weeksAgo}`,
    photos: 0,
    checkins: 0,
  }));
  const seen = new Set<string>();
  const authors = new Set<string>();
  let photos28d = 0;
  let photosPrior28d = 0;
  let checkins28d = 0;
  let myPhotos28d = 0;
  for (const checkin of input.checkins) {
    if (!checkin.id || seen.has(checkin.id)
      || checkin.reviewStatus === 'rejected') continue;
    seen.add(checkin.id);
    const time = timeOf(checkin.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    const ageDays = (now.getTime() - time) / DAY_MS;
    if (ageDays >= 56) continue;
    const hasPhoto = !!checkin.photoUrl;
    if (ageDays < 28) {
      checkins28d += 1;
      const bucket = weeks[3 - Math.floor(ageDays / 7)];
      bucket.checkins += 1;
      if (hasPhoto) {
        photos28d += 1;
        bucket.photos += 1;
        if (checkin.userId) authors.add(checkin.userId);
        if (checkin.mine) myPhotos28d += 1;
      }
    } else if (hasPhoto) {
      photosPrior28d += 1;
    }
  }
  return {
    weeks,
    photos28d,
    photosPrior28d,
    checkins28d,
    sharePercent: checkins28d === 0 ? 0
      : Math.round((photos28d / checkins28d) * 100),
    authors28d: authors.size,
    myPhotos28d,
    direction: photosPrior28d === 0 && photos28d > 0 ? 'new'
      : photos28d > photosPrior28d ? 'up'
        : photos28d < photosPrior28d ? 'down' : 'flat',
    quiet: photos28d === 0 && photosPrior28d === 0,
  };
}

// --- 6. My comment week ------------------------------------------------

export type MyCommentWeek = {
  weeks: { label: string; comments: number; replies: number }[];
  comments7d: number;
  commentsPrior7d: number;
  replies7d: number;
  posts7d: number;
  activeDays7d: number;
  averageLength7d: number;
  busiestWeekday: number | null;
  quiet: boolean;
};

export function summarizeMyCommentWeek(input: {
  comments: {
    id: string; postId: string; parentId: string | null;
    body: string; createdAt: string;
  }[] | null;
  now?: Date;
}): MyCommentWeek {
  const empty: MyCommentWeek = {
    weeks: [3, 2, 1, 0].map((weeksAgo) => ({
      label: weeksAgo === 0 ? 'thisWeek' : `weeksAgo${weeksAgo}`,
      comments: 0, replies: 0,
    })),
    comments7d: 0, commentsPrior7d: 0, replies7d: 0, posts7d: 0,
    activeDays7d: 0, averageLength7d: 0, busiestWeekday: null,
    quiet: true,
  };
  if (input.comments === null) return empty;
  const now = input.now ?? new Date();
  const weeks = empty.weeks.map((week) => ({ ...week }));
  const seen = new Set<string>();
  const posts = new Set<string>();
  const days = new Set<string>();
  const weekdayCounts = new Array<number>(7).fill(0);
  let comments7d = 0;
  let commentsPrior7d = 0;
  let replies7d = 0;
  let lengthSum = 0;
  for (const comment of input.comments) {
    if (!comment.id || seen.has(comment.id)) continue;
    seen.add(comment.id);
    const time = timeOf(comment.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    const ageDays = (now.getTime() - time) / DAY_MS;
    if (ageDays >= 28) continue;
    const bucket = weeks[3 - Math.floor(ageDays / 7)];
    bucket.comments += 1;
    if (comment.parentId) bucket.replies += 1;
    if (ageDays < 7) {
      comments7d += 1;
      if (comment.parentId) replies7d += 1;
      if (comment.postId) posts.add(comment.postId);
      const date = new Date(time);
      days.add(`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`);
      weekdayCounts[date.getDay()] += 1;
      lengthSum += comment.body.trim().length;
    } else if (ageDays < 14) {
      commentsPrior7d += 1;
    }
  }
  const busiest = Math.max(...weekdayCounts);
  return {
    weeks,
    comments7d,
    commentsPrior7d,
    replies7d,
    posts7d: posts.size,
    activeDays7d: days.size,
    averageLength7d: comments7d === 0 ? 0
      : Math.round(lengthSum / comments7d),
    busiestWeekday: busiest === 0 ? null
      : weekdayCounts.indexOf(busiest),
    quiet: weeks.every((week) => week.comments === 0),
  };
}

// --- Admin aggregates -------------------------------------------------

export type Batch73AdminMetrics = {
  commentAuthorComments30d: number | null;
  commentAuthorAuthors30d: number | null;
  commentAuthorPosts30d: number | null;
  meetupRegionTrendNext28d: number | null;
  meetupRegionTrendFollowing28d: number | null;
  meetupRegionTrendKinds56d: number | null;
  reviewRegionReviews90d: number | null;
  reviewRegionKnownAuthors90d: number | null;
  reviewRegionKinds90d: number | null;
  groupInterestRankMembers: number | null;
  groupInterestRankKinds: number | null;
  groupInterestRankGroups: number | null;
  checkinPhotoTrend28d: number | null;
  checkinPhotoTrendPrior28d: number | null;
  checkinPhotoTrendAuthors28d: number | null;
  myCommentWeekComments7d: number | null;
  myCommentWeekMembers7d: number | null;
  myCommentWeekPosts7d: number | null;
};

export const BATCH73_ADMIN_UNAVAILABLE: Batch73AdminMetrics = {
  commentAuthorComments30d: null,
  commentAuthorAuthors30d: null,
  commentAuthorPosts30d: null,
  meetupRegionTrendNext28d: null,
  meetupRegionTrendFollowing28d: null,
  meetupRegionTrendKinds56d: null,
  reviewRegionReviews90d: null,
  reviewRegionKnownAuthors90d: null,
  reviewRegionKinds90d: null,
  groupInterestRankMembers: null,
  groupInterestRankKinds: null,
  groupInterestRankGroups: null,
  checkinPhotoTrend28d: null,
  checkinPhotoTrendPrior28d: null,
  checkinPhotoTrendAuthors28d: null,
  myCommentWeekComments7d: null,
  myCommentWeekMembers7d: null,
  myCommentWeekPosts7d: null,
};

export function summarizeBatch73AdminMetrics(input: {
  comments: {
    id: string; postId: string; userId: string;
    parentId: string | null; createdAt: string;
  }[] | null;
  events: {
    id: string; location: string | null;
    startsAt: string; seed: boolean;
  }[] | null;
  eventLocationKnown: boolean;
  reviews: {
    id: string; eventId: string; userId: string; createdAt: string;
  }[] | null;
  profiles: {
    id: string; city: string; visibility: string | null;
    interests: string[];
  }[] | null;
  profileInterestsKnown: boolean;
  members: {
    communityId: string; userId: string; status: string;
  }[] | null;
  checkins: {
    id: string; userId: string; hasPhoto: boolean;
    createdAt: string; reviewStatus: string;
  }[] | null;
  checkinPhotoKnown: boolean;
  now?: Date;
}): Batch73AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch73AdminMetrics = { ...BATCH73_ADMIN_UNAVAILABLE };

  if (input.comments !== null) {
    const seen = new Set<string>();
    const authors30 = new Set<string>();
    const posts30 = new Set<string>();
    const members7 = new Set<string>();
    const posts7 = new Set<string>();
    let comments30 = 0;
    let comments7 = 0;
    for (const comment of input.comments) {
      if (!comment.id || seen.has(comment.id) || !comment.userId) continue;
      seen.add(comment.id);
      const time = timeOf(comment.createdAt);
      if (inPastWindow(time, now, 30)) {
        comments30 += 1;
        authors30.add(comment.userId);
        if (comment.postId) posts30.add(comment.postId);
      }
      if (inPastWindow(time, now, 7)) {
        comments7 += 1;
        members7.add(comment.userId);
        if (comment.postId) posts7.add(comment.postId);
      }
    }
    metrics.commentAuthorComments30d = comments30;
    metrics.commentAuthorAuthors30d = authors30.size;
    metrics.commentAuthorPosts30d = posts30.size;
    metrics.myCommentWeekComments7d = comments7;
    metrics.myCommentWeekMembers7d = members7.size;
    metrics.myCommentWeekPosts7d = posts7.size;
  }

  const seedEvents = new Set<string>();
  if (input.events !== null) {
    const seen = new Set<string>();
    const kinds = new Set<string>();
    let next28 = 0;
    let following28 = 0;
    for (const event of input.events) {
      if (!event.id || seen.has(event.id)) continue;
      seen.add(event.id);
      if (event.seed) {
        seedEvents.add(event.id);
        continue;
      }
      const time = timeOf(event.startsAt);
      if (!Number.isFinite(time) || time < now.getTime()
        || time >= now.getTime() + 56 * DAY_MS) continue;
      if (time < now.getTime() + 28 * DAY_MS) next28 += 1;
      else following28 += 1;
      const region = regionOfLocation(event.location);
      if (region) kinds.add(region);
    }
    if (input.eventLocationKnown) {
      metrics.meetupRegionTrendNext28d = next28;
      metrics.meetupRegionTrendFollowing28d = following28;
      metrics.meetupRegionTrendKinds56d = kinds.size;
    }
  }

  const cityById = new Map<string, string>();
  const interestsById = new Map<string, string[]>();
  if (input.profiles !== null) {
    const seenProfiles = new Set<string>();
    for (const profile of input.profiles) {
      if (!profile.id || seenProfiles.has(profile.id)) continue;
      seenProfiles.add(profile.id);
      if (profile.visibility === 'private') continue;
      const city = norm(profile.city);
      if (city) cityById.set(profile.id, city);
      const interests = [...new Set(
        profile.interests.map(norm).filter(Boolean))];
      if (interests.length > 0) interestsById.set(profile.id, interests);
    }
  }

  if (input.reviews !== null && input.events !== null
    && input.profiles !== null) {
    const seen = new Set<string>();
    const knownAuthors = new Set<string>();
    const kinds = new Set<string>();
    let reviews90 = 0;
    for (const review of input.reviews) {
      if (!review.id || seen.has(review.id) || !review.userId
        || seedEvents.has(review.eventId)) continue;
      seen.add(review.id);
      if (!inPastWindow(timeOf(review.createdAt), now, 90)) continue;
      reviews90 += 1;
      const city = cityById.get(review.userId);
      if (city) {
        knownAuthors.add(review.userId);
        kinds.add(city);
      }
    }
    metrics.reviewRegionReviews90d = reviews90;
    metrics.reviewRegionKnownAuthors90d = knownAuthors.size;
    metrics.reviewRegionKinds90d = kinds.size;
  }

  if (input.members !== null && input.profiles !== null
    && input.profileInterestsKnown) {
    const seen = new Set<string>();
    const members = new Set<string>();
    const kinds = new Set<string>();
    const groups = new Set<string>();
    for (const member of input.members) {
      if (!member.userId || member.status !== 'active') continue;
      const key = `${member.communityId}:${member.userId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const interests = interestsById.get(member.userId);
      if (!interests) continue;
      members.add(member.userId);
      if (member.communityId) groups.add(member.communityId);
      for (const interest of interests) kinds.add(interest);
    }
    metrics.groupInterestRankMembers = members.size;
    metrics.groupInterestRankKinds = kinds.size;
    metrics.groupInterestRankGroups = groups.size;
  }

  if (input.checkins !== null && input.checkinPhotoKnown) {
    const seen = new Set<string>();
    const authors = new Set<string>();
    let photos28 = 0;
    let photosPrior28 = 0;
    for (const checkin of input.checkins) {
      if (!checkin.id || seen.has(checkin.id) || !checkin.hasPhoto
        || checkin.reviewStatus === 'rejected') continue;
      seen.add(checkin.id);
      const time = timeOf(checkin.createdAt);
      if (inPastWindow(time, now, 28)) {
        photos28 += 1;
        if (checkin.userId) authors.add(checkin.userId);
      } else if (Number.isFinite(time)
        && time >= now.getTime() - 56 * DAY_MS
        && time < now.getTime() - 28 * DAY_MS) {
        photosPrior28 += 1;
      }
    }
    metrics.checkinPhotoTrend28d = photos28;
    metrics.checkinPhotoTrendPrior28d = photosPrior28;
    metrics.checkinPhotoTrendAuthors28d = authors.size;
  }

  return metrics;
}
