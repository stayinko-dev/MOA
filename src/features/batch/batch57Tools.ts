/**
 * Batch unit 57 pure logic, six units in one PR, no migration:
 * 1. Home challenge today list: joined active challenges I
 *    have not checked into today, ending-soon and streak
 *    facts from rows already loaded. Seeds never count.
 * 2. Explore new groups: real groups created in the last
 *    30 days, newest first, with join policy and upcoming
 *    meetup facts. Samples, seeds and archived excluded.
 * 3. Meetup attendee interest matching: how my declared
 *    interests match each attendee's declared interests,
 *    best matches first. Unknown interests stay unknown.
 * 4. Group board popular topics: hashtags members wrote
 *    on board posts (30 days) plus board categories.
 *    Announcements are counted apart, never as topics.
 * 5. Challenge check-in weekday pattern: my non-rejected
 *    check-in dates by weekday, strongest and quietest
 *    day. Dates only; no invented schedule advice.
 * 6. My saved posts weekly summary: saved posts by the
 *    post's own age (save time is not loaded), topics,
 *    authors and photo share over the loaded rows.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, bodies, topics
 * and interest names are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function within(value: string, since: number, now: Date): boolean {
  const time = timeOf(value);
  return Number.isFinite(time) && time >= since && time <= now.getTime();
}

function dayNumber(key: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(key ?? '');
  if (!match) return null;
  return Math.floor(Date.UTC(
    Number(match[1]), Number(match[2]) - 1, Number(match[3])) / DAY_MS);
}

function todayKeyOf(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// --- 1. Home challenge today list ------------------------------------

export type TodayChallengeRow = {
  id: string;
  title: string;
  topic: string;
  daysLeft: number;
  streak: number;
  participantCount: number;
};

export type TodayChallengeTodo = {
  rows: TodayChallengeRow[];
  todoCount: number;
  doneCount: number;
  joinedActive: number;
  endingSoon: number;
  streakAtRisk: number;
  quiet: boolean;
};

export function summarizeTodayChallengeTodo(input: {
  challenges: {
    id: string; title: string; topic: string; phase: string;
    joined: boolean; checkedInToday: boolean; endsOn: string;
    myStreak: number; participantCount: number; seed?: boolean;
  }[];
  now?: Date;
}): TodayChallengeTodo {
  const now = input.now ?? new Date();
  const today = dayNumber(todayKeyOf(now)) ?? 0;
  const joined = input.challenges.filter(
    (challenge) => !challenge.seed && challenge.joined
      && challenge.phase === 'active');
  const rows = joined
    .filter((challenge) => !challenge.checkedInToday)
    .map((challenge) => ({
      id: challenge.id,
      title: challenge.title,
      topic: challenge.topic,
      daysLeft: Math.max(
        0, (dayNumber(challenge.endsOn) ?? today) - today),
      streak: Math.max(0, challenge.myStreak),
      participantCount: Math.max(0, challenge.participantCount),
    }))
    .sort((a, b) => a.daysLeft - b.daysLeft
      || b.streak - a.streak || b.participantCount - a.participantCount)
    .slice(0, 4);
  return {
    rows,
    todoCount: joined.filter((c) => !c.checkedInToday).length,
    doneCount: joined.filter((c) => c.checkedInToday).length,
    joinedActive: joined.length,
    endingSoon: joined.filter((c) => {
      const end = dayNumber(c.endsOn);
      return end !== null && end - today >= 0 && end - today <= 3;
    }).length,
    streakAtRisk: joined.filter(
      (c) => !c.checkedInToday && c.myStreak >= 3).length,
    quiet: joined.length === 0,
  };
}

// --- 2. Explore new groups -------------------------------------------

export type NewGroupRow = {
  id: string;
  name: string;
  topic: string;
  ageDays: number;
  openJoin: boolean;
  upcomingCount: number;
  member: boolean;
};

export type NewGroups = {
  rows: NewGroupRow[];
  total30d: number;
  total7d: number;
  openJoin: number;
  withUpcoming: number;
  quiet: boolean;
};

export function summarizeNewGroups(input: {
  groups: {
    id: string; name: string; topic: string; joinPolicy: string;
    upcomingCount: number; member: boolean; sample: boolean;
    seed?: boolean; createdAt?: string; status?: string;
  }[];
  now?: Date;
}): NewGroups {
  const now = input.now ?? new Date();
  const fresh = input.groups
    .filter((group) => !group.sample && !group.seed
      && group.status !== 'archived' && group.createdAt
      && within(group.createdAt, now.getTime() - 30 * DAY_MS, now))
    .map((group) => ({
      id: group.id,
      name: group.name,
      topic: group.topic,
      ageDays: Math.max(0, Math.floor(
        (now.getTime() - timeOf(group.createdAt as string)) / DAY_MS)),
      openJoin: group.joinPolicy === 'open',
      upcomingCount: Math.max(0, group.upcomingCount),
      member: group.member,
      created: timeOf(group.createdAt as string),
    }))
    .sort((a, b) => b.created - a.created
      || b.upcomingCount - a.upcomingCount);
  return {
    rows: fresh.slice(0, 4).map(({ created, ...row }) => row),
    total30d: fresh.length,
    total7d: fresh.filter((group) => group.ageDays < 7).length,
    openJoin: fresh.filter((group) => group.openJoin).length,
    withUpcoming: fresh.filter(
      (group) => group.upcomingCount > 0).length,
    quiet: fresh.length === 0,
  };
}

// --- 3. Meetup attendee interest matching ----------------------------

export type InterestMatchRow = {
  userId: string;
  displayName: string;
  shared: string[];
  score: number;
};

export type AttendeeInterestMatching = {
  rows: InterestMatchRow[];
  attendees: number;
  withInterests: number;
  matched: number;
  unmatched: number;
  topShared: { interest: string; count: number }[];
  myInterestCount: number;
  quiet: boolean;
};

export function summarizeAttendeeInterestMatching(input: {
  attendees: {
    userId: string; displayName: string; interests: string[];
  }[];
  myUserId: string | null;
  myInterests: string[];
}): AttendeeInterestMatching {
  const mine = [...new Set(
    input.myInterests.map((item) => item.trim()).filter(Boolean))];
  const others = input.attendees.filter(
    (attendee) => attendee.userId !== input.myUserId);
  const seen = new Set<string>();
  const unique = others.filter((attendee) => {
    if (seen.has(attendee.userId)) return false;
    seen.add(attendee.userId);
    return true;
  });
  const sharedCounts = new Map<string, number>();
  const scored = unique.map((attendee) => {
    const theirs = [...new Set(
      attendee.interests.map((item) => item.trim()).filter(Boolean))];
    const shared = mine.filter((interest) => theirs.includes(interest));
    for (const interest of shared) {
      sharedCounts.set(interest, (sharedCounts.get(interest) ?? 0) + 1);
    }
    return {
      userId: attendee.userId,
      displayName: attendee.displayName,
      shared,
      score: shared.length,
      hasInterests: theirs.length > 0,
    };
  });
  const matched = scored.filter((row) => row.score > 0);
  return {
    rows: matched
      .sort((a, b) => b.score - a.score
        || a.displayName.localeCompare(b.displayName))
      .slice(0, 4)
      .map(({ hasInterests, ...row }) => row),
    attendees: unique.length,
    withInterests: scored.filter((row) => row.hasInterests).length,
    matched: matched.length,
    unmatched: scored.filter(
      (row) => row.hasInterests && row.score === 0).length,
    topShared: [...sharedCounts.entries()]
      .map(([interest, count]) => ({ interest, count }))
      .sort((a, b) => b.count - a.count
        || a.interest.localeCompare(b.interest))
      .slice(0, 4),
    myInterestCount: mine.length,
    quiet: mine.length === 0 || unique.length === 0,
  };
}

// --- 4. Group board popular topics -----------------------------------

export type BoardTopicRow = {
  tag: string;
  posts: number;
  authors: number;
  recent7d: number;
};

export type BoardPopularTopics = {
  rows: BoardTopicRow[];
  boardPosts30d: number;
  taggedPosts30d: number;
  announcements30d: number;
  categories: { category: string; posts: number }[];
  quiet: boolean;
};

const HASHTAG = /#([\p{L}\p{N}_]{1,30})/gu;

export function summarizeBoardPopularTopics(input: {
  posts: {
    userId: string; body: string; createdAt: string;
    kind: string; category: string;
  }[];
  now?: Date;
}): BoardPopularTopics {
  const now = input.now ?? new Date();
  const since30d = now.getTime() - 30 * DAY_MS;
  const since7d = now.getTime() - 7 * DAY_MS;
  const recent = input.posts.filter(
    (post) => within(post.createdAt, since30d, now));
  const board = recent.filter((post) => post.kind !== 'announcement');
  const byTag = new Map<string, {
    posts: number; authors: Set<string>; recent7d: number;
  }>();
  let taggedPosts = 0;
  for (const post of board) {
    const tags = [...new Set(
      [...post.body.matchAll(HASHTAG)]
        .map((match) => match[1].toLowerCase())
        // Internal announcement markers are not member topics.
        .filter((tag) => !tag.startsWith('moa')))];
    if (tags.length > 0) taggedPosts += 1;
    for (const tag of tags) {
      const entry = byTag.get(tag)
        ?? { posts: 0, authors: new Set<string>(), recent7d: 0 };
      entry.posts += 1;
      entry.authors.add(post.userId);
      if (within(post.createdAt, since7d, now)) entry.recent7d += 1;
      byTag.set(tag, entry);
    }
  }
  const byCategory = new Map<string, number>();
  for (const post of board) {
    byCategory.set(
      post.category, (byCategory.get(post.category) ?? 0) + 1);
  }
  return {
    rows: [...byTag.entries()]
      .map(([tag, entry]) => ({
        tag,
        posts: entry.posts,
        authors: entry.authors.size,
        recent7d: entry.recent7d,
      }))
      .sort((a, b) => b.posts - a.posts || b.recent7d - a.recent7d
        || a.tag.localeCompare(b.tag))
      .slice(0, 5),
    boardPosts30d: board.length,
    taggedPosts30d: taggedPosts,
    announcements30d: recent.length - board.length,
    categories: [...byCategory.entries()]
      .map(([category, posts]) => ({ category, posts }))
      .sort((a, b) => b.posts - a.posts),
    quiet: board.length === 0,
  };
}

// --- 5. Challenge check-in weekday pattern ---------------------------

export type CheckinWeekdayPattern = {
  /** Index 0 = Sunday .. 6 = Saturday. */
  byWeekday: number[];
  total: number;
  strongest: number | null;
  quietest: number | null;
  weekendShare: number;
  activeWeekdays: number;
  quiet: boolean;
};

export function summarizeCheckinWeekdayPattern(input: {
  checkedDates: string[];
}): CheckinWeekdayPattern {
  const byWeekday = [0, 0, 0, 0, 0, 0, 0];
  const unique = [...new Set(input.checkedDates)];
  let total = 0;
  for (const key of unique) {
    const day = dayNumber(key);
    if (day === null) continue;
    // 1970-01-01 (day 0) was a Thursday (weekday 4).
    byWeekday[(((day + 4) % 7) + 7) % 7] += 1;
    total += 1;
  }
  let strongest: number | null = null;
  let quietest: number | null = null;
  if (total > 0) {
    strongest = byWeekday.indexOf(Math.max(...byWeekday));
    quietest = byWeekday.indexOf(Math.min(...byWeekday));
  }
  return {
    byWeekday,
    total,
    strongest,
    quietest,
    weekendShare: total === 0 ? 0
      : Math.round(((byWeekday[0] + byWeekday[6]) / total) * 100),
    activeWeekdays: byWeekday.filter((count) => count > 0).length,
    quiet: total === 0,
  };
}

// --- 6. My saved posts weekly summary --------------------------------

export type SavedWeeklySummary = {
  total: number;
  posted7d: number;
  posted30d: number;
  older: number;
  authors: number;
  photoPosts: number;
  reactions: number;
  topTopics: { topic: string; posts: number }[];
  quiet: boolean;
};

export function summarizeSavedWeekly(input: {
  posts: {
    authorId: string; createdAt: string; topics: string[];
    imageUrls: string[]; likeCount: number; commentCount: number;
    sample: boolean;
  }[];
  now?: Date;
}): SavedWeeklySummary {
  const now = input.now ?? new Date();
  const real = input.posts.filter((post) => !post.sample);
  const byTopic = new Map<string, number>();
  for (const post of real) {
    for (const topic of new Set(post.topics)) {
      byTopic.set(topic, (byTopic.get(topic) ?? 0) + 1);
    }
  }
  const posted7d = real.filter(
    (post) => within(post.createdAt, now.getTime() - 7 * DAY_MS, now),
  ).length;
  const posted30d = real.filter(
    (post) => within(post.createdAt, now.getTime() - 30 * DAY_MS, now),
  ).length;
  return {
    total: real.length,
    posted7d,
    posted30d,
    older: real.length - posted30d,
    authors: new Set(real.map((post) => post.authorId)).size,
    photoPosts: real.filter((post) => post.imageUrls.length > 0).length,
    reactions: real.reduce(
      (sum, post) => sum + Math.max(0, post.likeCount)
        + Math.max(0, post.commentCount), 0),
    topTopics: [...byTopic.entries()]
      .map(([topic, posts]) => ({ topic, posts }))
      .sort((a, b) => b.posts - a.posts
        || a.topic.localeCompare(b.topic))
      .slice(0, 4),
    quiet: real.length === 0,
  };
}

// --- Admin aggregates ------------------------------------------------

export type Batch57AdminMetrics = {
  todoActiveChallenges: number | null;
  todoActiveParticipants: number | null;
  todoCheckinsToday: number | null;
  newGroups30d: number | null;
  newGroups7d: number | null;
  newGroupsOpenJoin: number | null;
  matchMeetupsUpcoming: number | null;
  matchPairsUpcoming: number | null;
  matchAttendeesUpcoming: number | null;
  boardTopicPosts30d: number | null;
  boardTopicGroups30d: number | null;
  boardTopicKinds30d: number | null;
  weekdayCheckins30d: number | null;
  weekdayCheckinMembers30d: number | null;
  weekdayActiveChallenges: number | null;
  savedPosts7d: number | null;
  savedMembers7d: number | null;
  savedDistinctPosts7d: number | null;
};

export const BATCH57_ADMIN_UNAVAILABLE: Batch57AdminMetrics = {
  todoActiveChallenges: null,
  todoActiveParticipants: null,
  todoCheckinsToday: null,
  newGroups30d: null,
  newGroups7d: null,
  newGroupsOpenJoin: null,
  matchMeetupsUpcoming: null,
  matchPairsUpcoming: null,
  matchAttendeesUpcoming: null,
  boardTopicPosts30d: null,
  boardTopicGroups30d: null,
  boardTopicKinds30d: null,
  weekdayCheckins30d: null,
  weekdayCheckinMembers30d: null,
  weekdayActiveChallenges: null,
  savedPosts7d: null,
  savedMembers7d: null,
  savedDistinctPosts7d: null,
};

export function summarizeBatch57AdminMetrics(input: {
  challenges: {
    id: string; startsOn: string; endsOn: string; seed?: boolean;
  }[] | null;
  participants: { challengeId: string; userId: string }[] | null;
  checkins: {
    challengeId: string; userId: string; checkinDate: string;
  }[] | null;
  communities: {
    id: string; status: string; joinPolicy: string | null;
    createdAt: string | null; seed?: boolean;
  }[] | null;
  /** False when join_policy/created_at could not be read. */
  communityDetailKnown: boolean;
  events: {
    id: string; startsAt: string; seed?: boolean;
  }[] | null;
  rsvps: { eventId: string; userId: string; status: string }[] | null;
  profiles: { id: string; interests: string[] }[] | null;
  boardPosts: {
    communityId: string; category: string | null; createdAt: string;
  }[] | null;
  /** False when the board category column could not be read. */
  boardCategoryKnown: boolean;
  saved: { userId: string; postId: string; createdAt: string }[] | null;
  now?: Date;
}): Batch57AdminMetrics {
  const now = input.now ?? new Date();
  const since7d = now.getTime() - 7 * DAY_MS;
  const since30d = now.getTime() - 30 * DAY_MS;
  const today = dayNumber(todayKeyOf(now)) ?? 0;

  let todoActiveChallenges: number | null = null;
  let todoActiveParticipants: number | null = null;
  let todoCheckinsToday: number | null = null;
  let weekdayActiveChallenges: number | null = null;
  const activeIds = new Set<string>();
  if (input.challenges) {
    for (const challenge of input.challenges) {
      if (challenge.seed) continue;
      const start = dayNumber(challenge.startsOn);
      const end = dayNumber(challenge.endsOn);
      if (start !== null && end !== null
        && start <= today && end >= today) {
        activeIds.add(challenge.id);
      }
    }
    todoActiveChallenges = activeIds.size;
    weekdayActiveChallenges = activeIds.size;
    if (input.participants) {
      todoActiveParticipants = new Set(input.participants
        .filter((row) => activeIds.has(row.challengeId))
        .map((row) => `${row.challengeId}:${row.userId}`)).size;
    }
    if (input.checkins) {
      todoCheckinsToday = input.checkins.filter(
        (row) => activeIds.has(row.challengeId)
          && dayNumber(row.checkinDate) === today).length;
    }
  }

  let weekdayCheckins30d: number | null = null;
  let weekdayCheckinMembers30d: number | null = null;
  if (input.checkins) {
    const recent = input.checkins.filter((row) => {
      const day = dayNumber(row.checkinDate);
      return day !== null && day > today - 30 && day <= today;
    });
    weekdayCheckins30d = recent.length;
    weekdayCheckinMembers30d = new Set(
      recent.map((row) => row.userId).filter(Boolean)).size;
  }

  let newGroups30d: number | null = null;
  let newGroups7d: number | null = null;
  let newGroupsOpenJoin: number | null = null;
  if (input.communities && input.communityDetailKnown) {
    const fresh = input.communities.filter((community) =>
      !community.seed && community.status !== 'archived'
      && community.createdAt
      && within(community.createdAt, since30d, now));
    newGroups30d = fresh.length;
    newGroups7d = fresh.filter(
      (community) => within(
        community.createdAt as string, since7d, now)).length;
    newGroupsOpenJoin = fresh.filter(
      (community) => community.joinPolicy === 'open').length;
  }

  let matchMeetupsUpcoming: number | null = null;
  let matchPairsUpcoming: number | null = null;
  let matchAttendeesUpcoming: number | null = null;
  if (input.events && input.rsvps && input.profiles) {
    const upcomingIds = new Set(input.events
      .filter((event) => !event.seed
        && Number.isFinite(timeOf(event.startsAt))
        && timeOf(event.startsAt) >= now.getTime())
      .map((event) => event.id));
    const interestsByUser = new Map(input.profiles.map(
      (profile) => [profile.id,
        new Set(profile.interests.map((item) => item.trim())
          .filter(Boolean))]));
    const goingByEvent = new Map<string, string[]>();
    for (const rsvp of input.rsvps) {
      if (rsvp.status !== 'going' || !upcomingIds.has(rsvp.eventId)) {
        continue;
      }
      const list = goingByEvent.get(rsvp.eventId) ?? [];
      if (!list.includes(rsvp.userId)) list.push(rsvp.userId);
      goingByEvent.set(rsvp.eventId, list);
    }
    let meetups = 0;
    let pairs = 0;
    let attendees = 0;
    for (const userIds of goingByEvent.values()) {
      const withInterests = userIds.filter(
        (userId) => (interestsByUser.get(userId)?.size ?? 0) > 0);
      attendees += withInterests.length;
      let eventPairs = 0;
      for (let i = 0; i < withInterests.length; i += 1) {
        for (let j = i + 1; j < withInterests.length; j += 1) {
          const a = interestsByUser.get(withInterests[i]) as Set<string>;
          const b = interestsByUser.get(withInterests[j]) as Set<string>;
          if ([...a].some((interest) => b.has(interest))) {
            eventPairs += 1;
          }
        }
      }
      if (eventPairs > 0) meetups += 1;
      pairs += eventPairs;
    }
    matchMeetupsUpcoming = meetups;
    matchPairsUpcoming = pairs;
    matchAttendeesUpcoming = attendees;
  }

  let boardTopicPosts30d: number | null = null;
  let boardTopicGroups30d: number | null = null;
  let boardTopicKinds30d: number | null = null;
  if (input.boardPosts) {
    const recent = input.boardPosts.filter(
      (post) => within(post.createdAt, since30d, now));
    boardTopicPosts30d = recent.length;
    boardTopicGroups30d = new Set(
      recent.map((post) => post.communityId).filter(Boolean)).size;
    if (input.boardCategoryKnown) {
      boardTopicKinds30d = new Set(
        recent.map((post) => post.category).filter(Boolean)).size;
    }
  }

  let savedPosts7d: number | null = null;
  let savedMembers7d: number | null = null;
  let savedDistinctPosts7d: number | null = null;
  if (input.saved) {
    const recent = input.saved.filter(
      (row) => within(row.createdAt, since7d, now));
    savedPosts7d = recent.length;
    savedMembers7d = new Set(
      recent.map((row) => row.userId).filter(Boolean)).size;
    savedDistinctPosts7d = new Set(
      recent.map((row) => row.postId).filter(Boolean)).size;
  }

  return {
    todoActiveChallenges,
    todoActiveParticipants,
    todoCheckinsToday,
    newGroups30d,
    newGroups7d,
    newGroupsOpenJoin,
    matchMeetupsUpcoming,
    matchPairsUpcoming,
    matchAttendeesUpcoming,
    boardTopicPosts30d,
    boardTopicGroups30d,
    boardTopicKinds30d,
    weekdayCheckins30d,
    weekdayCheckinMembers30d,
    weekdayActiveChallenges,
    savedPosts7d,
    savedMembers7d,
    savedDistinctPosts7d,
  };
}
