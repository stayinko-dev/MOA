/**
 * Batch unit 64 pure logic, six units in one PR, no migration:
 * 1. Home this-month activity: real posts this calendar month
 *    against last month, from the posts home already loaded.
 *    Samples and scheduled posts never count.
 * 2. Explore challenges by category: open and upcoming real
 *    challenges grouped by declared topic. Seeds never count.
 * 3. Meetup attendee follow picks: fellow attendees I do not
 *    follow yet, shared interests first. Following state comes
 *    from my own follows; nobody is auto-followed.
 * 4. Group board questions: question-category board posts,
 *    newest first. Announcements never count as questions.
 * 5. Challenge photo check-in time: photo check-ins only, by
 *    local time of day. Rejected check-ins never count.
 * 6. My notification week: my notifications in the last 7 days
 *    against the 7 before, counts only. Bodies are not read.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles and bodies
 * are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function localDayOf(time: number): number {
  const date = new Date(time);
  return Math.floor(Date.UTC(
    date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}

// --- 1. Home this-month activity --------------------------------------

export type MonthActivityTopicRow = {
  topic: string;
  posts: number;
  authors: number;
  reactions: number;
  mine: boolean;
  latestPostId: string;
  latestAuthor: string;
};

export type MonthActivity = {
  rows: MonthActivityTopicRow[];
  posts: number;
  previousPosts: number;
  authors: number;
  reactions: number;
  photoPosts: number;
  activeDays: number;
  today: number;
  myPosts: number;
  quiet: boolean;
};

export function summarizeMonthActivity(input: {
  posts: {
    id: string; authorId: string; displayName: string;
    topics: string[]; createdAt: string; likeCount: number;
    commentCount: number; imageCount: number; mine: boolean;
    sample: boolean; scheduledAt?: string | null;
  }[];
  interests: string[];
  now?: Date;
}): MonthActivity {
  const now = input.now ?? new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const prevStart = new Date(
    now.getFullYear(), now.getMonth() - 1, 1).getTime();
  const today = localDayOf(now.getTime());
  const interests = new Set(input.interests.map(norm).filter(Boolean));
  type Bucket = {
    label: string; posts: number; authors: Set<string>;
    reactions: number; latestPostId: string; latestAuthor: string;
    latestTime: number;
  };
  const byTopic = new Map<string, Bucket>();
  const seen = new Set<string>();
  const authors = new Set<string>();
  const activeDays = new Set<number>();
  let posts = 0;
  let previousPosts = 0;
  let reactions = 0;
  let photoPosts = 0;
  let todayCount = 0;
  let myPosts = 0;
  for (const post of input.posts) {
    if (post.sample || !post.id || seen.has(post.id)) continue;
    seen.add(post.id);
    const time = timeOf(post.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()
      || time < prevStart) continue;
    if (post.scheduledAt
      && timeOf(post.scheduledAt) > now.getTime()) continue;
    if (time < monthStart) {
      previousPosts += 1;
      continue;
    }
    posts += 1;
    authors.add(post.authorId);
    activeDays.add(localDayOf(time));
    const postReactions = Math.max(0, post.likeCount)
      + Math.max(0, post.commentCount);
    reactions += postReactions;
    if (post.imageCount > 0) photoPosts += 1;
    if (localDayOf(time) === today) todayCount += 1;
    if (post.mine) myPosts += 1;
    const topics = [...new Map(post.topics
      .map((topic): [string, string] => [norm(topic), topic.trim()])
      .filter(([key]) => key !== '')).entries()];
    for (const [key, label] of topics) {
      const bucket = byTopic.get(key) ?? {
        label, posts: 0, authors: new Set<string>(), reactions: 0,
        latestPostId: '', latestAuthor: '', latestTime: 0,
      };
      bucket.posts += 1;
      bucket.authors.add(post.authorId);
      bucket.reactions += postReactions;
      if (time > bucket.latestTime) {
        bucket.latestTime = time;
        bucket.latestPostId = post.id;
        bucket.latestAuthor = post.displayName;
      }
      byTopic.set(key, bucket);
    }
  }
  const rows = [...byTopic.entries()]
    .map(([key, bucket]) => ({
      topic: bucket.label,
      posts: bucket.posts,
      authors: bucket.authors.size,
      reactions: bucket.reactions,
      mine: interests.has(key),
      latestPostId: bucket.latestPostId,
      latestAuthor: bucket.latestAuthor,
    }))
    .sort((a, b) => Number(b.mine) - Number(a.mine)
      || b.posts - a.posts
      || b.reactions - a.reactions
      || a.topic.localeCompare(b.topic))
    .slice(0, 4);
  return {
    rows,
    posts,
    previousPosts,
    authors: authors.size,
    reactions,
    photoPosts,
    activeDays: activeDays.size,
    today: todayCount,
    myPosts,
    quiet: posts === 0,
  };
}

// --- 2. Explore challenges by category --------------------------------

export type CategoryChallengeRow = {
  topic: string;
  challenges: number;
  active: number;
  upcoming: number;
  participants: number;
  joined: number;
  starting7d: number;
  ending7d: number;
  topChallengeId: string;
  topChallengeTitle: string;
};

export type ChallengesByCategory = {
  rows: CategoryChallengeRow[];
  challenges: number;
  categories: number;
  participants: number;
  joined: number;
  starting7d: number;
  quiet: boolean;
};

export function summarizeChallengesByCategory(input: {
  challenges: {
    id: string; title: string; topic: string; startsOn: string;
    endsOn: string; participantCount: number; joined: boolean;
    seed?: boolean;
  }[];
  now?: Date;
}): ChallengesByCategory {
  const now = input.now ?? new Date();
  const today = localDayOf(now.getTime());
  type Bucket = {
    label: string; challenges: number; active: number;
    upcoming: number; participants: number; joined: number;
    starting7d: number; ending7d: number;
    topChallengeId: string; topChallengeTitle: string;
    topParticipants: number;
  };
  const byTopic = new Map<string, Bucket>();
  let challenges = 0;
  let participants = 0;
  let joined = 0;
  let starting7d = 0;
  for (const challenge of input.challenges) {
    if (challenge.seed || !challenge.id) continue;
    const topic = challenge.topic.trim();
    if (topic === '') continue;
    const starts = localDayOf(timeOf(`${challenge.startsOn}T00:00:00`));
    const ends = localDayOf(timeOf(`${challenge.endsOn}T00:00:00`));
    if (!Number.isFinite(starts) || !Number.isFinite(ends)
      || ends < today) continue;
    const key = norm(topic);
    const bucket = byTopic.get(key) ?? {
      label: topic, challenges: 0, active: 0, upcoming: 0,
      participants: 0, joined: 0, starting7d: 0, ending7d: 0,
      topChallengeId: '', topChallengeTitle: '', topParticipants: -1,
    };
    const count = Math.max(0, challenge.participantCount);
    bucket.challenges += 1;
    if (starts <= today) bucket.active += 1;
    else bucket.upcoming += 1;
    bucket.participants += count;
    if (challenge.joined) bucket.joined += 1;
    if (starts > today && starts <= today + 7) bucket.starting7d += 1;
    if (ends >= today && ends <= today + 7) bucket.ending7d += 1;
    if (count > bucket.topParticipants) {
      bucket.topParticipants = count;
      bucket.topChallengeId = challenge.id;
      bucket.topChallengeTitle = challenge.title;
    }
    byTopic.set(key, bucket);
    challenges += 1;
    participants += count;
    if (challenge.joined) joined += 1;
    if (starts > today && starts <= today + 7) starting7d += 1;
  }
  const rows = [...byTopic.values()]
    .map(({ topParticipants: _top, ...row }) => ({
      topic: row.label,
      challenges: row.challenges,
      active: row.active,
      upcoming: row.upcoming,
      participants: row.participants,
      joined: row.joined,
      starting7d: row.starting7d,
      ending7d: row.ending7d,
      topChallengeId: row.topChallengeId,
      topChallengeTitle: row.topChallengeTitle,
    }))
    .sort((a, b) => b.participants - a.participants
      || b.challenges - a.challenges
      || a.topic.localeCompare(b.topic))
    .slice(0, 5);
  return {
    rows,
    challenges,
    categories: byTopic.size,
    participants,
    joined,
    starting7d,
    quiet: challenges === 0,
  };
}

// --- 3. Meetup attendee follow picks ----------------------------------

export type AttendeeFollowRow = {
  userId: string;
  displayName: string;
  sharedInterests: string[];
  interests: number;
};

export type AttendeeFollowPicks = {
  rows: AttendeeFollowRow[];
  attendees: number;
  alreadyFollowing: number;
  candidates: number;
  withShared: number;
  quiet: boolean;
};

export function summarizeAttendeeFollowPicks(input: {
  attendees: {
    userId: string; displayName: string; interests: string[];
  }[];
  myUserId: string | null;
  myInterests: string[];
  followingIds: string[];
}): AttendeeFollowPicks {
  const following = new Set(input.followingIds.filter(Boolean));
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  const seen = new Set<string>();
  const rows: AttendeeFollowRow[] = [];
  let attendees = 0;
  let alreadyFollowing = 0;
  for (const attendee of input.attendees) {
    if (!attendee.userId || seen.has(attendee.userId)) continue;
    seen.add(attendee.userId);
    if (attendee.userId === input.myUserId) continue;
    attendees += 1;
    if (following.has(attendee.userId)) {
      alreadyFollowing += 1;
      continue;
    }
    const interests = [...new Map(attendee.interests
      .map((interest): [string, string] =>
        [norm(interest), interest.trim()])
      .filter(([key]) => key !== '')).entries()];
    rows.push({
      userId: attendee.userId,
      displayName: attendee.displayName,
      sharedInterests: interests
        .filter(([key]) => mine.has(key))
        .map(([, label]) => label)
        .slice(0, 3),
      interests: interests.length,
    });
  }
  rows.sort((a, b) => b.sharedInterests.length - a.sharedInterests.length
    || b.interests - a.interests
    || a.displayName.localeCompare(b.displayName));
  return {
    rows: rows.slice(0, 4),
    attendees,
    alreadyFollowing,
    candidates: rows.length,
    withShared: rows.filter(
      (row) => row.sharedInterests.length > 0).length,
    quiet: rows.length === 0,
  };
}

// --- 4. Group board questions -----------------------------------------

export type BoardQuestionRow = {
  id: string;
  displayName: string;
  excerpt: string;
  createdAt: string;
  withPhoto: boolean;
  mine: boolean;
};

export type BoardQuestions = {
  rows: BoardQuestionRow[];
  questions: number;
  authors: number;
  recent7d: number;
  withPhoto: number;
  myQuestions: number;
  oldestAt: string;
  quiet: boolean;
};

export function summarizeBoardQuestions(input: {
  posts: {
    id: string; userId: string; displayName: string; body: string;
    createdAt: string; kind: string; category: string;
    photoUrl: string | null; mine: boolean;
  }[];
  now?: Date;
}): BoardQuestions {
  const now = input.now ?? new Date();
  const questions = input.posts
    .filter((post) => post.kind === 'post'
      && post.category === 'question'
      && Number.isFinite(timeOf(post.createdAt))
      && timeOf(post.createdAt) <= now.getTime())
    .sort((a, b) => timeOf(b.createdAt) - timeOf(a.createdAt));
  const rows = questions.slice(0, 4).map((post) => ({
    id: post.id,
    displayName: post.displayName,
    excerpt: post.body.trim().replace(/\s+/g, ' ').slice(0, 80),
    createdAt: post.createdAt,
    withPhoto: post.photoUrl !== null && post.photoUrl !== '',
    mine: post.mine,
  }));
  return {
    rows,
    questions: questions.length,
    authors: new Set(questions.map((post) => post.userId)).size,
    recent7d: questions.filter(
      (post) => timeOf(post.createdAt) > now.getTime() - 7 * DAY_MS).length,
    withPhoto: questions.filter(
      (post) => post.photoUrl !== null && post.photoUrl !== '').length,
    myQuestions: questions.filter((post) => post.mine).length,
    oldestAt: questions.length === 0
      ? '' : questions[questions.length - 1].createdAt,
    quiet: questions.length === 0,
  };
}

// --- 5. Challenge photo check-in time ---------------------------------

export type PhotoTimeBucket = 'morning' | 'afternoon' | 'evening' | 'night';

export type PhotoCheckinTime = {
  buckets: {
    bucket: PhotoTimeBucket; count: number; sharePercent: number;
  }[];
  photoCheckins: number;
  allCheckins: number;
  photoSharePercent: number;
  members: number;
  peak: PhotoTimeBucket | null;
  peakSharePercent: number;
  myPhotoCheckins: number;
  myPeak: PhotoTimeBucket | null;
  today: number;
  quiet: boolean;
};

const PHOTO_BUCKETS: PhotoTimeBucket[] =
  ['morning', 'afternoon', 'evening', 'night'];

function photoBucketOfHour(hour: number): PhotoTimeBucket {
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

export function summarizePhotoCheckinTime(input: {
  checkins: {
    userId: string; createdAt: string; photoUrl: string | null;
    reviewStatus?: string | null; mine?: boolean;
  }[];
  now?: Date;
}): PhotoCheckinTime {
  const now = input.now ?? new Date();
  const today = localDayOf(now.getTime());
  const counts = new Map<PhotoTimeBucket, number>(
    PHOTO_BUCKETS.map((bucket) => [bucket, 0]));
  const myCounts = new Map<PhotoTimeBucket, number>(
    PHOTO_BUCKETS.map((bucket) => [bucket, 0]));
  const members = new Set<string>();
  let photoCheckins = 0;
  let allCheckins = 0;
  let myPhotoCheckins = 0;
  let todayCount = 0;
  for (const checkin of input.checkins) {
    if (checkin.reviewStatus === 'rejected') continue;
    const time = timeOf(checkin.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    allCheckins += 1;
    if (!checkin.photoUrl) continue;
    const bucket = photoBucketOfHour(new Date(time).getHours());
    counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
    photoCheckins += 1;
    if (checkin.userId) members.add(checkin.userId);
    if (localDayOf(time) === today) todayCount += 1;
    if (checkin.mine) {
      myCounts.set(bucket, (myCounts.get(bucket) ?? 0) + 1);
      myPhotoCheckins += 1;
    }
  }
  const peakOf = (map: Map<PhotoTimeBucket, number>) =>
    PHOTO_BUCKETS.reduce<PhotoTimeBucket | null>((best, bucket) =>
      (map.get(bucket) ?? 0) > (best ? map.get(best) ?? 0 : 0)
        ? bucket : best, null);
  const peak = photoCheckins === 0 ? null : peakOf(counts);
  return {
    buckets: PHOTO_BUCKETS.map((bucket) => ({
      bucket,
      count: counts.get(bucket) ?? 0,
      sharePercent: photoCheckins === 0 ? 0
        : Math.round(((counts.get(bucket) ?? 0) / photoCheckins) * 100),
    })),
    photoCheckins,
    allCheckins,
    photoSharePercent: allCheckins === 0 ? 0
      : Math.round((photoCheckins / allCheckins) * 100),
    members: members.size,
    peak,
    peakSharePercent: peak === null || photoCheckins === 0 ? 0
      : Math.round(((counts.get(peak) ?? 0) / photoCheckins) * 100),
    myPhotoCheckins,
    myPeak: myPhotoCheckins === 0 ? null : peakOf(myCounts),
    today: todayCount,
    quiet: photoCheckins === 0,
  };
}

// --- 6. My notification week ------------------------------------------

export type NotificationWeekKind =
  'like' | 'comment' | 'follow' | 'meetup' | 'challenge' | 'other';

export type NotificationWeek = {
  rows: { kind: NotificationWeekKind; count: number; unread: number }[];
  total7d: number;
  previous7d: number;
  unread7d: number;
  today: number;
  actors7d: number;
  activeDays: number;
  quiet: boolean;
};

const WEEK_KINDS: NotificationWeekKind[] =
  ['like', 'comment', 'follow', 'meetup', 'challenge', 'other'];

function weekKindOf(type: string): NotificationWeekKind {
  if (type === 'like') return 'like';
  if (type === 'comment' || type === 'mention') return 'comment';
  if (type === 'follow') return 'follow';
  if (type.startsWith('challenge')) return 'challenge';
  if (type === 'rsvp' || type.startsWith('meetup')
    || type.startsWith('community') || type === 'waitlist_promoted'
    || type === 'review_request') return 'meetup';
  return 'other';
}

export function summarizeNotificationWeek(input: {
  notifications: {
    type: string; actorId: string | null; read: boolean;
    createdAt: string;
  }[];
  now?: Date;
}): NotificationWeek {
  const now = input.now ?? new Date();
  const today = localDayOf(now.getTime());
  const counts = new Map<NotificationWeekKind,
    { count: number; unread: number }>(
    WEEK_KINDS.map((kind) => [kind, { count: 0, unread: 0 }]));
  const actors = new Set<string>();
  const activeDays = new Set<number>();
  let total7d = 0;
  let previous7d = 0;
  let unread7d = 0;
  let todayCount = 0;
  for (const item of input.notifications) {
    const time = timeOf(item.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()
      || time <= now.getTime() - 14 * DAY_MS) continue;
    if (time <= now.getTime() - 7 * DAY_MS) {
      previous7d += 1;
      continue;
    }
    total7d += 1;
    if (!item.read) unread7d += 1;
    if (localDayOf(time) === today) todayCount += 1;
    if (item.actorId) actors.add(item.actorId);
    activeDays.add(localDayOf(time));
    const bucket = counts.get(weekKindOf(item.type));
    if (bucket) {
      bucket.count += 1;
      if (!item.read) bucket.unread += 1;
    }
  }
  return {
    rows: WEEK_KINDS
      .map((kind) => ({ kind, ...(counts.get(kind)
        ?? { count: 0, unread: 0 }) }))
      .filter((row) => row.count > 0)
      .sort((a, b) => b.count - a.count),
    total7d,
    previous7d,
    unread7d,
    today: todayCount,
    actors7d: actors.size,
    activeDays: activeDays.size,
    quiet: total7d === 0,
  };
}

// --- Admin aggregates -------------------------------------------------

export type Batch64AdminMetrics = {
  monthPosts: number | null;
  monthPostAuthors: number | null;
  monthPhotoPosts: number | null;
  categoryChallengesActive: number | null;
  categoryChallengeKinds: number | null;
  categoryChallengeParticipants: number | null;
  followPickMeetupsUpcoming: number | null;
  followPickGoingUpcoming: number | null;
  followPickPairsActive: number | null;
  boardQuestions30d: number | null;
  boardQuestionGroups30d: number | null;
  boardQuestionAuthors30d: number | null;
  photoCheckinTime30d: number | null;
  photoCheckinTimeMembers30d: number | null;
  photoCheckinPeakShare30d: number | null;
  notifWeek7d: number | null;
  notifWeekUnread7d: number | null;
  notifWeekMembers7d: number | null;
};

export const BATCH64_ADMIN_UNAVAILABLE: Batch64AdminMetrics = {
  monthPosts: null,
  monthPostAuthors: null,
  monthPhotoPosts: null,
  categoryChallengesActive: null,
  categoryChallengeKinds: null,
  categoryChallengeParticipants: null,
  followPickMeetupsUpcoming: null,
  followPickGoingUpcoming: null,
  followPickPairsActive: null,
  boardQuestions30d: null,
  boardQuestionGroups30d: null,
  boardQuestionAuthors30d: null,
  photoCheckinTime30d: null,
  photoCheckinTimeMembers30d: null,
  photoCheckinPeakShare30d: null,
  notifWeek7d: null,
  notifWeekUnread7d: null,
  notifWeekMembers7d: null,
};

export function summarizeBatch64AdminMetrics(input: {
  posts: { id: string; userId: string; createdAt: string }[] | null;
  postMedia: { postId: string }[] | null;
  challenges: {
    id: string; topic: string; startsOn: string; endsOn: string;
    seed?: boolean;
  }[] | null;
  /** False when challenge topics could not be read. */
  challengeTopicKnown: boolean;
  challengeParticipants: {
    challengeId: string; userId: string;
  }[] | null;
  events: { id: string; startsAt: string; seed?: boolean }[] | null;
  rsvps: {
    eventId: string; userId: string; status: string;
  }[] | null;
  follows: {
    followerId: string; followedId: string; status: string;
  }[] | null;
  boardPosts: {
    communityId: string; userId: string; category: string;
    createdAt: string;
  }[] | null;
  /** False when board categories could not be read. */
  boardCategoryKnown: boolean;
  checkins: {
    userId: string; createdAt: string; hasPhoto: boolean;
    reviewStatus: string | null;
  }[] | null;
  /** False when check-in photo/review columns could not be read. */
  checkinPhotoKnown: boolean;
  notifications: {
    userId: string; read: boolean; createdAt: string;
  }[] | null;
  /** False when notification read state could not be read. */
  notificationReadKnown: boolean;
  now?: Date;
}): Batch64AdminMetrics {
  const now = input.now ?? new Date();
  const monthStart = new Date(
    now.getFullYear(), now.getMonth(), 1).getTime();
  const today = localDayOf(now.getTime());
  const since7 = now.getTime() - 7 * DAY_MS;
  const since30 = now.getTime() - 30 * DAY_MS;
  const inWindow = (value: string, since: number) =>
    timeOf(value) > since && timeOf(value) <= now.getTime();

  let monthPosts: number | null = null;
  let monthPostAuthors: number | null = null;
  let monthPhotoPosts: number | null = null;
  if (input.posts) {
    const recent = input.posts.filter((post) =>
      timeOf(post.createdAt) >= monthStart
      && timeOf(post.createdAt) <= now.getTime());
    monthPosts = new Set(recent.map((post) => post.id)).size;
    monthPostAuthors = new Set(
      recent.map((post) => post.userId).filter(Boolean)).size;
    if (input.postMedia) {
      const ids = new Set(recent.map((post) => post.id));
      monthPhotoPosts = new Set(input.postMedia
        .filter((row) => ids.has(row.postId))
        .map((row) => row.postId)).size;
    }
  }

  let categoryChallengesActive: number | null = null;
  let categoryChallengeKinds: number | null = null;
  let categoryChallengeParticipants: number | null = null;
  if (input.challenges && input.challengeTopicKnown) {
    const open = input.challenges.filter((challenge) =>
      !challenge.seed && norm(challenge.topic) !== ''
      && localDayOf(timeOf(`${challenge.endsOn}T00:00:00`)) >= today);
    categoryChallengesActive = new Set(
      open.map((challenge) => challenge.id)).size;
    categoryChallengeKinds = new Set(
      open.map((challenge) => norm(challenge.topic))).size;
    if (input.challengeParticipants) {
      const ids = new Set(open.map((challenge) => challenge.id));
      categoryChallengeParticipants = new Set(input.challengeParticipants
        .filter((row) => ids.has(row.challengeId))
        .map((row) => `${row.challengeId}:${row.userId}`)).size;
    }
  }

  let followPickMeetupsUpcoming: number | null = null;
  let followPickGoingUpcoming: number | null = null;
  let followPickPairsActive: number | null = null;
  if (input.events && input.rsvps) {
    const upcoming = new Set(input.events
      .filter((event) => !event.seed
        && timeOf(event.startsAt) >= now.getTime())
      .map((event) => event.id));
    const goingByEvent = new Map<string, Set<string>>();
    for (const rsvp of input.rsvps) {
      if (rsvp.status !== 'going' || !upcoming.has(rsvp.eventId)
        || !rsvp.userId) continue;
      const set = goingByEvent.get(rsvp.eventId) ?? new Set<string>();
      set.add(rsvp.userId);
      goingByEvent.set(rsvp.eventId, set);
    }
    const shared = [...goingByEvent.entries()]
      .filter(([, members]) => members.size >= 2);
    followPickMeetupsUpcoming = shared.length;
    followPickGoingUpcoming = new Set(
      shared.flatMap(([, members]) => [...members])).size;
    if (input.follows) {
      const goingPairs = new Set<string>();
      for (const [, members] of shared) {
        for (const follower of members) {
          for (const followed of members) {
            if (follower !== followed) {
              goingPairs.add(`${follower}:${followed}`);
            }
          }
        }
      }
      followPickPairsActive = new Set(input.follows
        .filter((follow) => follow.status === 'active'
          && goingPairs.has(
            `${follow.followerId}:${follow.followedId}`))
        .map((follow) => `${follow.followerId}:${follow.followedId}`)).size;
    }
  }

  let boardQuestions30d: number | null = null;
  let boardQuestionGroups30d: number | null = null;
  let boardQuestionAuthors30d: number | null = null;
  if (input.boardPosts && input.boardCategoryKnown) {
    const recent = input.boardPosts.filter((post) =>
      post.category === 'question' && inWindow(post.createdAt, since30));
    boardQuestions30d = recent.length;
    boardQuestionGroups30d = new Set(
      recent.map((post) => post.communityId).filter(Boolean)).size;
    boardQuestionAuthors30d = new Set(
      recent.map((post) => post.userId).filter(Boolean)).size;
  }

  let photoCheckinTime30d: number | null = null;
  let photoCheckinTimeMembers30d: number | null = null;
  let photoCheckinPeakShare30d: number | null = null;
  if (input.checkins && input.checkinPhotoKnown) {
    const recent = input.checkins.filter((checkin) =>
      checkin.hasPhoto && checkin.reviewStatus !== 'rejected'
      && inWindow(checkin.createdAt, since30));
    photoCheckinTime30d = recent.length;
    photoCheckinTimeMembers30d = new Set(
      recent.map((checkin) => checkin.userId).filter(Boolean)).size;
    if (recent.length === 0) {
      photoCheckinPeakShare30d = 0;
    } else {
      const counts = new Map<PhotoTimeBucket, number>();
      for (const checkin of recent) {
        const bucket = photoBucketOfHour(
          new Date(checkin.createdAt).getHours());
        counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
      }
      photoCheckinPeakShare30d = Math.round(
        (Math.max(...counts.values()) / recent.length) * 100);
    }
  }

  let notifWeek7d: number | null = null;
  let notifWeekUnread7d: number | null = null;
  let notifWeekMembers7d: number | null = null;
  if (input.notifications) {
    const recent = input.notifications.filter(
      (item) => inWindow(item.createdAt, since7));
    notifWeek7d = recent.length;
    notifWeekMembers7d = new Set(
      recent.map((item) => item.userId).filter(Boolean)).size;
    if (input.notificationReadKnown) {
      notifWeekUnread7d = recent.filter((item) => !item.read).length;
    }
  }

  return {
    monthPosts,
    monthPostAuthors,
    monthPhotoPosts,
    categoryChallengesActive,
    categoryChallengeKinds,
    categoryChallengeParticipants,
    followPickMeetupsUpcoming,
    followPickGoingUpcoming,
    followPickPairsActive,
    boardQuestions30d,
    boardQuestionGroups30d,
    boardQuestionAuthors30d,
    photoCheckinTime30d,
    photoCheckinTimeMembers30d,
    photoCheckinPeakShare30d,
    notifWeek7d,
    notifWeekUnread7d,
    notifWeekMembers7d,
  };
}
