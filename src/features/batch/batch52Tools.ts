import { isQuestionAnswerBody } from './batch13Tools';
import { weekRange } from './batch5Tools';

/**
 * Batch unit 52 pure logic, six units in one PR, no migration:
 * 1. Question of the day boost: today's answers counted from
 *    the feed rows home already loaded (shared answer hashtag,
 *    either language), with authors, reactions, whether I
 *    answered, and my answer days in the last week. Loaded
 *    rows only, so the panel says so instead of claiming a
 *    server total.
 * 2. Explore category detail summary: the detail sections
 *    already load meetups/groups/challenges/posts (capped
 *    lists). This sums what is shown — next meetup, free
 *    meetups, seats left, known group members, active
 *    challenge participants, post reactions, busiest topic —
 *    and names the empty sections. Sample/seed rows never
 *    count; unknown member counts stay unknown.
 * 3. Attendee greeting starters: attendees who share my
 *    interests (or the meetup topic) ranked first, with a
 *    copyable first line. Opening a conversation is recorded
 *    on this device only and labeled as opened, never as
 *    sent; the message itself is still written by the member.
 * 4. Group ranking breadth: beside the top-5 ranking, how
 *    wide participation is — authors in 30 days and their
 *    share of active members, top-author share, new and
 *    quiet members, my post rank. Board posts already loaded
 *    only; announcements counted separately.
 * 5. Challenge calendar pace: beside the streak calendar,
 *    elapsed rate, days needed for 80% / full completion,
 *    whether 80% is still reachable, projected total at the
 *    current pace, and my strongest weekday. Rejected
 *    check-ins are filtered by the caller, as in the calendar.
 * 6. My weekly summary boost: this week against last week
 *    from the same home rows — my posts, reactions on them,
 *    active days, best post, next week's meetups, and
 *    challenges still waiting for today's check-in. Reactions
 *    keep accumulating, so last week's number is reactions so
 *    far on last week's posts, labeled as such.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Post bodies are read
 * only to match the answer hashtag and never reported;
 * device greeting records never leave the device.
 */

const DAY_MS = 86_400_000;

function localDateKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function timeOf(value: string): number {
  return new Date(value).getTime();
}

// --- 1. Question of the day boost ------------------------------------

export type QuestionAnswerPost = {
  id: string;
  authorId: string;
  displayName: string;
  mine: boolean;
  body: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  sample?: boolean;
  scheduledAt?: string | null;
};

export type QuestionBoost = {
  answersToday: number;
  authorsToday: number;
  reactionsToday: number;
  answersYesterday: number;
  myAnsweredToday: boolean;
  /** Distinct local days I answered in the last 7 days. */
  myAnswerDays7d: number;
  latestAuthor: string | null;
  state: 'none' | 'first' | 'active' | 'answered';
};

export function summarizeQuestionBoost(input: {
  posts: QuestionAnswerPost[];
  now?: Date;
}): QuestionBoost {
  const now = input.now ?? new Date();
  const todayKey = localDateKey(now);
  const yesterdayKey = localDateKey(new Date(now.getTime() - DAY_MS));
  const answers = input.posts.filter((post) => {
    const time = timeOf(post.createdAt);
    return !post.sample && !post.scheduledAt
      && Number.isFinite(time) && time <= now.getTime()
      && isQuestionAnswerBody(post.body);
  });
  const keyOf = (post: QuestionAnswerPost) =>
    localDateKey(new Date(post.createdAt));
  const today = answers.filter((post) => keyOf(post) === todayKey);
  const since7d = now.getTime() - 7 * DAY_MS;
  const myDays = new Set(answers
    .filter((post) => post.mine && timeOf(post.createdAt) >= since7d)
    .map(keyOf));
  const latest = [...today]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const myAnsweredToday = today.some((post) => post.mine);
  return {
    answersToday: today.length,
    authorsToday: new Set(today.map((post) => post.authorId).filter(Boolean))
      .size,
    reactionsToday: today.reduce(
      (sum, post) => sum + Math.max(0, post.likeCount)
        + Math.max(0, post.commentCount), 0),
    answersYesterday: answers.filter(
      (post) => keyOf(post) === yesterdayKey).length,
    myAnsweredToday,
    myAnswerDays7d: myDays.size,
    latestAuthor: latest?.displayName || null,
    state: myAnsweredToday
      ? 'answered'
      : today.length === 0
        ? 'none'
        : today.length === 1
          ? 'first'
          : 'active',
  };
}

// --- 2. Explore category detail summary ------------------------------

export type CategoryDetailSummary = {
  meetups: number;
  groups: number;
  challenges: number;
  posts: number;
  nextMeetupAt: string | null;
  freeMeetups: number;
  goingTotal: number;
  /** Seats left across meetups with a known capacity. */
  seatsLeft: number;
  cappedMeetups: number;
  /** Sum of member counts the viewer may read. */
  knownGroupMembers: number;
  groupsWithUnknownMembers: number;
  activeChallengeParticipants: number;
  postReactions: number;
  busiestTopic: string | null;
  emptySections: ('meetups' | 'groups' | 'challenges' | 'posts')[];
  quiet: boolean;
};

export function summarizeCategoryDetail(input: {
  meetups: {
    topic: string; startsAt: string; priceKrw: number;
    goingCount: number; capacity: number | null;
    sample?: boolean; seed?: boolean;
  }[];
  groups: {
    topic: string; memberCount: number | null;
    sample?: boolean; seed?: boolean;
  }[];
  challenges: {
    topic: string; phase: string; participantCount: number;
    seed?: boolean;
  }[];
  posts: {
    likeCount: number; commentCount: number; sample?: boolean;
  }[];
  now?: Date;
}): CategoryDetailSummary {
  const now = input.now ?? new Date();
  const meetups = input.meetups.filter((meetup) => {
    const time = timeOf(meetup.startsAt);
    return !meetup.sample && !meetup.seed
      && Number.isFinite(time) && time >= now.getTime();
  });
  const groups = input.groups.filter(
    (group) => !group.sample && !group.seed);
  const challenges = input.challenges.filter(
    (challenge) => !challenge.seed);
  const posts = input.posts.filter((post) => !post.sample);

  const topicCounts = new Map<string, number>();
  for (const row of [...meetups, ...groups, ...challenges]) {
    if (row.topic) {
      topicCounts.set(row.topic, (topicCounts.get(row.topic) ?? 0) + 1);
    }
  }
  const busiestTopic = [...topicCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0]
    ?? null;

  const emptySections: CategoryDetailSummary['emptySections'] = [];
  if (meetups.length === 0) emptySections.push('meetups');
  if (groups.length === 0) emptySections.push('groups');
  if (challenges.length === 0) emptySections.push('challenges');
  if (posts.length === 0) emptySections.push('posts');

  return {
    meetups: meetups.length,
    groups: groups.length,
    challenges: challenges.length,
    posts: posts.length,
    nextMeetupAt: meetups
      .map((meetup) => meetup.startsAt)
      .sort((a, b) => a.localeCompare(b))[0] ?? null,
    freeMeetups: meetups.filter(
      (meetup) => meetup.priceKrw <= 0).length,
    goingTotal: meetups.reduce(
      (sum, meetup) => sum + Math.max(0, meetup.goingCount), 0),
    seatsLeft: meetups.reduce((sum, meetup) => (
      meetup.capacity !== null && meetup.capacity > 0
        ? sum + Math.max(0, meetup.capacity - meetup.goingCount)
        : sum), 0),
    cappedMeetups: meetups.filter(
      (meetup) => meetup.capacity !== null && meetup.capacity > 0).length,
    knownGroupMembers: groups.reduce(
      (sum, group) => sum + Math.max(0, group.memberCount ?? 0), 0),
    groupsWithUnknownMembers: groups.filter(
      (group) => group.memberCount === null).length,
    activeChallengeParticipants: challenges
      .filter((challenge) => challenge.phase === 'active')
      .reduce((sum, challenge) => sum
        + Math.max(0, challenge.participantCount), 0),
    postReactions: posts.reduce(
      (sum, post) => sum + Math.max(0, post.likeCount)
        + Math.max(0, post.commentCount), 0),
    busiestTopic,
    emptySections,
    quiet: emptySections.length === 4,
  };
}

// --- 3. Attendee greeting starters -----------------------------------

export type GreetingCandidate = {
  userId: string;
  displayName: string;
  username: string;
  sharedTopics: string[];
  topicMatch: boolean;
  score: number;
};

export function rankGreetingCandidates(input: {
  attendees: {
    userId: string; displayName: string; username: string;
    interests: string[];
  }[];
  myUserId: string | null;
  myInterests: string[];
  meetupTopic: string;
  limit?: number;
}): GreetingCandidate[] {
  const mine = new Set(input.myInterests);
  const seen = new Set<string>();
  const rows: GreetingCandidate[] = [];
  for (const attendee of input.attendees) {
    if (!attendee.userId || attendee.userId === input.myUserId
      || seen.has(attendee.userId)) continue;
    seen.add(attendee.userId);
    const interests = [...new Set(attendee.interests.filter(Boolean))];
    const sharedTopics = interests.filter((topic) => mine.has(topic));
    const topicMatch = interests.includes(input.meetupTopic);
    rows.push({
      userId: attendee.userId,
      displayName: attendee.displayName,
      username: attendee.username,
      sharedTopics,
      topicMatch,
      score: sharedTopics.length * 3 + (topicMatch ? 2 : 0),
    });
  }
  return rows
    .sort((a, b) => b.score - a.score
      || (a.displayName || a.username)
        .localeCompare(b.displayName || b.username))
    .slice(0, input.limit ?? 3);
}

/** Device-only record of conversations opened from greetings. */
export const GREETING_OPENED_KEY = 'moa-greeting-opened';
const GREETING_MEETUP_CAP = 30;
const GREETING_PEOPLE_CAP = 50;

export type GreetingOpened = Record<string, string[]>;

export function parseGreetingOpened(raw: string | null): GreetingOpened {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const result: GreetingOpened = {};
    for (const [meetupId, people] of Object.entries(
      parsed as Record<string, unknown>)) {
      if (!Array.isArray(people)) continue;
      const cleaned = [...new Set(people.filter(
        (person): person is string =>
          typeof person === 'string' && person.length > 0,
      ))].slice(0, GREETING_PEOPLE_CAP);
      if (cleaned.length > 0) result[meetupId] = cleaned;
    }
    return result;
  } catch {
    return {};
  }
}

export function recordGreetingOpened(
  current: GreetingOpened, meetupId: string, userId: string,
): GreetingOpened {
  const people = [...new Set([...(current[meetupId] ?? []), userId])]
    .slice(0, GREETING_PEOPLE_CAP);
  const next: GreetingOpened = { ...current, [meetupId]: people };
  const keys = Object.keys(next);
  // Keep the most recently touched meetups; insertion order is
  // the only age signal a device record honestly has.
  while (keys.length > GREETING_MEETUP_CAP) {
    const oldest = keys.find((key) => key !== meetupId);
    if (!oldest) break;
    delete next[oldest];
    keys.splice(keys.indexOf(oldest), 1);
  }
  return next;
}

// --- 4. Group ranking breadth ----------------------------------------

export type RankingBreadth = {
  activeMembers: number;
  authors30d: number;
  /** Authors as a share of active members, 0-100. */
  authorSharePercent: number;
  boardPosts30d: number;
  announcements30d: number;
  photoPosts30d: number;
  /** Top author's share of board posts, 0-100. */
  topAuthorSharePercent: number;
  newMembers30d: number;
  /** Active members with no board post in 30 days. */
  quietMembers: number;
  myPosts30d: number;
  /** Competition rank by board posts; null when I posted none. */
  myPostRank: number | null;
  level: 'quiet' | 'narrow' | 'broad';
};

export function summarizeRankingBreadth(input: {
  members: {
    userId: string; status: string;
    joinedAt?: string | null; mine?: boolean;
  }[];
  posts: {
    userId: string; kind: 'post' | 'announcement';
    photoUrl: string | null; createdAt: string;
  }[];
  now?: Date;
}): RankingBreadth {
  const now = input.now ?? new Date();
  const since30d = now.getTime() - 30 * DAY_MS;
  const active = input.members.filter(
    (member) => member.status === 'active');
  const activeIds = new Set(active.map((member) => member.userId));
  const recent = input.posts.filter((post) => {
    const time = timeOf(post.createdAt);
    return Number.isFinite(time)
      && time >= since30d && time <= now.getTime();
  });
  const board = recent.filter((post) => post.kind === 'post');
  const byAuthor = new Map<string, number>();
  for (const post of board) {
    if (post.userId) {
      byAuthor.set(post.userId, (byAuthor.get(post.userId) ?? 0) + 1);
    }
  }
  const authors = [...byAuthor.entries()]
    .filter(([userId]) => activeIds.has(userId));
  const topCount = authors.reduce(
    (best, [, count]) => Math.max(best, count), 0);
  const myId = active.find((member) => member.mine)?.userId;
  const myPosts30d = myId ? byAuthor.get(myId) ?? 0 : 0;
  const authorSharePercent = active.length === 0
    ? 0
    : Math.round((authors.length / active.length) * 100);
  return {
    activeMembers: active.length,
    authors30d: authors.length,
    authorSharePercent,
    boardPosts30d: board.length,
    announcements30d: recent.length - board.length,
    photoPosts30d: board.filter((post) => post.photoUrl).length,
    topAuthorSharePercent: board.length === 0
      ? 0
      : Math.round((topCount / board.length) * 100),
    newMembers30d: active.filter((member) => {
      if (!member.joinedAt) return false;
      const time = timeOf(member.joinedAt);
      return Number.isFinite(time)
        && time >= since30d && time <= now.getTime();
    }).length,
    quietMembers: active.filter(
      (member) => !byAuthor.has(member.userId)).length,
    myPosts30d,
    myPostRank: myPosts30d === 0
      ? null
      : 1 + authors.filter(([, count]) => count > myPosts30d).length,
    level: board.length === 0
      ? 'quiet'
      : authorSharePercent >= 30 && authors.length >= 3
        ? 'broad'
        : 'narrow',
  };
}

// --- 5. Challenge calendar pace --------------------------------------

function dayNumber(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const value = Date.UTC(
    Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isFinite(value) ? Math.floor(value / DAY_MS) : null;
}

export type CalendarPace = {
  totalDays: number;
  elapsedDays: number;
  checkedDays: number;
  /** Checked share of elapsed days, 0-100. */
  ratePercent: number;
  neededFor80: number;
  neededForFull: number;
  /** Future days after today still inside the period. */
  daysAfterToday: number;
  canReach80: boolean;
  projectedTotal: number;
  /** Monday-first check-in counts. */
  weekdayCounts: number[];
  /** Monday-first index of the strongest weekday, null if none. */
  bestWeekday: number | null;
  state: 'notStarted' | 'active' | 'ended' | 'complete';
};

export function summarizeCalendarPace(input: {
  startsOn: string;
  endsOn: string;
  checkedDates: string[];
  today: string;
}): CalendarPace {
  const start = dayNumber(input.startsOn);
  const end = dayNumber(input.endsOn);
  const today = dayNumber(input.today);
  const totalDays = start !== null && end !== null && end >= start
    ? end - start + 1
    : 0;
  const checked = new Set<number>();
  if (start !== null && end !== null && today !== null) {
    for (const dateKey of input.checkedDates) {
      const day = dayNumber(dateKey);
      if (day !== null && day >= start && day <= end && day <= today) {
        checked.add(day);
      }
    }
  }
  const elapsedDays = start === null || today === null || today < start
    ? 0
    : Math.min(totalDays, today - start + 1);
  const checkedDays = checked.size;
  const ratePercent = elapsedDays === 0
    ? 0
    : Math.round((checkedDays / elapsedDays) * 100);
  const neededFor80 = Math.max(
    0, Math.ceil(totalDays * 0.8) - checkedDays);
  const daysAfterToday = end === null || today === null
    ? 0
    : Math.max(0, end - today);
  const todayStillOpen = today !== null && start !== null && end !== null
    && today >= start && today <= end && !checked.has(today);
  const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
  for (const day of checked) {
    // Epoch day 0 was a Thursday; Monday-first index:
    const mondayFirst = ((day % 7) + 7 + 3) % 7;
    weekdayCounts[mondayFirst] += 1;
  }
  const bestCount = Math.max(...weekdayCounts);
  return {
    totalDays,
    elapsedDays,
    checkedDays,
    ratePercent,
    neededFor80,
    neededForFull: Math.max(0, totalDays - checkedDays),
    daysAfterToday,
    canReach80: neededFor80
      <= daysAfterToday + (todayStillOpen ? 1 : 0),
    projectedTotal: elapsedDays === 0
      ? checkedDays
      : Math.min(totalDays,
        Math.round((checkedDays / elapsedDays) * totalDays)),
    weekdayCounts,
    bestWeekday: bestCount === 0
      ? null
      : weekdayCounts.indexOf(bestCount),
    state: totalDays > 0 && checkedDays >= totalDays
      ? 'complete'
      : today === null || start === null || today < start
        ? 'notStarted'
        : end !== null && today > end
          ? 'ended'
          : 'active',
  };
}

// --- 6. My weekly summary boost --------------------------------------

export type WeeklyBoost = {
  myPostsThisWeek: number;
  myPostsLastWeek: number;
  postsTrend: number;
  reactionsThisWeek: number;
  /** Reactions so far on last week's posts (still growing). */
  reactionsLastWeek: number;
  reactionsTrend: number;
  /** Distinct local days I posted this week. */
  activeDaysThisWeek: number;
  bestPostReactions: number;
  meetupsNextWeek: number;
  /** Active joined challenges not checked in today. */
  checkinsWaitingToday: number;
  quiet: boolean;
};

export function summarizeWeeklyBoost(input: {
  posts: {
    mine: boolean; sample?: boolean; scheduledAt?: string | null;
    createdAt: string; likeCount: number; commentCount: number;
  }[];
  meetups: {
    mine: boolean; rsvpedByMe: boolean; startsAt: string;
    sample?: boolean; seed?: boolean;
  }[];
  challenges: {
    joined: boolean; mine: boolean; phase: string;
    checkedInToday: boolean; seed?: boolean;
  }[];
  now?: Date;
}): WeeklyBoost {
  const now = input.now ?? new Date();
  const range = weekRange(now);
  const lastStart = range.start.getTime() - 7 * DAY_MS;
  const nextEnd = range.end.getTime() + 7 * DAY_MS;
  const myPosts = input.posts.filter((post) => {
    const time = timeOf(post.createdAt);
    return post.mine && !post.sample && !post.scheduledAt
      && Number.isFinite(time) && time <= now.getTime();
  });
  const inRange = (post: { createdAt: string }, from: number, to: number) => {
    const time = timeOf(post.createdAt);
    return time >= from && time < to;
  };
  const thisWeek = myPosts.filter(
    (post) => inRange(post, range.start.getTime(), range.end.getTime()));
  const lastWeek = myPosts.filter(
    (post) => inRange(post, lastStart, range.start.getTime()));
  const reactionsOf = (posts: typeof myPosts) => posts.reduce(
    (sum, post) => sum + Math.max(0, post.likeCount)
      + Math.max(0, post.commentCount), 0);
  const meetupsNextWeek = input.meetups.filter((meetup) => {
    const time = timeOf(meetup.startsAt);
    return !meetup.sample && !meetup.seed
      && (meetup.mine || meetup.rsvpedByMe)
      && Number.isFinite(time)
      && time >= range.end.getTime() && time < nextEnd;
  }).length;
  const checkinsWaitingToday = input.challenges.filter(
    (challenge) => !challenge.seed
      && (challenge.joined || challenge.mine)
      && challenge.phase === 'active'
      && !challenge.checkedInToday).length;
  return {
    myPostsThisWeek: thisWeek.length,
    myPostsLastWeek: lastWeek.length,
    postsTrend: thisWeek.length - lastWeek.length,
    reactionsThisWeek: reactionsOf(thisWeek),
    reactionsLastWeek: reactionsOf(lastWeek),
    reactionsTrend: reactionsOf(thisWeek) - reactionsOf(lastWeek),
    activeDaysThisWeek: new Set(thisWeek.map(
      (post) => localDateKey(new Date(post.createdAt)))).size,
    bestPostReactions: thisWeek.reduce(
      (best, post) => Math.max(best,
        Math.max(0, post.likeCount) + Math.max(0, post.commentCount)), 0),
    meetupsNextWeek,
    checkinsWaitingToday,
    quiet: thisWeek.length === 0 && meetupsNextWeek === 0
      && checkinsWaitingToday === 0,
  };
}

// --- Admin aggregates ------------------------------------------------

export type Batch52AdminMetrics = {
  questionBoostAnswers7d: number | null;
  questionBoostAuthors7d: number | null;
  questionBoostReactions7d: number | null;
  categoryMeetupTopicsUpcoming: number | null;
  categoryGroupTopics: number | null;
  categoryChallengeTopicsActive: number | null;
  greetingMeetupsUpcoming: number | null;
  greetingGoingMembersUpcoming: number | null;
  greetingMeetupsSoon7d: number | null;
  rankingBoardAuthors30d: number | null;
  rankingGroups3PlusAuthors30d: number | null;
  rankingBoardPosts30d: number | null;
  calendarCheckins7d: number | null;
  calendarMembers7d: number | null;
  calendarChallenges7d: number | null;
  weeklyBoostPosts7d: number | null;
  weeklyBoostAuthors7d: number | null;
  weeklyBoostReactions7d: number | null;
};

export const BATCH52_ADMIN_UNAVAILABLE: Batch52AdminMetrics = {
  questionBoostAnswers7d: null,
  questionBoostAuthors7d: null,
  questionBoostReactions7d: null,
  categoryMeetupTopicsUpcoming: null,
  categoryGroupTopics: null,
  categoryChallengeTopicsActive: null,
  greetingMeetupsUpcoming: null,
  greetingGoingMembersUpcoming: null,
  greetingMeetupsSoon7d: null,
  rankingBoardAuthors30d: null,
  rankingGroups3PlusAuthors30d: null,
  rankingBoardPosts30d: null,
  calendarCheckins7d: null,
  calendarMembers7d: null,
  calendarChallenges7d: null,
  weeklyBoostPosts7d: null,
  weeklyBoostAuthors7d: null,
  weeklyBoostReactions7d: null,
};

export function summarizeBatch52AdminMetrics(input: {
  posts: {
    authorId: string; body: string; createdAt: string;
    /** Likes + comments, null when the join was unavailable. */
    reactions: number | null;
  }[] | null;
  events: {
    id: string; topic: string | null; startsAt: string;
    seed?: boolean;
  }[] | null;
  groups: { topic: string | null; seed?: boolean }[] | null;
  challenges: {
    topic: string | null; startsOn: string; endsOn: string;
    seed?: boolean;
  }[] | null;
  rsvps: { eventId: string; userId: string; status: string }[] | null;
  boardPosts: {
    communityId: string; userId: string;
    kind: string | null; createdAt: string;
  }[] | null;
  checkins: {
    userId: string; challengeId: string; checkinDate: string;
    reviewStatus: string | null;
  }[] | null;
  now?: Date;
}): Batch52AdminMetrics {
  const now = input.now ?? new Date();
  const since7d = now.getTime() - 7 * DAY_MS;
  const since30d = now.getTime() - 30 * DAY_MS;
  const within = (value: string, since: number) => {
    const time = timeOf(value);
    return Number.isFinite(time) && time >= since && time <= now.getTime();
  };

  let questionBoostAnswers7d: number | null = null;
  let questionBoostAuthors7d: number | null = null;
  let questionBoostReactions7d: number | null = null;
  let weeklyBoostPosts7d: number | null = null;
  let weeklyBoostAuthors7d: number | null = null;
  let weeklyBoostReactions7d: number | null = null;
  if (input.posts) {
    const recent = input.posts.filter(
      (post) => within(post.createdAt, since7d));
    const answers = recent.filter(
      (post) => isQuestionAnswerBody(post.body));
    questionBoostAnswers7d = answers.length;
    questionBoostAuthors7d = new Set(
      answers.map((post) => post.authorId).filter(Boolean)).size;
    questionBoostReactions7d = answers.some(
      (post) => post.reactions === null)
      ? null
      : answers.reduce((sum, post) => sum + (post.reactions ?? 0), 0);
    weeklyBoostPosts7d = recent.length;
    weeklyBoostAuthors7d = new Set(
      recent.map((post) => post.authorId).filter(Boolean)).size;
    weeklyBoostReactions7d = recent.some((post) => post.reactions === null)
      ? null
      : recent.reduce((sum, post) => sum + (post.reactions ?? 0), 0);
  }

  let categoryMeetupTopicsUpcoming: number | null = null;
  let greetingMeetupsUpcoming: number | null = null;
  let greetingGoingMembersUpcoming: number | null = null;
  let greetingMeetupsSoon7d: number | null = null;
  if (input.events) {
    const upcoming = input.events.filter((event) => {
      const time = timeOf(event.startsAt);
      return !event.seed && Number.isFinite(time)
        && time >= now.getTime();
    });
    categoryMeetupTopicsUpcoming = upcoming.some(
      (event) => event.topic === null)
      ? null
      : new Set(upcoming.map((event) => event.topic).filter(Boolean)).size;
    if (input.rsvps) {
      const goingByEvent = new Map<string, Set<string>>();
      for (const rsvp of input.rsvps) {
        if (rsvp.status !== 'going' || !rsvp.userId) continue;
        const people = goingByEvent.get(rsvp.eventId) ?? new Set();
        people.add(rsvp.userId);
        goingByEvent.set(rsvp.eventId, people);
      }
      const greetable = upcoming.filter(
        (event) => (goingByEvent.get(event.id)?.size ?? 0) >= 2);
      greetingMeetupsUpcoming = greetable.length;
      greetingGoingMembersUpcoming = new Set(greetable.flatMap(
        (event) => [...(goingByEvent.get(event.id) ?? [])])).size;
      greetingMeetupsSoon7d = greetable.filter(
        (event) => timeOf(event.startsAt)
          <= now.getTime() + 7 * DAY_MS).length;
    }
  }

  let categoryGroupTopics: number | null = null;
  if (input.groups) {
    const real = input.groups.filter((group) => !group.seed);
    categoryGroupTopics = real.some((group) => group.topic === null)
      ? null
      : new Set(real.map((group) => group.topic).filter(Boolean)).size;
  }

  let categoryChallengeTopicsActive: number | null = null;
  if (input.challenges) {
    const todayKey = localDateKey(now);
    const active = input.challenges.filter((challenge) => !challenge.seed
      && challenge.startsOn <= todayKey && challenge.endsOn >= todayKey);
    categoryChallengeTopicsActive = active.some(
      (challenge) => challenge.topic === null)
      ? null
      : new Set(active.map((challenge) => challenge.topic)
        .filter(Boolean)).size;
  }

  let rankingBoardAuthors30d: number | null = null;
  let rankingGroups3PlusAuthors30d: number | null = null;
  let rankingBoardPosts30d: number | null = null;
  if (input.boardPosts) {
    const recent = input.boardPosts.filter(
      (post) => post.kind !== 'announcement'
        && within(post.createdAt, since30d));
    rankingBoardPosts30d = recent.length;
    rankingBoardAuthors30d = new Set(
      recent.map((post) => post.userId).filter(Boolean)).size;
    const authorsByGroup = new Map<string, Set<string>>();
    for (const post of recent) {
      if (!post.communityId || !post.userId) continue;
      const authors = authorsByGroup.get(post.communityId) ?? new Set();
      authors.add(post.userId);
      authorsByGroup.set(post.communityId, authors);
    }
    rankingGroups3PlusAuthors30d = [...authorsByGroup.values()]
      .filter((authors) => authors.size >= 3).length;
  }

  let calendarCheckins7d: number | null = null;
  let calendarMembers7d: number | null = null;
  let calendarChallenges7d: number | null = null;
  if (input.checkins) {
    const todayKey = localDateKey(now);
    const sinceKey = localDateKey(new Date(since7d));
    const recent = input.checkins.filter(
      (checkin) => checkin.reviewStatus !== 'rejected'
        && checkin.checkinDate >= sinceKey
        && checkin.checkinDate <= todayKey);
    calendarCheckins7d = recent.length;
    calendarMembers7d = new Set(
      recent.map((checkin) => checkin.userId).filter(Boolean)).size;
    calendarChallenges7d = new Set(
      recent.map((checkin) => checkin.challengeId).filter(Boolean)).size;
  }

  return {
    questionBoostAnswers7d,
    questionBoostAuthors7d,
    questionBoostReactions7d,
    categoryMeetupTopicsUpcoming,
    categoryGroupTopics,
    categoryChallengeTopicsActive,
    greetingMeetupsUpcoming,
    greetingGoingMembersUpcoming,
    greetingMeetupsSoon7d,
    rankingBoardAuthors30d,
    rankingGroups3PlusAuthors30d,
    rankingBoardPosts30d,
    calendarCheckins7d,
    calendarMembers7d,
    calendarChallenges7d,
    weeklyBoostPosts7d,
    weeklyBoostAuthors7d,
    weeklyBoostReactions7d,
  };
}
