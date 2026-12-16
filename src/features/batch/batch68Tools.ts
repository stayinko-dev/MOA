/**
 * Batch unit 68 pure logic, six units in one PR, no migration:
 * 1. Home my-group meetups this week: upcoming meetups hosted
 *    by groups I belong to, grouped by group. Sample and seed
 *    meetups never count.
 * 2. Explore challenge category ranking: open real challenges
 *    by topic, ranked by participants. Seed and ended
 *    challenges never count.
 * 3. Meetup attendee review summary: how many going attendees
 *    actually reviewed, from real reviews only. Attendance
 *    itself is not separately verified.
 * 4. Group board author summary: board authors ranked from
 *    loaded posts. Announcements are counted separately.
 * 5. Challenge check-in text highlights: written check-ins
 *    picked as written, never summarized. Rejected check-ins
 *    never count.
 * 6. My comment reaction summary: replies other members left
 *    on my comments. There is no comment-like table, so
 *    replies are the only reaction counted.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles and bodies
 * are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

// --- 1. Home my-group meetups this week -------------------------------

export type MyGroupWeekRow = {
  communityId: string;
  communityName: string;
  meetups: number;
  going: number;
  myGoing: number;
  free: number;
  nextMeetupId: string;
  nextTitle: string;
  nextStartsAt: string;
};

export type MyGroupWeek = {
  rows: MyGroupWeekRow[];
  groups: number;
  meetups: number;
  going: number;
  myGoing: number;
  free: number;
  today: number;
  quiet: boolean;
};

export function summarizeMyGroupWeek(input: {
  meetups: {
    id: string; communityId: string; communityName: string;
    title: string; startsAt: string; goingCount: number;
    priceKrw: number; member: boolean; rsvpedByMe: boolean;
    mine: boolean; sample: boolean; seed?: boolean;
  }[];
  now?: Date;
}): MyGroupWeek {
  const now = input.now ?? new Date();
  const in7d = now.getTime() + 7 * DAY_MS;
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  const byGroup = new Map<string, MyGroupWeekRow>();
  const seen = new Set<string>();
  let meetups = 0;
  let going = 0;
  let myGoing = 0;
  let free = 0;
  let today = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed || !meetup.member || !meetup.communityId) continue;
    seen.add(meetup.id);
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()
      || time > in7d) continue;
    meetups += 1;
    const goingCount = Math.max(0, meetup.goingCount);
    going += goingCount;
    const mine = meetup.rsvpedByMe || meetup.mine;
    if (mine) myGoing += 1;
    if (meetup.priceKrw === 0) free += 1;
    if (time <= endOfToday.getTime()) today += 1;
    const row = byGroup.get(meetup.communityId) ?? {
      communityId: meetup.communityId,
      communityName: meetup.communityName,
      meetups: 0, going: 0, myGoing: 0, free: 0,
      nextMeetupId: meetup.id, nextTitle: meetup.title,
      nextStartsAt: meetup.startsAt,
    };
    row.meetups += 1;
    row.going += goingCount;
    if (mine) row.myGoing += 1;
    if (meetup.priceKrw === 0) row.free += 1;
    if (meetup.startsAt < row.nextStartsAt) {
      row.nextMeetupId = meetup.id;
      row.nextTitle = meetup.title;
      row.nextStartsAt = meetup.startsAt;
    }
    byGroup.set(meetup.communityId, row);
  }
  const rows = [...byGroup.values()]
    .sort((a, b) => a.nextStartsAt.localeCompare(b.nextStartsAt)
      || b.meetups - a.meetups
      || a.communityName.localeCompare(b.communityName));
  return {
    rows: rows.slice(0, 4),
    groups: rows.length,
    meetups,
    going,
    myGoing,
    free,
    today,
    quiet: meetups === 0,
  };
}

// --- 2. Explore challenge category ranking ----------------------------

export type ChallengeCategoryRow = {
  topic: string;
  challenges: number;
  active: number;
  upcoming: number;
  participants: number;
  joined: number;
  ending7d: number;
  topChallengeId: string;
  topTitle: string;
};

export type ChallengeCategoryRank = {
  rows: ChallengeCategoryRow[];
  categories: number;
  challenges: number;
  participants: number;
  active: number;
  joined: number;
  quiet: boolean;
};

export function summarizeChallengeCategoryRank(input: {
  challenges: {
    id: string; title: string; topic: string;
    phase: string; startsOn: string; endsOn: string;
    participantCount: number; joined: boolean; seed?: boolean;
  }[];
  now?: Date;
}): ChallengeCategoryRank {
  const now = input.now ?? new Date();
  const today = now.toISOString().slice(0, 10);
  const in7d = new Date(now.getTime() + 7 * DAY_MS)
    .toISOString().slice(0, 10);
  const byTopic = new Map<string, ChallengeCategoryRow
    & { topParticipants: number }>();
  const seen = new Set<string>();
  let challenges = 0;
  let participants = 0;
  let active = 0;
  let joined = 0;
  for (const challenge of input.challenges) {
    if (!challenge.id || seen.has(challenge.id) || challenge.seed
      || challenge.phase === 'ended') continue;
    seen.add(challenge.id);
    const topic = challenge.topic.trim();
    if (topic === '') continue;
    challenges += 1;
    const count = Math.max(0, challenge.participantCount);
    participants += count;
    if (challenge.phase === 'active') active += 1;
    if (challenge.joined) joined += 1;
    const row = byTopic.get(norm(topic)) ?? {
      topic, challenges: 0, active: 0, upcoming: 0,
      participants: 0, joined: 0, ending7d: 0,
      topChallengeId: challenge.id, topTitle: challenge.title,
      topParticipants: -1,
    };
    row.challenges += 1;
    if (challenge.phase === 'active') row.active += 1;
    if (challenge.phase === 'upcoming') row.upcoming += 1;
    row.participants += count;
    if (challenge.joined) row.joined += 1;
    if (challenge.endsOn >= today && challenge.endsOn <= in7d) {
      row.ending7d += 1;
    }
    if (count > row.topParticipants) {
      row.topParticipants = count;
      row.topChallengeId = challenge.id;
      row.topTitle = challenge.title;
    }
    byTopic.set(norm(topic), row);
  }
  const rows = [...byTopic.values()]
    .map(({ topParticipants: _top, ...row }) => row)
    .sort((a, b) => b.participants - a.participants
      || b.challenges - a.challenges
      || a.topic.localeCompare(b.topic));
  return {
    rows: rows.slice(0, 5),
    categories: rows.length,
    challenges,
    participants,
    active,
    joined,
    quiet: challenges === 0,
  };
}

// --- 3. Meetup attendee review summary --------------------------------

export type AttendeeReviewRow = {
  userId: string;
  displayName: string;
  rating: number;
  withText: boolean;
  createdAt: string;
  mine: boolean;
};

export type AttendeeReviewSummary = {
  rows: AttendeeReviewRow[];
  attendees: number;
  reviewedAttendees: number;
  coveragePercent: number;
  reviews: number;
  attendeeReviews: number;
  otherReviews: number;
  average: number | null;
  positive: number;
  withText: number;
  mineReviewed: boolean;
  quiet: boolean;
};

export function summarizeAttendeeReviews(input: {
  attendees: { userId: string; displayName: string }[];
  reviews: {
    id: string; userId: string; displayName: string;
    rating: number; body: string; createdAt: string;
    mine: boolean;
  }[];
  now?: Date;
}): AttendeeReviewSummary {
  const now = input.now ?? new Date();
  const attendeeIds = new Set(
    input.attendees.map((row) => row.userId).filter(Boolean));
  const seen = new Set<string>();
  const reviewed = new Set<string>();
  const rows: AttendeeReviewRow[] = [];
  let reviews = 0;
  let attendeeReviews = 0;
  let sum = 0;
  let positive = 0;
  let withText = 0;
  let mineReviewed = false;
  for (const review of input.reviews) {
    if (!review.id || seen.has(review.id)) continue;
    seen.add(review.id);
    const rating = Math.round(review.rating);
    if (rating < 1 || rating > 5) continue;
    const time = timeOf(review.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    reviews += 1;
    if (review.mine) mineReviewed = true;
    if (!attendeeIds.has(review.userId)) continue;
    attendeeReviews += 1;
    reviewed.add(review.userId);
    sum += rating;
    if (rating >= 4) positive += 1;
    const hasText = review.body.trim() !== '';
    if (hasText) withText += 1;
    rows.push({
      userId: review.userId,
      displayName: review.displayName,
      rating,
      withText: hasText,
      createdAt: review.createdAt,
      mine: review.mine,
    });
  }
  rows.sort((a, b) => b.rating - a.rating
    || Number(b.withText) - Number(a.withText)
    || b.createdAt.localeCompare(a.createdAt));
  const attendees = attendeeIds.size;
  return {
    rows: rows.slice(0, 4),
    attendees,
    reviewedAttendees: reviewed.size,
    coveragePercent: attendees === 0
      ? 0 : Math.round((reviewed.size / attendees) * 100),
    reviews,
    attendeeReviews,
    otherReviews: reviews - attendeeReviews,
    average: attendeeReviews === 0
      ? null : round1(sum / attendeeReviews),
    positive,
    withText,
    mineReviewed,
    quiet: attendees === 0 && reviews === 0,
  };
}

// --- 4. Group board author summary ------------------------------------

export type BoardAuthorRow = {
  userId: string;
  displayName: string;
  posts: number;
  posts30d: number;
  photoPosts: number;
  categories: string[];
  mine: boolean;
  lastAt: string;
};

export type BoardAuthorSummary = {
  rows: BoardAuthorRow[];
  authors: number;
  posts: number;
  posts30d: number;
  announcements: number;
  photoPosts: number;
  topSharePercent: number;
  quiet: boolean;
};

export function summarizeBoardAuthors(input: {
  posts: {
    id: string; userId: string; displayName: string;
    createdAt: string; mine: boolean; kind: string;
    category: string; photoUrl: string | null;
  }[];
  now?: Date;
}): BoardAuthorSummary {
  const now = input.now ?? new Date();
  const since30 = now.getTime() - 30 * DAY_MS;
  type Bucket = BoardAuthorRow & { categoryKeys: Set<string> };
  const byAuthor = new Map<string, Bucket>();
  const seen = new Set<string>();
  let posts = 0;
  let posts30d = 0;
  let announcements = 0;
  let photoPosts = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || !post.userId) continue;
    seen.add(post.id);
    const time = timeOf(post.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    if (post.kind === 'announcement') {
      announcements += 1;
      continue;
    }
    posts += 1;
    if (time >= since30) posts30d += 1;
    if (post.photoUrl) photoPosts += 1;
    const bucket = byAuthor.get(post.userId) ?? {
      userId: post.userId,
      displayName: post.displayName,
      posts: 0, posts30d: 0, photoPosts: 0,
      categories: [], mine: post.mine, lastAt: post.createdAt,
      categoryKeys: new Set<string>(),
    };
    bucket.posts += 1;
    if (time >= since30) bucket.posts30d += 1;
    if (post.photoUrl) bucket.photoPosts += 1;
    if (post.createdAt > bucket.lastAt) bucket.lastAt = post.createdAt;
    const category = post.category.trim();
    if (category !== '' && !bucket.categoryKeys.has(norm(category))
      && bucket.categories.length < 3) {
      bucket.categoryKeys.add(norm(category));
      bucket.categories.push(category);
    }
    byAuthor.set(post.userId, bucket);
  }
  const rows = [...byAuthor.values()]
    .map(({ categoryKeys: _keys, ...row }) => row)
    .sort((a, b) => b.posts30d - a.posts30d
      || b.posts - a.posts
      || b.lastAt.localeCompare(a.lastAt)
      || a.displayName.localeCompare(b.displayName));
  const topPosts = rows[0]?.posts ?? 0;
  return {
    rows: rows.slice(0, 5),
    authors: rows.length,
    posts,
    posts30d,
    announcements,
    photoPosts,
    topSharePercent: posts === 0
      ? 0 : Math.round((topPosts / posts) * 100),
    quiet: posts === 0,
  };
}

// --- 5. Challenge check-in text highlights ----------------------------

export type CheckinTextHighlight = {
  checkinId: string;
  displayName: string;
  body: string;
  checkinDate: string;
  cheers: number;
  hasPhoto: boolean;
  kind: 'longest' | 'latest' | 'mostCheered';
};

export type CheckinTextHighlights = {
  highlights: CheckinTextHighlight[];
  checkins: number;
  withText: number;
  withTextPercent: number;
  authors: number;
  averageLength: number;
  recent7d: number;
  photoAndText: number;
  quiet: boolean;
};

export function summarizeCheckinTextHighlights(input: {
  checkins: {
    id: string; userId: string; displayName: string;
    checkinDate: string; body: string; photoUrl: string | null;
    createdAt: string; reviewStatus: string;
  }[];
  cheers?: Record<string, unknown[]>;
  now?: Date;
}): CheckinTextHighlights {
  const now = input.now ?? new Date();
  const since7 = now.getTime() - 7 * DAY_MS;
  const seen = new Set<string>();
  const written: (CheckinTextHighlight & { length: number })[] = [];
  const authors = new Set<string>();
  let checkins = 0;
  let totalLength = 0;
  let recent7d = 0;
  let photoAndText = 0;
  for (const checkin of input.checkins) {
    if (!checkin.id || seen.has(checkin.id)
      || checkin.reviewStatus === 'rejected') continue;
    seen.add(checkin.id);
    checkins += 1;
    const body = checkin.body.trim();
    if (body === '') continue;
    if (checkin.userId) authors.add(checkin.userId);
    totalLength += body.length;
    const time = timeOf(checkin.createdAt);
    if (Number.isFinite(time) && time >= since7
      && time <= now.getTime()) recent7d += 1;
    if (checkin.photoUrl) photoAndText += 1;
    written.push({
      checkinId: checkin.id,
      displayName: checkin.displayName,
      body: body.length > 120 ? `${body.slice(0, 120)}…` : body,
      checkinDate: checkin.checkinDate,
      cheers: input.cheers?.[checkin.id]?.length ?? 0,
      hasPhoto: checkin.photoUrl !== null,
      kind: 'latest',
      length: body.length,
    });
  }
  const picks: CheckinTextHighlight[] = [];
  const used = new Set<string>();
  const pick = (
    kind: CheckinTextHighlight['kind'],
    sorted: (CheckinTextHighlight & { length: number })[],
  ) => {
    const found = sorted.find((row) => !used.has(row.checkinId));
    if (!found) return;
    used.add(found.checkinId);
    const { length: _length, ...row } = found;
    picks.push({ ...row, kind });
  };
  pick('longest', [...written].sort((a, b) => b.length - a.length
    || b.checkinDate.localeCompare(a.checkinDate)));
  pick('mostCheered', [...written]
    .filter((row) => row.cheers > 0)
    .sort((a, b) => b.cheers - a.cheers
      || b.length - a.length));
  pick('latest', [...written]
    .sort((a, b) => b.checkinDate.localeCompare(a.checkinDate)
      || b.length - a.length));
  return {
    highlights: picks,
    checkins,
    withText: written.length,
    withTextPercent: checkins === 0
      ? 0 : Math.round((written.length / checkins) * 100),
    authors: authors.size,
    averageLength: written.length === 0
      ? 0 : Math.round(totalLength / written.length),
    recent7d,
    photoAndText,
    quiet: written.length === 0,
  };
}

// --- 6. My comment reaction summary -----------------------------------

export type MyCommentReactions = {
  myComments: number;
  replies: number;
  repliedComments: number;
  coveragePercent: number;
  repliers: number;
  replies7d: number;
  replies30d: number;
  averagePerReplied: number;
  topComment: { body: string; replies: number } | null;
  latestReplyAt: string | null;
  quiet: boolean;
};

export function summarizeMyCommentReactions(input: {
  myComments: { id: string; body: string; createdAt: string }[];
  replies: {
    id: string; parentId: string | null; userId: string;
    mine: boolean; createdAt: string;
  }[];
  now?: Date;
}): MyCommentReactions {
  const now = input.now ?? new Date();
  const since7 = now.getTime() - 7 * DAY_MS;
  const since30 = now.getTime() - 30 * DAY_MS;
  const mine = new Map<string, string>();
  for (const comment of input.myComments) {
    if (comment.id && !mine.has(comment.id)) {
      mine.set(comment.id, comment.body.trim());
    }
  }
  const seen = new Set<string>();
  const perComment = new Map<string, number>();
  const repliers = new Set<string>();
  let replies = 0;
  let replies7d = 0;
  let replies30d = 0;
  let latestReplyAt: string | null = null;
  for (const reply of input.replies) {
    if (!reply.id || seen.has(reply.id) || reply.mine
      || !reply.parentId || !mine.has(reply.parentId)) continue;
    seen.add(reply.id);
    const time = timeOf(reply.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    replies += 1;
    if (time >= since7) replies7d += 1;
    if (time >= since30) replies30d += 1;
    if (reply.userId) repliers.add(reply.userId);
    perComment.set(reply.parentId,
      (perComment.get(reply.parentId) ?? 0) + 1);
    if (!latestReplyAt || reply.createdAt > latestReplyAt) {
      latestReplyAt = reply.createdAt;
    }
  }
  let topComment: MyCommentReactions['topComment'] = null;
  for (const [commentId, count] of perComment) {
    if (!topComment || count > topComment.replies) {
      const body = mine.get(commentId) ?? '';
      topComment = {
        body: body.length > 80 ? `${body.slice(0, 80)}…` : body,
        replies: count,
      };
    }
  }
  return {
    myComments: mine.size,
    replies,
    repliedComments: perComment.size,
    coveragePercent: mine.size === 0
      ? 0 : Math.round((perComment.size / mine.size) * 100),
    repliers: repliers.size,
    replies7d,
    replies30d,
    averagePerReplied: perComment.size === 0
      ? 0 : round1(replies / perComment.size),
    topComment,
    latestReplyAt,
    quiet: mine.size === 0,
  };
}

// --- Admin aggregates -------------------------------------------------

export type Batch68AdminMetrics = {
  groupWeekMeetups7d: number | null;
  groupWeekGroups7d: number | null;
  groupWeekGoing7d: number | null;
  challengeCategoryOpen: number | null;
  challengeCategoryKinds: number | null;
  challengeCategoryParticipants: number | null;
  attendeeReviewReviews90d: number | null;
  attendeeReviewAttendees90d: number | null;
  attendeeReviewAverage90d: number | null;
  boardAuthorPosts30d: number | null;
  boardAuthorAuthors30d: number | null;
  boardAuthorGroups30d: number | null;
  checkinTextCheckins30d: number | null;
  checkinTextWithText30d: number | null;
  checkinTextAuthors30d: number | null;
  commentReactionReplies30d: number | null;
  commentReactionReplied30d: number | null;
  commentReactionRepliers30d: number | null;
};

export const BATCH68_ADMIN_UNAVAILABLE: Batch68AdminMetrics = {
  groupWeekMeetups7d: null,
  groupWeekGroups7d: null,
  groupWeekGoing7d: null,
  challengeCategoryOpen: null,
  challengeCategoryKinds: null,
  challengeCategoryParticipants: null,
  attendeeReviewReviews90d: null,
  attendeeReviewAttendees90d: null,
  attendeeReviewAverage90d: null,
  boardAuthorPosts30d: null,
  boardAuthorAuthors30d: null,
  boardAuthorGroups30d: null,
  checkinTextCheckins30d: null,
  checkinTextWithText30d: null,
  checkinTextAuthors30d: null,
  commentReactionReplies30d: null,
  commentReactionReplied30d: null,
  commentReactionRepliers30d: null,
};

export function summarizeBatch68AdminMetrics(input: {
  events: {
    id: string; communityId: string; startsAt: string;
    seed: boolean;
  }[] | null;
  rsvps: { eventId: string; userId: string; status: string }[] | null;
  challenges: {
    id: string; topic: string; startsOn: string; endsOn: string;
    seed: boolean;
  }[] | null;
  /** False when challenge topics could not be read. */
  challengeTopicKnown: boolean;
  participants: { challengeId: string; userId: string }[] | null;
  reviews: {
    eventId: string; userId: string; rating: number;
    createdAt: string;
  }[] | null;
  boardPosts: {
    communityId: string; userId: string; kind: string;
    createdAt: string;
  }[] | null;
  /** False when board post kinds could not be read. */
  boardKindKnown: boolean;
  checkins: {
    userId: string; body: string; createdAt: string;
    reviewStatus: string;
  }[] | null;
  /** False when check-in bodies could not be read. */
  checkinBodyKnown: boolean;
  comments: {
    id: string; userId: string; parentId: string | null;
    createdAt: string;
  }[] | null;
  now?: Date;
}): Batch68AdminMetrics {
  const now = input.now ?? new Date();
  const since30 = now.getTime() - 30 * DAY_MS;
  const since90 = now.getTime() - 90 * DAY_MS;
  const in7d = now.getTime() + 7 * DAY_MS;
  const today = now.toISOString().slice(0, 10);

  const weekEvents = new Set<string>();
  let groupWeekMeetups7d: number | null = null;
  let groupWeekGroups7d: number | null = null;
  let groupWeekGoing7d: number | null = null;
  if (input.events !== null) {
    const groups = new Set<string>();
    for (const event of input.events) {
      if (!event.id || weekEvents.has(event.id) || event.seed) continue;
      const time = timeOf(event.startsAt);
      if (!Number.isFinite(time) || time < now.getTime()
        || time > in7d) continue;
      weekEvents.add(event.id);
      if (event.communityId) groups.add(event.communityId);
    }
    groupWeekMeetups7d = weekEvents.size;
    groupWeekGroups7d = groups.size;
    if (input.rsvps !== null) {
      const going = new Set<string>();
      for (const rsvp of input.rsvps) {
        if (rsvp.status !== 'going' || !rsvp.userId
          || !weekEvents.has(rsvp.eventId)) continue;
        going.add(`${rsvp.eventId}:${rsvp.userId}`);
      }
      groupWeekGoing7d = going.size;
    }
  }

  const openChallenges = new Set<string>();
  let challengeCategoryOpen: number | null = null;
  let challengeCategoryKinds: number | null = null;
  let challengeCategoryParticipants: number | null = null;
  if (input.challenges !== null) {
    const kinds = new Set<string>();
    for (const challenge of input.challenges) {
      if (!challenge.id || openChallenges.has(challenge.id)
        || challenge.seed || challenge.endsOn < today) continue;
      openChallenges.add(challenge.id);
      if (norm(challenge.topic) !== '') {
        kinds.add(norm(challenge.topic));
      }
    }
    challengeCategoryOpen = openChallenges.size;
    if (input.challengeTopicKnown) {
      challengeCategoryKinds = kinds.size;
    }
    if (input.participants !== null) {
      const members = new Set<string>();
      for (const participant of input.participants) {
        if (!participant.userId
          || !openChallenges.has(participant.challengeId)) continue;
        members.add(`${participant.challengeId}:${participant.userId}`);
      }
      challengeCategoryParticipants = members.size;
    }
  }

  let attendeeReviewReviews90d: number | null = null;
  let attendeeReviewAttendees90d: number | null = null;
  let attendeeReviewAverage90d: number | null = null;
  if (input.reviews !== null) {
    const going = new Set<string>();
    if (input.rsvps !== null) {
      for (const rsvp of input.rsvps) {
        if (rsvp.status === 'going' && rsvp.userId) {
          going.add(`${rsvp.eventId}:${rsvp.userId}`);
        }
      }
    }
    let count = 0;
    let sum = 0;
    const attendees = new Set<string>();
    for (const review of input.reviews) {
      const rating = Math.round(review.rating);
      if (rating < 1 || rating > 5) continue;
      const time = timeOf(review.createdAt);
      if (!Number.isFinite(time) || time < since90
        || time > now.getTime()) continue;
      count += 1;
      sum += rating;
      if (review.userId
        && going.has(`${review.eventId}:${review.userId}`)) {
        attendees.add(`${review.eventId}:${review.userId}`);
      }
    }
    attendeeReviewReviews90d = count;
    attendeeReviewAverage90d = count === 0
      ? null : round1(sum / count);
    if (input.rsvps !== null) {
      attendeeReviewAttendees90d = attendees.size;
    }
  }

  let boardAuthorPosts30d: number | null = null;
  let boardAuthorAuthors30d: number | null = null;
  let boardAuthorGroups30d: number | null = null;
  if (input.boardPosts !== null && input.boardKindKnown) {
    let count = 0;
    const authors = new Set<string>();
    const groups = new Set<string>();
    for (const post of input.boardPosts) {
      if (post.kind === 'announcement') continue;
      const time = timeOf(post.createdAt);
      if (!Number.isFinite(time) || time < since30
        || time > now.getTime()) continue;
      count += 1;
      if (post.userId) authors.add(post.userId);
      if (post.communityId) groups.add(post.communityId);
    }
    boardAuthorPosts30d = count;
    boardAuthorAuthors30d = authors.size;
    boardAuthorGroups30d = groups.size;
  }

  let checkinTextCheckins30d: number | null = null;
  let checkinTextWithText30d: number | null = null;
  let checkinTextAuthors30d: number | null = null;
  if (input.checkins !== null) {
    let count = 0;
    let withText = 0;
    const authors = new Set<string>();
    for (const checkin of input.checkins) {
      if (checkin.reviewStatus === 'rejected') continue;
      const time = timeOf(checkin.createdAt);
      if (!Number.isFinite(time) || time < since30
        || time > now.getTime()) continue;
      count += 1;
      if (checkin.body.trim() !== '') {
        withText += 1;
        if (checkin.userId) authors.add(checkin.userId);
      }
    }
    checkinTextCheckins30d = count;
    if (input.checkinBodyKnown) {
      checkinTextWithText30d = withText;
      checkinTextAuthors30d = authors.size;
    }
  }

  let commentReactionReplies30d: number | null = null;
  let commentReactionReplied30d: number | null = null;
  let commentReactionRepliers30d: number | null = null;
  if (input.comments !== null) {
    const authorById = new Map<string, string>();
    for (const comment of input.comments) {
      if (comment.id && !authorById.has(comment.id)) {
        authorById.set(comment.id, comment.userId);
      }
    }
    let count = 0;
    const replied = new Set<string>();
    const repliers = new Set<string>();
    for (const comment of input.comments) {
      if (!comment.parentId || !authorById.has(comment.parentId)) {
        continue;
      }
      if (authorById.get(comment.parentId) === comment.userId) continue;
      const time = timeOf(comment.createdAt);
      if (!Number.isFinite(time) || time < since30
        || time > now.getTime()) continue;
      count += 1;
      replied.add(comment.parentId);
      if (comment.userId) repliers.add(comment.userId);
    }
    commentReactionReplies30d = count;
    commentReactionReplied30d = replied.size;
    commentReactionRepliers30d = repliers.size;
  }

  return {
    groupWeekMeetups7d,
    groupWeekGroups7d,
    groupWeekGoing7d,
    challengeCategoryOpen,
    challengeCategoryKinds,
    challengeCategoryParticipants,
    attendeeReviewReviews90d,
    attendeeReviewAttendees90d,
    attendeeReviewAverage90d,
    boardAuthorPosts30d,
    boardAuthorAuthors30d,
    boardAuthorGroups30d,
    checkinTextCheckins30d,
    checkinTextWithText30d,
    checkinTextAuthors30d,
    commentReactionReplies30d,
    commentReactionReplied30d,
    commentReactionRepliers30d,
  };
}
