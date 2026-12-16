import { latestRules } from './batch31Tools';

/**
 * Batch unit 55 pure logic, six units in one PR, no migration:
 * 1. Feed photo-post collection: photo posts among the loaded
 *    feed rows, their share, authors, topics and the most
 *    reacted rows. Samples and scheduled posts never count.
 * 2. Explore weekly challenges: challenges that start, end or
 *    run inside the next seven days, from the explore rows
 *    already loaded. Seeds never count.
 * 3. Meetup attendee review trust: how many reviewers are on
 *    the going list, coverage of attendees, written share and
 *    rating spread. It never claims a review is verified
 *    beyond that match.
 * 4. Group rules consent guide: the latest #MOARules post and
 *    a device-only acknowledgement. When the rules are
 *    reposted the acknowledgement no longer matches, so the
 *    member is asked to read them again. Nothing is recorded
 *    on the server and nothing is blocked.
 * 5. My follower activity summary: new followers, mutual
 *    follows and follower posts this week versus last week,
 *    from the follows rows and the loaded home posts.
 * 6. Compose photo guide: a checklist over the photos picked
 *    for the draft (cover, caption, topics, variety, place
 *    tag) plus size and edit counts. Device-only guidance;
 *    it never edits or uploads anything by itself.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Bodies, names and device
 * acknowledgements are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function within(value: string, since: number, now: Date): boolean {
  const time = timeOf(value);
  return Number.isFinite(time) && time >= since && time <= now.getTime();
}

function dayNumber(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const time = Date.UTC(
    Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isFinite(time) ? Math.floor(time / DAY_MS) : null;
}

function todayKeyOf(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// --- 1. Feed photo-post collection -----------------------------------

export type PhotoPostRow = {
  id: string;
  authorName: string;
  snippet: string;
  imageCount: number;
  reactions: number;
  topics: string[];
  createdAt: string;
  mine: boolean;
};

export type PhotoPostCollection = {
  photoPosts: number;
  /** Photo share of all real loaded posts, 0-100. */
  sharePercent: number;
  photosTotal: number;
  authors: number;
  recent7d: number;
  reactions: number;
  multiPhotoPosts: number;
  topTopics: { topic: string; count: number }[];
  /** Most reacted first, at most 4. */
  rows: PhotoPostRow[];
  quiet: boolean;
};

export function summarizePhotoPostCollection(input: {
  posts: {
    id: string; authorId: string; displayName: string;
    username: string; body: string; createdAt: string;
    likeCount: number; commentCount: number; topics: string[];
    imageCount: number; mine: boolean;
    sample?: boolean; scheduledAt?: string | null;
  }[];
  now?: Date;
}): PhotoPostCollection {
  const now = input.now ?? new Date();
  const since7d = now.getTime() - 7 * DAY_MS;
  const real = input.posts.filter((post) => !post.sample
    && !post.scheduledAt
    && Number.isFinite(timeOf(post.createdAt))
    && timeOf(post.createdAt) <= now.getTime());
  const photoPosts = real.filter((post) => post.imageCount > 0);
  const topicCounts = new Map<string, number>();
  for (const post of photoPosts) {
    for (const topic of new Set(post.topics.filter(Boolean))) {
      topicCounts.set(topic, (topicCounts.get(topic) ?? 0) + 1);
    }
  }
  const reactionsOf = (post: (typeof photoPosts)[number]) => (
    Math.max(0, post.likeCount) + Math.max(0, post.commentCount));
  return {
    photoPosts: photoPosts.length,
    sharePercent: real.length === 0
      ? 0
      : Math.round((photoPosts.length / real.length) * 100),
    photosTotal: photoPosts.reduce(
      (sum, post) => sum + post.imageCount, 0),
    authors: new Set(photoPosts.map((post) => post.authorId)
      .filter(Boolean)).size,
    recent7d: photoPosts.filter(
      (post) => within(post.createdAt, since7d, now)).length,
    reactions: photoPosts.reduce(
      (sum, post) => sum + reactionsOf(post), 0),
    multiPhotoPosts: photoPosts.filter(
      (post) => post.imageCount > 1).length,
    topTopics: [...topicCounts.entries()]
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count
        || a.topic.localeCompare(b.topic))
      .slice(0, 3),
    rows: [...photoPosts]
      .sort((a, b) => reactionsOf(b) - reactionsOf(a)
        || b.createdAt.localeCompare(a.createdAt))
      .slice(0, 4)
      .map((post) => ({
        id: post.id,
        authorName: post.displayName || post.username,
        snippet: post.body.trim().split('\n')[0].slice(0, 80),
        imageCount: post.imageCount,
        reactions: reactionsOf(post),
        topics: post.topics.filter(Boolean).slice(0, 3),
        createdAt: post.createdAt,
        mine: post.mine,
      })),
    quiet: photoPosts.length === 0,
  };
}

// --- 2. Explore weekly challenges ------------------------------------

export type WeeklyChallengeKind = 'starting' | 'ending' | 'active';

export type WeeklyChallengeRow = {
  id: string;
  title: string;
  topic: string;
  kind: WeeklyChallengeKind;
  startsOn: string;
  endsOn: string;
  startsInDays: number;
  endsInDays: number;
  totalDays: number;
  participantCount: number;
  joined: boolean;
  mine: boolean;
};

export type WeeklyChallenges = {
  starting7d: number;
  ending7d: number;
  activeNow: number;
  overlapping: number;
  joined: number;
  participantsTotal: number;
  topics: number;
  /** Soonest start/end first, at most 4. */
  rows: WeeklyChallengeRow[];
  quiet: boolean;
};

export function summarizeWeeklyChallenges(input: {
  challenges: {
    id: string; title: string; topic: string;
    startsOn: string; endsOn: string; totalDays: number;
    participantCount: number; joined: boolean; mine: boolean;
    seed?: boolean;
  }[];
  today: string;
}): WeeklyChallenges {
  const today = dayNumber(input.today);
  const rows: WeeklyChallengeRow[] = [];
  if (today !== null) {
    for (const challenge of input.challenges) {
      if (challenge.seed) continue;
      const start = dayNumber(challenge.startsOn);
      const end = dayNumber(challenge.endsOn);
      if (start === null || end === null || end < start) continue;
      if (end < today || start > today + 6) continue;
      const kind: WeeklyChallengeKind = start > today
        ? 'starting'
        : end <= today + 6 ? 'ending' : 'active';
      rows.push({
        id: challenge.id,
        title: challenge.title,
        topic: challenge.topic,
        kind,
        startsOn: challenge.startsOn,
        endsOn: challenge.endsOn,
        startsInDays: start - today,
        endsInDays: end - today,
        totalDays: challenge.totalDays,
        participantCount: Math.max(0, challenge.participantCount),
        joined: challenge.joined,
        mine: challenge.mine,
      });
    }
  }
  rows.sort((a, b) => {
    const aWhen = a.kind === 'starting' ? a.startsInDays : a.endsInDays;
    const bWhen = b.kind === 'starting' ? b.startsInDays : b.endsInDays;
    return aWhen - bWhen
      || b.participantCount - a.participantCount
      || a.title.localeCompare(b.title);
  });
  return {
    starting7d: rows.filter((row) => row.kind === 'starting').length,
    ending7d: rows.filter((row) => row.kind === 'ending').length,
    activeNow: rows.filter((row) => row.kind !== 'starting').length,
    overlapping: rows.length,
    joined: rows.filter((row) => row.joined || row.mine).length,
    participantsTotal: rows.reduce(
      (sum, row) => sum + row.participantCount, 0),
    topics: new Set(rows.map((row) => row.topic).filter(Boolean)).size,
    rows: rows.slice(0, 4),
    quiet: rows.length === 0,
  };
}

// --- 3. Meetup attendee review trust ---------------------------------

export type ReviewTrustLevel = 'none' | 'early' | 'growing' | 'strong';

export type AttendeeReviewTrust = {
  attendees: number;
  reviews: number;
  reviewers: number;
  /** Reviewers who are also on the going list. */
  attendeeReviewers: number;
  /** Attendee reviewers as a share of attendees, 0-100. */
  coveragePercent: number;
  /** Reviews whose author is not on the going list. */
  unmatchedReviews: number;
  writtenPercent: number;
  positivePercent: number;
  average: number | null;
  /** Highest minus lowest rating, null with no reviews. */
  ratingSpread: number | null;
  recent30d: number;
  level: ReviewTrustLevel;
  quiet: boolean;
};

export function summarizeAttendeeReviewTrust(input: {
  reviews: {
    userId: string; rating: number; body: string; createdAt: string;
  }[];
  attendeeIds: string[];
  now?: Date;
}): AttendeeReviewTrust {
  const now = input.now ?? new Date();
  const since30d = now.getTime() - 30 * DAY_MS;
  const attendeeIds = new Set(input.attendeeIds.filter(Boolean));
  const reviews = input.reviews.filter(
    (review) => review.rating >= 1 && review.rating <= 5);
  const reviewerIds = new Set(reviews.map((review) => review.userId)
    .filter(Boolean));
  const attendeeReviewers = [...reviewerIds]
    .filter((id) => attendeeIds.has(id)).length;
  const coveragePercent = attendeeIds.size === 0
    ? 0
    : Math.round((attendeeReviewers / attendeeIds.size) * 100);
  const ratings = reviews.map((review) => review.rating);
  const level: ReviewTrustLevel = reviews.length === 0
    ? 'none'
    : reviewerIds.size >= 5 && coveragePercent >= 50
      ? 'strong'
      : reviewerIds.size >= 3 || coveragePercent >= 30
        ? 'growing'
        : 'early';
  return {
    attendees: attendeeIds.size,
    reviews: reviews.length,
    reviewers: reviewerIds.size,
    attendeeReviewers,
    coveragePercent,
    unmatchedReviews: reviews.filter(
      (review) => !attendeeIds.has(review.userId)).length,
    writtenPercent: reviews.length === 0
      ? 0
      : Math.round((reviews.filter(
        (review) => review.body.trim().length > 0).length
        / reviews.length) * 100),
    positivePercent: reviews.length === 0
      ? 0
      : Math.round((reviews.filter(
        (review) => review.rating >= 4).length
        / reviews.length) * 100),
    average: reviews.length === 0
      ? null
      : ratings.reduce((sum, rating) => sum + rating, 0)
        / reviews.length,
    ratingSpread: reviews.length === 0
      ? null
      : Math.max(...ratings) - Math.min(...ratings),
    recent30d: reviews.filter(
      (review) => within(review.createdAt, since30d, now)).length,
    level,
    quiet: reviews.length === 0,
  };
}

// --- 4. Group rules consent guide ------------------------------------

export type RulesConsentState = 'noRules' | 'pending' | 'acked' | 'updated';

export type RulesConsent = {
  state: RulesConsentState;
  lineCount: number;
  postedAt: string | null;
  /** Whole days since the rules were posted, null without rules. */
  ageDays: number | null;
  /** The postedAt this device acknowledged, if any. */
  ackedPostedAt: string | null;
};

export function rulesAckKey(groupId: string): string {
  return `moa:rules-ack:${groupId}`;
}

export function summarizeRulesConsent(input: {
  announcements: { body: string; createdAt: string }[] | null;
  ackedPostedAt: string | null;
  now?: Date;
}): RulesConsent {
  const now = input.now ?? new Date();
  const latest = latestRules(input.announcements);
  if (!latest) {
    return {
      state: 'noRules',
      lineCount: 0,
      postedAt: null,
      ageDays: null,
      ackedPostedAt: input.ackedPostedAt,
    };
  }
  const postedTime = timeOf(latest.postedAt);
  return {
    state: input.ackedPostedAt === latest.postedAt
      ? 'acked'
      : input.ackedPostedAt ? 'updated' : 'pending',
    lineCount: latest.lines.length,
    postedAt: latest.postedAt,
    ageDays: Number.isFinite(postedTime)
      ? Math.max(0, Math.floor((now.getTime() - postedTime) / DAY_MS))
      : null,
    ackedPostedAt: input.ackedPostedAt,
  };
}

// --- 5. My follower activity summary ---------------------------------

export type FollowerActivityRow = {
  userId: string;
  displayName: string;
  posts7d: number;
  reactions7d: number;
  mutual: boolean;
};

export type FollowerActivitySummary = {
  followers: number;
  newFollowers7d: number;
  newFollowers30d: number;
  pendingRequests: number;
  mutual: number;
  /** Mutual share of active followers, 0-100. */
  mutualPercent: number;
  followerPosts7d: number;
  followerPostsPrev7d: number;
  activeFollowers7d: number;
  quietFollowers: number;
  reactions7d: number;
  topTopics: { topic: string; count: number }[];
  rows: FollowerActivityRow[];
  quiet: boolean;
};

export function summarizeFollowerActivitySummary(input: {
  followers: { userId: string; createdAt: string; status: string }[];
  followingIds: string[];
  posts: {
    authorId: string; displayName: string; username: string;
    createdAt: string; likeCount: number; commentCount: number;
    topics: string[]; sample?: boolean;
  }[];
  myUserId: string | null;
  now?: Date;
}): FollowerActivitySummary {
  const now = input.now ?? new Date();
  const since7d = now.getTime() - 7 * DAY_MS;
  const since14d = now.getTime() - 14 * DAY_MS;
  const since30d = now.getTime() - 30 * DAY_MS;
  const active = input.followers.filter(
    (follower) => follower.status === 'active'
      && follower.userId && follower.userId !== input.myUserId);
  const followerIds = new Set(active.map((follower) => follower.userId));
  const followingIds = new Set(input.followingIds.filter(Boolean));
  const mutualIds = [...followerIds]
    .filter((id) => followingIds.has(id));
  const followerPosts = input.posts.filter(
    (post) => !post.sample && followerIds.has(post.authorId));
  const posts7d = followerPosts.filter(
    (post) => within(post.createdAt, since7d, now));
  const postsPrev7d = followerPosts.filter((post) => {
    const time = timeOf(post.createdAt);
    return Number.isFinite(time) && time >= since14d && time < since7d;
  });
  const reactionsOf = (post: (typeof posts7d)[number]) => (
    Math.max(0, post.likeCount) + Math.max(0, post.commentCount));
  const topicCounts = new Map<string, number>();
  const rows = new Map<string, FollowerActivityRow>();
  for (const post of posts7d) {
    for (const topic of new Set(post.topics.filter(Boolean))) {
      topicCounts.set(topic, (topicCounts.get(topic) ?? 0) + 1);
    }
    let row = rows.get(post.authorId);
    if (!row) {
      row = {
        userId: post.authorId,
        displayName: post.displayName || post.username,
        posts7d: 0,
        reactions7d: 0,
        mutual: followingIds.has(post.authorId),
      };
      rows.set(post.authorId, row);
    }
    row.posts7d += 1;
    row.reactions7d += reactionsOf(post);
  }
  const activeFollowers7d = rows.size;
  return {
    followers: followerIds.size,
    newFollowers7d: active.filter(
      (follower) => within(follower.createdAt, since7d, now)).length,
    newFollowers30d: active.filter(
      (follower) => within(follower.createdAt, since30d, now)).length,
    pendingRequests: input.followers.filter(
      (follower) => follower.status === 'pending').length,
    mutual: mutualIds.length,
    mutualPercent: followerIds.size === 0
      ? 0
      : Math.round((mutualIds.length / followerIds.size) * 100),
    followerPosts7d: posts7d.length,
    followerPostsPrev7d: postsPrev7d.length,
    activeFollowers7d,
    quietFollowers: Math.max(0, followerIds.size - activeFollowers7d),
    reactions7d: posts7d.reduce(
      (sum, post) => sum + reactionsOf(post), 0),
    topTopics: [...topicCounts.entries()]
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count
        || a.topic.localeCompare(b.topic))
      .slice(0, 3),
    rows: [...rows.values()]
      .sort((a, b) => b.posts7d - a.posts7d
        || b.reactions7d - a.reactions7d
        || a.displayName.localeCompare(b.displayName))
      .slice(0, 3),
    quiet: followerIds.size === 0,
  };
}

// --- 6. Compose photo guide ------------------------------------------

export type ComposePhotoCheckKey =
  'cover' | 'caption' | 'topics' | 'variety' | 'location';

export type ComposePhotoGuide = {
  count: number;
  remaining: number;
  totalSizeMb: number;
  editedCount: number;
  croppedCount: number;
  rotatedCount: number;
  mixedCrops: boolean;
  checks: { key: ComposePhotoCheckKey; done: boolean }[];
  /** Done share of the checklist, 0-100; 0 with no photos. */
  scorePercent: number;
  level: 'none' | 'starting' | 'good' | 'ready';
};

export function summarizeComposePhotoGuide(input: {
  photos: { sizeBytes: number; rotation: number; crop: string }[];
  draftLength: number;
  topicCount: number;
  hasLocation: boolean;
  maxPhotos: number;
}): ComposePhotoGuide {
  const count = input.photos.length;
  const crops = new Set(input.photos.map((photo) => photo.crop));
  const checks: ComposePhotoGuide['checks'] = [
    { key: 'cover', done: count > 0 },
    { key: 'caption', done: input.draftLength >= 20 },
    { key: 'topics', done: input.topicCount > 0 },
    { key: 'variety', done: count >= 2 },
    { key: 'location', done: input.hasLocation },
  ];
  const doneCount = checks.filter((check) => check.done).length;
  const scorePercent = count === 0
    ? 0
    : Math.round((doneCount / checks.length) * 100);
  return {
    count,
    remaining: Math.max(0, input.maxPhotos - count),
    totalSizeMb: Math.round(
      (input.photos.reduce(
        (sum, photo) => sum + Math.max(0, photo.sizeBytes), 0)
        / (1024 * 1024)) * 10) / 10,
    editedCount: input.photos.filter(
      (photo) => photo.rotation !== 0 || photo.crop !== 'original').length,
    croppedCount: input.photos.filter(
      (photo) => photo.crop !== 'original').length,
    rotatedCount: input.photos.filter(
      (photo) => photo.rotation !== 0).length,
    mixedCrops: crops.size > 1,
    checks,
    scorePercent,
    level: count === 0
      ? 'none'
      : scorePercent >= 80 ? 'ready'
        : scorePercent >= 60 ? 'good' : 'starting',
  };
}

// --- Admin aggregates ------------------------------------------------

export type Batch55AdminMetrics = {
  photoCollectionPosts7d: number | null;
  photoCollectionAuthors7d: number | null;
  photoCollectionImages7d: number | null;
  weeklyChallengesStarting7d: number | null;
  weeklyChallengesEnding7d: number | null;
  weeklyChallengeParticipants: number | null;
  reviewTrustReviews90d: number | null;
  reviewTrustAttendeeMatched90d: number | null;
  reviewTrustEvents90d: number | null;
  rulesConsentAnnouncements90d: number | null;
  rulesGroups90d: number | null;
  rulesAnnouncements30d: number | null;
  followerNew7d: number | null;
  followerMutualPairs: number | null;
  followerSummaryActiveAuthors7d: number | null;
  composePhotoPosts30d: number | null;
  composeMultiPhotoPosts30d: number | null;
  composePhotoAuthors30d: number | null;
};

export const BATCH55_ADMIN_UNAVAILABLE: Batch55AdminMetrics = {
  photoCollectionPosts7d: null,
  photoCollectionAuthors7d: null,
  photoCollectionImages7d: null,
  weeklyChallengesStarting7d: null,
  weeklyChallengesEnding7d: null,
  weeklyChallengeParticipants: null,
  reviewTrustReviews90d: null,
  reviewTrustAttendeeMatched90d: null,
  reviewTrustEvents90d: null,
  rulesConsentAnnouncements90d: null,
  rulesGroups90d: null,
  rulesAnnouncements30d: null,
  followerNew7d: null,
  followerMutualPairs: null,
  followerSummaryActiveAuthors7d: null,
  composePhotoPosts30d: null,
  composeMultiPhotoPosts30d: null,
  composePhotoAuthors30d: null,
};

export function summarizeBatch55AdminMetrics(input: {
  posts: { id: string; userId: string; createdAt: string }[] | null;
  media: {
    postId: string; userId: string; mediaType: string;
    createdAt: string;
  }[] | null;
  challenges: {
    id: string; startsOn: string; endsOn: string; seed?: boolean;
  }[] | null;
  participants: { challengeId: string; userId: string }[] | null;
  reviews: {
    eventId: string; userId: string; createdAt: string;
  }[] | null;
  rsvps: { eventId: string; userId: string; status: string }[] | null;
  rulesPosts: { communityId: string; createdAt: string }[] | null;
  follows: {
    followerId: string; followedId: string; createdAt: string;
    /** Null when the status column was unavailable. */
    status: string | null;
  }[] | null;
  now?: Date;
}): Batch55AdminMetrics {
  const now = input.now ?? new Date();
  const since7d = now.getTime() - 7 * DAY_MS;
  const since30d = now.getTime() - 30 * DAY_MS;
  const since90d = now.getTime() - 90 * DAY_MS;

  let photoCollectionPosts7d: number | null = null;
  let photoCollectionAuthors7d: number | null = null;
  let photoCollectionImages7d: number | null = null;
  let composePhotoPosts30d: number | null = null;
  let composeMultiPhotoPosts30d: number | null = null;
  let composePhotoAuthors30d: number | null = null;
  if (input.media) {
    const images = input.media.filter(
      (row) => row.mediaType === 'image');
    const images7d = images.filter(
      (row) => within(row.createdAt, since7d, now));
    photoCollectionPosts7d = new Set(
      images7d.map((row) => row.postId).filter(Boolean)).size;
    photoCollectionAuthors7d = new Set(
      images7d.map((row) => row.userId).filter(Boolean)).size;
    photoCollectionImages7d = images7d.length;
    const images30d = images.filter(
      (row) => within(row.createdAt, since30d, now));
    const perPost = new Map<string, number>();
    for (const row of images30d) {
      if (row.postId) {
        perPost.set(row.postId, (perPost.get(row.postId) ?? 0) + 1);
      }
    }
    composePhotoPosts30d = perPost.size;
    composeMultiPhotoPosts30d = [...perPost.values()]
      .filter((count) => count > 1).length;
    composePhotoAuthors30d = new Set(
      images30d.map((row) => row.userId).filter(Boolean)).size;
  }

  let weeklyChallengesStarting7d: number | null = null;
  let weeklyChallengesEnding7d: number | null = null;
  let weeklyChallengeParticipants: number | null = null;
  if (input.challenges) {
    const today = dayNumber(todayKeyOf(now)) ?? 0;
    const overlapping = input.challenges.filter((challenge) => {
      if (challenge.seed) return false;
      const start = dayNumber(challenge.startsOn);
      const end = dayNumber(challenge.endsOn);
      return start !== null && end !== null && end >= start
        && end >= today && start <= today + 6;
    });
    weeklyChallengesStarting7d = overlapping.filter((challenge) => {
      const start = dayNumber(challenge.startsOn) ?? -1;
      return start > today && start <= today + 6;
    }).length;
    weeklyChallengesEnding7d = overlapping.filter((challenge) => {
      const start = dayNumber(challenge.startsOn) ?? -1;
      const end = dayNumber(challenge.endsOn) ?? -1;
      return start <= today && end <= today + 6;
    }).length;
    if (input.participants) {
      const ids = new Set(overlapping.map((challenge) => challenge.id));
      weeklyChallengeParticipants = new Set(input.participants
        .filter((row) => ids.has(row.challengeId))
        .map((row) => `${row.challengeId}:${row.userId}`)).size;
    }
  }

  let reviewTrustReviews90d: number | null = null;
  let reviewTrustAttendeeMatched90d: number | null = null;
  let reviewTrustEvents90d: number | null = null;
  if (input.reviews) {
    const recent = input.reviews.filter(
      (review) => within(review.createdAt, since90d, now));
    reviewTrustReviews90d = recent.length;
    reviewTrustEvents90d = new Set(
      recent.map((review) => review.eventId).filter(Boolean)).size;
    if (input.rsvps) {
      const going = new Set(input.rsvps
        .filter((rsvp) => rsvp.status === 'going')
        .map((rsvp) => `${rsvp.eventId}:${rsvp.userId}`));
      reviewTrustAttendeeMatched90d = recent.filter(
        (review) => going.has(`${review.eventId}:${review.userId}`)).length;
    }
  }

  let rulesConsentAnnouncements90d: number | null = null;
  let rulesGroups90d: number | null = null;
  let rulesAnnouncements30d: number | null = null;
  if (input.rulesPosts) {
    const recent90d = input.rulesPosts.filter(
      (post) => within(post.createdAt, since90d, now));
    rulesConsentAnnouncements90d = recent90d.length;
    rulesGroups90d = new Set(
      recent90d.map((post) => post.communityId).filter(Boolean)).size;
    rulesAnnouncements30d = input.rulesPosts.filter(
      (post) => within(post.createdAt, since30d, now)).length;
  }

  let followerNew7d: number | null = null;
  let followerMutualPairs: number | null = null;
  let followerSummaryActiveAuthors7d: number | null = null;
  if (input.follows && !input.follows.some((row) => row.status === null)) {
    const active = input.follows.filter(
      (row) => row.status === 'active' && row.followerId
        && row.followedId && row.followerId !== row.followedId);
    followerNew7d = active.filter(
      (row) => within(row.createdAt, since7d, now)).length;
    const directed = new Set(
      active.map((row) => `${row.followerId}>${row.followedId}`));
    followerMutualPairs = active.filter((row) => (
      row.followerId < row.followedId
      && directed.has(`${row.followedId}>${row.followerId}`))).length;
    if (input.posts) {
      const followedIds = new Set(active.map((row) => row.followedId));
      followerSummaryActiveAuthors7d = new Set(input.posts
        .filter((post) => within(post.createdAt, since7d, now)
          && followedIds.has(post.userId))
        .map((post) => post.userId).filter(Boolean)).size;
    }
  }

  return {
    photoCollectionPosts7d,
    photoCollectionAuthors7d,
    photoCollectionImages7d,
    weeklyChallengesStarting7d,
    weeklyChallengesEnding7d,
    weeklyChallengeParticipants,
    reviewTrustReviews90d,
    reviewTrustAttendeeMatched90d,
    reviewTrustEvents90d,
    rulesConsentAnnouncements90d,
    rulesGroups90d,
    rulesAnnouncements30d,
    followerNew7d,
    followerMutualPairs,
    followerSummaryActiveAuthors7d,
    composePhotoPosts30d,
    composeMultiPhotoPosts30d,
    composePhotoAuthors30d,
  };
}
