/**
 * Batch unit 72 pure logic, six units in one PR, no migration:
 * 1. Home my-challenge deadlines: joined real challenges
 *    ending within 7 days, soonest first, with today's
 *    check-in still open called out. Sample/seed and
 *    already-ended challenges never count.
 * 2. Explore group topic ranking: real groups ranked by
 *    topic activity (upcoming meetups first). Member
 *    counts are only summed where readable; unreadable
 *    counts stay unknown instead of a fake 0.
 * 3. Attendee region ranking: declared profile cities
 *    ranked by attendee count, with pairs and shared
 *    interest kinds per region. A city an attendee did
 *    not declare (or keeps private) is never guessed.
 * 4. Group board category trend: board posts per category
 *    in the last 28 days against the prior 28, with
 *    authors and photo posts. Announcements are counted
 *    apart, never as a category.
 * 5. Participant region ranking: declared cities ranked
 *    by participants, with check-ins, completions and
 *    average progress per region. Private profiles stay
 *    unknown to others.
 * 6. My meetup week summary: my going/waitlisted/hosting
 *    meetups in the next 7 days against the past 7,
 *    from my RSVP rows. Past rows are planned meetups,
 *    not verified attendance, and the panel says so.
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

/** Whole calendar days from today (local) to a YYYY-MM-DD date. */
function daysUntilDate(value: string, now: Date): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) {
    const time = timeOf(value);
    if (!Number.isFinite(time)) return null;
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const target = new Date(time);
    target.setHours(0, 0, 0, 0);
    return Math.round((target.getTime() - start.getTime()) / DAY_MS);
  }
  const target = new Date(
    Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - start.getTime()) / DAY_MS);
}

// --- 1. Home my-challenge deadlines -----------------------------------

export type MyChallengeDeadlineRow = {
  id: string;
  title: string;
  topic: string;
  endsOn: string;
  daysLeft: number;
  progress: number;
  checkinCount: number;
  totalDays: number;
  remainingDays: number;
  checkedInToday: boolean;
  streak: number;
  participantCount: number;
};

export type MyChallengeDeadlines = {
  rows: MyChallengeDeadlineRow[];
  closing: number;
  endingToday: number;
  endingTomorrow: number;
  notCheckedToday: number;
  streakAtRisk: number;
  averageProgress: number;
  quiet: boolean;
};

export function summarizeMyChallengeDeadlines(input: {
  challenges: {
    id: string; title: string; topic: string; endsOn: string;
    totalDays: number; participantCount: number;
    joined: boolean; myCheckinCount: number; myProgress: number;
    myStreak: number; checkedInToday: boolean;
    completedByMe: boolean; seed?: boolean;
  }[];
  now?: Date;
}): MyChallengeDeadlines {
  const now = input.now ?? new Date();
  const seen = new Set<string>();
  const rows: MyChallengeDeadlineRow[] = [];
  for (const challenge of input.challenges) {
    if (!challenge.id || seen.has(challenge.id) || !challenge.joined
      || challenge.seed) continue;
    seen.add(challenge.id);
    const daysLeft = daysUntilDate(challenge.endsOn, now);
    if (daysLeft === null || daysLeft < 0 || daysLeft > 7) continue;
    rows.push({
      id: challenge.id,
      title: challenge.title,
      topic: norm(challenge.topic),
      endsOn: challenge.endsOn,
      daysLeft,
      progress: Math.max(0, Math.min(100,
        Math.round(challenge.myProgress || 0))),
      checkinCount: Math.max(0, challenge.myCheckinCount || 0),
      totalDays: Math.max(0, challenge.totalDays || 0),
      remainingDays: Math.max(0,
        (challenge.totalDays || 0)
        - Math.max(0, challenge.myCheckinCount || 0)),
      checkedInToday: challenge.checkedInToday,
      streak: Math.max(0, challenge.myStreak || 0),
      participantCount: Math.max(0, challenge.participantCount || 0),
    });
  }
  rows.sort((a, b) => a.daysLeft - b.daysLeft
    || Number(a.checkedInToday) - Number(b.checkedInToday)
    || b.streak - a.streak
    || a.title.localeCompare(b.title));
  const closing = rows.length;
  return {
    rows: rows.slice(0, 4),
    closing,
    endingToday: rows.filter((row) => row.daysLeft === 0).length,
    endingTomorrow: rows.filter((row) => row.daysLeft === 1).length,
    notCheckedToday: rows.filter((row) => !row.checkedInToday).length,
    streakAtRisk: rows.filter(
      (row) => !row.checkedInToday && row.streak >= 3).length,
    averageProgress: closing === 0 ? 0
      : Math.round(rows.reduce((sum, row) => sum + row.progress, 0)
        / closing),
    quiet: closing === 0,
  };
}

// --- 2. Explore group topic ranking -----------------------------------

export type GroupTopicRankRow = {
  topic: string;
  groups: number;
  upcoming: number;
  past: number;
  knownMembers: number;
  memberKnownGroups: number;
  openJoin: number;
  new30d: number;
  myGroups: number;
  score: number;
  nextGroupId: string;
  nextGroupName: string;
};

export type GroupTopicRank = {
  rows: GroupTopicRankRow[];
  groups: number;
  kinds: number;
  upcoming: number;
  openJoin: number;
  quiet: boolean;
};

export function summarizeGroupTopicRank(input: {
  groups: {
    id: string; name: string; topic: string; joinPolicy: string;
    memberCount: number | null; upcomingCount: number;
    pastCount: number; member: boolean; sample: boolean;
    seed?: boolean; createdAt?: string; status?: string;
  }[];
  now?: Date;
}): GroupTopicRank {
  const now = input.now ?? new Date();
  const since30 = now.getTime() - 30 * DAY_MS;
  type Entry = Omit<GroupTopicRankRow, 'score'> & {
    bestUpcoming: number;
  };
  const byTopic = new Map<string, Entry>();
  const seen = new Set<string>();
  let groups = 0;
  let upcoming = 0;
  let openJoin = 0;
  for (const group of input.groups) {
    if (!group.id || seen.has(group.id) || group.sample || group.seed
      || group.status === 'archived') continue;
    seen.add(group.id);
    const topic = norm(group.topic) || 'other';
    groups += 1;
    upcoming += Math.max(0, group.upcomingCount || 0);
    if (group.joinPolicy === 'open') openJoin += 1;
    const entry = byTopic.get(topic) ?? {
      topic, groups: 0, upcoming: 0, past: 0, knownMembers: 0,
      memberKnownGroups: 0, openJoin: 0, new30d: 0, myGroups: 0,
      nextGroupId: group.id, nextGroupName: group.name,
      bestUpcoming: -1,
    };
    entry.groups += 1;
    entry.upcoming += Math.max(0, group.upcomingCount || 0);
    entry.past += Math.max(0, group.pastCount || 0);
    if (group.memberCount !== null && group.memberCount !== undefined) {
      entry.knownMembers += Math.max(0, group.memberCount);
      entry.memberKnownGroups += 1;
    }
    if (group.joinPolicy === 'open') entry.openJoin += 1;
    if (group.member) entry.myGroups += 1;
    if (group.createdAt) {
      const time = timeOf(group.createdAt);
      if (Number.isFinite(time) && time >= since30
        && time <= now.getTime()) entry.new30d += 1;
    }
    if ((group.upcomingCount || 0) > entry.bestUpcoming) {
      entry.bestUpcoming = group.upcomingCount || 0;
      entry.nextGroupId = group.id;
      entry.nextGroupName = group.name;
    }
    byTopic.set(topic, entry);
  }
  const rows = [...byTopic.values()]
    .map(({ bestUpcoming: _best, ...entry }): GroupTopicRankRow => ({
      ...entry,
      score: entry.upcoming * 3 + entry.groups + entry.new30d,
    }))
    .sort((a, b) => b.score - a.score
      || b.groups - a.groups
      || a.topic.localeCompare(b.topic))
    .slice(0, 5);
  return {
    rows,
    groups,
    kinds: byTopic.size,
    upcoming,
    openJoin,
    quiet: groups === 0,
  };
}

// --- 3. Attendee region ranking ---------------------------------------

export type AttendeeRegionRankRow = {
  city: string;
  attendees: number;
  sharePercent: number;
  pairs: number;
  interestKinds: number;
  mine: boolean;
};

export type AttendeeRegionRank = {
  rows: AttendeeRegionRankRow[];
  attendees: number;
  known: number;
  unknown: number;
  kinds: number;
  sameAsMe: number;
  quiet: boolean;
};

export function summarizeAttendeeRegionRank(input: {
  attendees: {
    userId: string; city: string; interests: string[]; mine: boolean;
  }[];
  myCity: string;
}): AttendeeRegionRank {
  const myCity = norm(input.myCity);
  const byCity = new Map<string, {
    city: string; attendees: number; interests: Set<string>;
  }>();
  const seen = new Set<string>();
  let attendees = 0;
  let known = 0;
  for (const attendee of input.attendees) {
    if (!attendee.userId || seen.has(attendee.userId)) continue;
    seen.add(attendee.userId);
    attendees += 1;
    const city = attendee.city.trim();
    if (!city) continue;
    known += 1;
    const key = norm(city);
    const entry = byCity.get(key) ?? {
      city, attendees: 0, interests: new Set<string>(),
    };
    entry.attendees += 1;
    for (const interest of attendee.interests) {
      const value = norm(interest);
      if (value) entry.interests.add(value);
    }
    byCity.set(key, entry);
  }
  const rows = [...byCity.values()]
    .map((entry): AttendeeRegionRankRow => ({
      city: entry.city,
      attendees: entry.attendees,
      sharePercent: known === 0 ? 0
        : Math.round((entry.attendees / known) * 100),
      pairs: (entry.attendees * (entry.attendees - 1)) / 2,
      interestKinds: entry.interests.size,
      mine: myCity !== '' && norm(entry.city) === myCity,
    }))
    .sort((a, b) => b.attendees - a.attendees
      || Number(b.mine) - Number(a.mine)
      || a.city.localeCompare(b.city))
    .slice(0, 5);
  return {
    rows,
    attendees,
    known,
    unknown: attendees - known,
    kinds: byCity.size,
    sameAsMe: myCity === '' ? 0
      : byCity.get(myCity)?.attendees ?? 0,
    quiet: known === 0,
  };
}

// --- 4. Group board category trend ------------------------------------

export type BoardCategoryTrendRow = {
  category: string;
  posts28d: number;
  postsPrior28d: number;
  authors28d: number;
  photo28d: number;
  sharePercent: number;
  direction: 'up' | 'down' | 'flat' | 'new';
};

export type BoardCategoryTrend = {
  rows: BoardCategoryTrendRow[];
  posts28d: number;
  postsPrior28d: number;
  authors28d: number;
  announcements28d: number;
  kinds: number;
  quiet: boolean;
};

export function summarizeBoardCategoryTrend(input: {
  posts: {
    id: string; userId: string; kind: string; category: string;
    photoUrl: string | null; createdAt: string;
  }[];
  now?: Date;
}): BoardCategoryTrend {
  const now = input.now ?? new Date();
  const since28 = now.getTime() - 28 * DAY_MS;
  const since56 = now.getTime() - 56 * DAY_MS;
  type Entry = {
    category: string; posts28d: number; postsPrior28d: number;
    authors: Set<string>; photo28d: number;
  };
  const byCategory = new Map<string, Entry>();
  const seen = new Set<string>();
  const authors28d = new Set<string>();
  let posts28d = 0;
  let postsPrior28d = 0;
  let announcements28d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id)) continue;
    seen.add(post.id);
    const time = timeOf(post.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()
      || time < since56) continue;
    const recent = time >= since28;
    if (post.kind === 'announcement') {
      if (recent) announcements28d += 1;
      continue;
    }
    const category = norm(post.category) || 'general';
    const entry = byCategory.get(category) ?? {
      category, posts28d: 0, postsPrior28d: 0,
      authors: new Set<string>(), photo28d: 0,
    };
    if (recent) {
      entry.posts28d += 1;
      posts28d += 1;
      if (post.userId) {
        entry.authors.add(post.userId);
        authors28d.add(post.userId);
      }
      if (post.photoUrl) entry.photo28d += 1;
    } else {
      entry.postsPrior28d += 1;
      postsPrior28d += 1;
    }
    byCategory.set(category, entry);
  }
  const rows = [...byCategory.values()]
    .filter((entry) => entry.posts28d > 0 || entry.postsPrior28d > 0)
    .map((entry): BoardCategoryTrendRow => ({
      category: entry.category,
      posts28d: entry.posts28d,
      postsPrior28d: entry.postsPrior28d,
      authors28d: entry.authors.size,
      photo28d: entry.photo28d,
      sharePercent: posts28d === 0 ? 0
        : Math.round((entry.posts28d / posts28d) * 100),
      direction: entry.postsPrior28d === 0 && entry.posts28d > 0
        ? 'new' as const
        : entry.posts28d > entry.postsPrior28d ? 'up' as const
          : entry.posts28d < entry.postsPrior28d ? 'down' as const
            : 'flat' as const,
    }))
    .sort((a, b) => b.posts28d - a.posts28d
      || b.postsPrior28d - a.postsPrior28d
      || a.category.localeCompare(b.category))
    .slice(0, 5);
  return {
    rows,
    posts28d,
    postsPrior28d,
    authors28d: authors28d.size,
    announcements28d,
    kinds: byCategory.size,
    quiet: posts28d === 0 && postsPrior28d === 0,
  };
}

// --- 5. Participant region ranking ------------------------------------

export type ParticipantRegionRankRow = {
  city: string;
  participants: number;
  sharePercent: number;
  checkins: number;
  completed: number;
  averageProgress: number;
  mine: boolean;
};

export type ParticipantRegionRank = {
  rows: ParticipantRegionRankRow[];
  participants: number;
  known: number;
  unknown: number;
  kinds: number;
  sameAsMe: number;
  quiet: boolean;
};

export function summarizeParticipantRegionRank(input: {
  participants: {
    userId: string; checkinCount: number; progress: number;
    completed: boolean; mine: boolean;
  }[];
  cities: Record<string, string>;
  myCity: string;
}): ParticipantRegionRank {
  const myCity = norm(input.myCity);
  type Entry = {
    city: string; participants: number; checkins: number;
    completed: number; progressSum: number;
  };
  const byCity = new Map<string, Entry>();
  const seen = new Set<string>();
  let participants = 0;
  let known = 0;
  for (const participant of input.participants) {
    if (!participant.userId || seen.has(participant.userId)) continue;
    seen.add(participant.userId);
    participants += 1;
    const city = (input.cities[participant.userId] ?? '').trim();
    if (!city) continue;
    known += 1;
    const key = norm(city);
    const entry = byCity.get(key) ?? {
      city, participants: 0, checkins: 0, completed: 0, progressSum: 0,
    };
    entry.participants += 1;
    entry.checkins += Math.max(0, participant.checkinCount || 0);
    if (participant.completed) entry.completed += 1;
    entry.progressSum += Math.max(0,
      Math.min(100, participant.progress || 0));
    byCity.set(key, entry);
  }
  const rows = [...byCity.values()]
    .map((entry): ParticipantRegionRankRow => ({
      city: entry.city,
      participants: entry.participants,
      sharePercent: known === 0 ? 0
        : Math.round((entry.participants / known) * 100),
      checkins: entry.checkins,
      completed: entry.completed,
      averageProgress: entry.participants === 0 ? 0
        : Math.round(entry.progressSum / entry.participants),
      mine: myCity !== '' && norm(entry.city) === myCity,
    }))
    .sort((a, b) => b.participants - a.participants
      || b.checkins - a.checkins
      || a.city.localeCompare(b.city))
    .slice(0, 5);
  return {
    rows,
    participants,
    known,
    unknown: participants - known,
    kinds: byCity.size,
    sameAsMe: myCity === '' ? 0
      : byCity.get(myCity)?.participants ?? 0,
    quiet: known === 0,
  };
}

// --- 6. My meetup week summary ----------------------------------------

export type MyMeetupWeekRow = {
  id: string;
  title: string;
  communityName: string;
  startsAt: string;
  status: string;
  hosting: boolean;
};

export type MyMeetupWeek = {
  rows: MyMeetupWeekRow[];
  going7d: number;
  goingPrior7d: number;
  waitlisted7d: number;
  hosting7d: number;
  today: number;
  weekend: number;
  groups: number;
  quiet: boolean;
};

export function summarizeMyMeetupWeek(input: {
  meetups: {
    id: string; title: string; communityId: string;
    communityName: string; startsAt: string;
    myStatus: string; hosting: boolean; seed: boolean;
  }[] | null;
  now?: Date;
}): MyMeetupWeek {
  const empty: MyMeetupWeek = {
    rows: [], going7d: 0, goingPrior7d: 0, waitlisted7d: 0,
    hosting7d: 0, today: 0, weekend: 0, groups: 0, quiet: true,
  };
  if (input.meetups === null) return empty;
  const now = input.now ?? new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const weekStart = startOfToday.getTime();
  const weekEnd = weekStart + 7 * DAY_MS;
  const priorStart = weekStart - 7 * DAY_MS;
  const seen = new Set<string>();
  const rows: MyMeetupWeekRow[] = [];
  const groups = new Set<string>();
  let going7d = 0;
  let goingPrior7d = 0;
  let waitlisted7d = 0;
  let hosting7d = 0;
  let today = 0;
  let weekend = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.seed) continue;
    seen.add(meetup.id);
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time)) continue;
    const going = meetup.myStatus === 'going' || meetup.hosting;
    if (time >= priorStart && time < weekStart) {
      if (going) goingPrior7d += 1;
      continue;
    }
    if (time < weekStart || time >= weekEnd) continue;
    if (!going && meetup.myStatus !== 'waitlisted') continue;
    if (going) going7d += 1;
    if (meetup.myStatus === 'waitlisted') waitlisted7d += 1;
    if (meetup.hosting) hosting7d += 1;
    if (meetup.communityId) groups.add(meetup.communityId);
    const date = new Date(time);
    if (time < weekStart + DAY_MS) today += 1;
    if (date.getDay() === 0 || date.getDay() === 6) weekend += 1;
    rows.push({
      id: meetup.id,
      title: meetup.title,
      communityName: meetup.communityName,
      startsAt: meetup.startsAt,
      status: meetup.hosting ? 'hosting' : meetup.myStatus,
      hosting: meetup.hosting,
    });
  }
  rows.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return {
    rows: rows.slice(0, 4),
    going7d,
    goingPrior7d,
    waitlisted7d,
    hosting7d,
    today,
    weekend,
    groups: groups.size,
    quiet: going7d === 0 && waitlisted7d === 0 && goingPrior7d === 0,
  };
}

// --- Admin aggregates -------------------------------------------------

export type Batch72AdminMetrics = {
  challengeDeadlineClosing7d: number | null;
  challengeDeadlineParticipants: number | null;
  challengeDeadlineMembers: number | null;
  groupTopicGroups: number | null;
  groupTopicKinds: number | null;
  groupTopicUpcomingMeetups: number | null;
  attendeeRegionMeetups: number | null;
  attendeeRegionAttendees: number | null;
  attendeeRegionKinds: number | null;
  boardCategoryPosts28d: number | null;
  boardCategoryKinds28d: number | null;
  boardCategoryGroups28d: number | null;
  participantRegionParticipants: number | null;
  participantRegionRankKnown: number | null;
  participantRegionRankKinds: number | null;
  myMeetupWeekGoing7d: number | null;
  myMeetupWeekMembers7d: number | null;
  myMeetupWeekWaitlisted7d: number | null;
};

export const BATCH72_ADMIN_UNAVAILABLE: Batch72AdminMetrics = {
  challengeDeadlineClosing7d: null,
  challengeDeadlineParticipants: null,
  challengeDeadlineMembers: null,
  groupTopicGroups: null,
  groupTopicKinds: null,
  groupTopicUpcomingMeetups: null,
  attendeeRegionMeetups: null,
  attendeeRegionAttendees: null,
  attendeeRegionKinds: null,
  boardCategoryPosts28d: null,
  boardCategoryKinds28d: null,
  boardCategoryGroups28d: null,
  participantRegionParticipants: null,
  participantRegionRankKnown: null,
  participantRegionRankKinds: null,
  myMeetupWeekGoing7d: null,
  myMeetupWeekMembers7d: null,
  myMeetupWeekWaitlisted7d: null,
};

export function summarizeBatch72AdminMetrics(input: {
  challenges: {
    id: string; endsOn: string; seed: boolean;
  }[] | null;
  participants: { challengeId: string; userId: string }[] | null;
  communities: {
    id: string; topic: string; status: string; seed: boolean;
  }[] | null;
  events: {
    id: string; communityId: string; startsAt: string; seed: boolean;
  }[] | null;
  rsvps: { eventId: string; userId: string; status: string }[] | null;
  profiles: {
    id: string; city: string; visibility: string | null;
  }[] | null;
  boardPosts: {
    communityId: string; category: string | null;
    kind: string | null; createdAt: string;
  }[] | null;
  now?: Date;
}): Batch72AdminMetrics {
  const now = input.now ?? new Date();
  const since28 = now.getTime() - 28 * DAY_MS;
  const weekEnd = now.getTime() + 7 * DAY_MS;
  const inWindow = (value: string, since: number) => {
    const time = timeOf(value);
    return Number.isFinite(time) && time >= since
      && time <= now.getTime();
  };

  let challengeDeadlineClosing7d: number | null = null;
  let challengeDeadlineParticipants: number | null = null;
  let challengeDeadlineMembers: number | null = null;
  if (input.challenges !== null) {
    const closing = new Set<string>();
    for (const challenge of input.challenges) {
      if (!challenge.id || challenge.seed || closing.has(challenge.id)) {
        continue;
      }
      const daysLeft = daysUntilDate(challenge.endsOn, now);
      if (daysLeft === null || daysLeft < 0 || daysLeft > 7) continue;
      closing.add(challenge.id);
    }
    challengeDeadlineClosing7d = closing.size;
    if (input.participants !== null) {
      const rows = new Set<string>();
      const members = new Set<string>();
      for (const row of input.participants) {
        if (!row.userId || !closing.has(row.challengeId)) continue;
        rows.add(`${row.challengeId}:${row.userId}`);
        members.add(row.userId);
      }
      challengeDeadlineParticipants = rows.size;
      challengeDeadlineMembers = members.size;
    }
  }

  let groupTopicGroups: number | null = null;
  let groupTopicKinds: number | null = null;
  let groupTopicUpcomingMeetups: number | null = null;
  const activeGroups = new Set<string>();
  if (input.communities !== null) {
    const kinds = new Set<string>();
    for (const community of input.communities) {
      if (!community.id || community.seed
        || community.status === 'archived'
        || activeGroups.has(community.id)) continue;
      activeGroups.add(community.id);
      kinds.add(norm(community.topic) || 'other');
    }
    groupTopicGroups = activeGroups.size;
    groupTopicKinds = kinds.size;
  }

  const upcomingEvents = new Map<string, string>();
  if (input.events !== null) {
    for (const event of input.events) {
      if (!event.id || event.seed || upcomingEvents.has(event.id)) {
        continue;
      }
      const time = timeOf(event.startsAt);
      if (!Number.isFinite(time) || time < now.getTime()) continue;
      upcomingEvents.set(event.id, event.communityId);
    }
    if (input.communities !== null) {
      let count = 0;
      for (const communityId of upcomingEvents.values()) {
        if (activeGroups.has(communityId)) count += 1;
      }
      groupTopicUpcomingMeetups = count;
    }
  }

  const cityById = new Map<string, string>();
  if (input.profiles !== null) {
    for (const profile of input.profiles) {
      if (!profile.id || cityById.has(profile.id)) continue;
      if (profile.visibility === 'private') continue;
      const city = norm(profile.city);
      if (city) cityById.set(profile.id, city);
    }
  }

  let attendeeRegionMeetups: number | null = null;
  let attendeeRegionAttendees: number | null = null;
  let attendeeRegionKinds: number | null = null;
  let myMeetupWeekGoing7d: number | null = null;
  let myMeetupWeekMembers7d: number | null = null;
  let myMeetupWeekWaitlisted7d: number | null = null;
  if (input.events !== null && input.rsvps !== null) {
    const weekEvents = new Set<string>();
    for (const event of input.events) {
      if (!event.id || event.seed) continue;
      const time = timeOf(event.startsAt);
      if (Number.isFinite(time) && time >= now.getTime()
        && time < weekEnd) weekEvents.add(event.id);
    }
    const goingByEvent = new Map<string, Set<string>>();
    const goingRows = new Set<string>();
    const goingMembers = new Set<string>();
    const waitRows = new Set<string>();
    for (const rsvp of input.rsvps) {
      if (!rsvp.userId) continue;
      if (rsvp.status === 'going' && upcomingEvents.has(rsvp.eventId)) {
        const set = goingByEvent.get(rsvp.eventId) ?? new Set<string>();
        set.add(rsvp.userId);
        goingByEvent.set(rsvp.eventId, set);
      }
      if (!weekEvents.has(rsvp.eventId)) continue;
      if (rsvp.status === 'going') {
        goingRows.add(`${rsvp.eventId}:${rsvp.userId}`);
        goingMembers.add(rsvp.userId);
      } else if (rsvp.status === 'waitlisted') {
        waitRows.add(`${rsvp.eventId}:${rsvp.userId}`);
      }
    }
    myMeetupWeekGoing7d = goingRows.size;
    myMeetupWeekMembers7d = goingMembers.size;
    myMeetupWeekWaitlisted7d = waitRows.size;
    if (input.profiles !== null) {
      let meetups = 0;
      const attendees = new Set<string>();
      const kinds = new Set<string>();
      for (const members of goingByEvent.values()) {
        let known = 0;
        for (const userId of members) {
          const city = cityById.get(userId);
          if (!city) continue;
          known += 1;
          attendees.add(userId);
          kinds.add(city);
        }
        if (known >= 2) meetups += 1;
      }
      attendeeRegionMeetups = meetups;
      attendeeRegionAttendees = attendees.size;
      attendeeRegionKinds = kinds.size;
    }
  }

  let boardCategoryPosts28d: number | null = null;
  let boardCategoryKinds28d: number | null = null;
  let boardCategoryGroups28d: number | null = null;
  if (input.boardPosts !== null) {
    let count = 0;
    let categoryKnown = false;
    const kinds = new Set<string>();
    const groups = new Set<string>();
    for (const post of input.boardPosts) {
      if (post.kind === 'announcement'
        || !inWindow(post.createdAt, since28)) continue;
      count += 1;
      if (post.communityId) groups.add(post.communityId);
      if (post.category !== null) {
        categoryKnown = true;
        kinds.add(norm(post.category) || 'general');
      }
    }
    boardCategoryPosts28d = count;
    boardCategoryGroups28d = groups.size;
    boardCategoryKinds28d = categoryKnown ? kinds.size : null;
  }

  let participantRegionParticipants: number | null = null;
  let participantRegionRankKnown: number | null = null;
  let participantRegionRankKinds: number | null = null;
  if (input.participants !== null) {
    const rows = new Set<string>();
    const knownMembers = new Set<string>();
    const kinds = new Set<string>();
    for (const row of input.participants) {
      if (!row.userId || !row.challengeId) continue;
      rows.add(`${row.challengeId}:${row.userId}`);
      const city = cityById.get(row.userId);
      if (input.profiles !== null && city) {
        knownMembers.add(row.userId);
        kinds.add(city);
      }
    }
    participantRegionParticipants = rows.size;
    if (input.profiles !== null) {
      participantRegionRankKnown = knownMembers.size;
      participantRegionRankKinds = kinds.size;
    }
  }

  return {
    challengeDeadlineClosing7d,
    challengeDeadlineParticipants,
    challengeDeadlineMembers,
    groupTopicGroups,
    groupTopicKinds,
    groupTopicUpcomingMeetups,
    attendeeRegionMeetups,
    attendeeRegionAttendees,
    attendeeRegionKinds,
    boardCategoryPosts28d,
    boardCategoryKinds28d,
    boardCategoryGroups28d,
    participantRegionParticipants,
    participantRegionRankKnown,
    participantRegionRankKinds,
    myMeetupWeekGoing7d,
    myMeetupWeekMembers7d,
    myMeetupWeekWaitlisted7d,
  };
}
