/**
 * Batch unit 62 pure logic, six units in one PR, no migration:
 * 1. Home recommended challenges: real challenges I have not
 *    joined, ranked by interest match, participants and timing
 *    with the reasons shown. Seeds, mine and joined never count.
 * 2. Explore new meetups: upcoming real meetups created in the
 *    last 7 days (creation dates read separately; unknown dates
 *    stay unknown). Samples and seeds never count.
 * 3. Meetup attendee activity: posts and comments by the going
 *    attendees in the last 90 days, read as counts only.
 * 4. Group member interests: interests active members declared
 *    on readable profiles. A private profile's interests are
 *    not aggregated for other members; my own row still counts.
 * 5. Challenge participant regions: cities participants declared
 *    on readable profiles, with check-ins and completions per
 *    region. Unknown stays unknown, never guessed.
 * 6. My group activity: my memberships with upcoming meetups,
 *    my going RSVPs and board activity in the last 30 days.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles and bodies
 * are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function dayNumber(key: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(key ?? '');
  if (!match) return null;
  return Math.floor(Date.UTC(
    Number(match[1]), Number(match[2]) - 1, Number(match[3])) / DAY_MS);
}

function localDayOf(time: number): number {
  const date = new Date(time);
  return Math.floor(Date.UTC(
    date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}

// --- 1. Home recommended challenges -----------------------------------

export type RecommendedChallengeReason =
  'interest' | 'popular' | 'startingSoon' | 'running' | 'short';

export type RecommendedChallengeRow = {
  id: string;
  title: string;
  topic: string;
  startsOn: string;
  endsOn: string;
  participantCount: number;
  reasons: RecommendedChallengeReason[];
};

export type RecommendedChallenges = {
  rows: RecommendedChallengeRow[];
  total: number;
  interestMatches: number;
  startingSoon: number;
  running: number;
  participants: number;
  quiet: boolean;
};

export function summarizeRecommendedChallenges(input: {
  challenges: {
    id: string; title: string; topic: string; startsOn: string;
    endsOn: string; totalDays: number; participantCount: number;
    joined: boolean; mine: boolean; seed?: boolean;
  }[];
  interests: string[];
  now?: Date;
}): RecommendedChallenges {
  const now = input.now ?? new Date();
  const today = localDayOf(now.getTime());
  const interests = new Set(input.interests.map(norm).filter(Boolean));
  const scored: (RecommendedChallengeRow & { score: number })[] = [];
  for (const challenge of input.challenges) {
    if (challenge.seed || challenge.joined || challenge.mine) continue;
    const starts = dayNumber(challenge.startsOn);
    const ends = dayNumber(challenge.endsOn);
    if (starts === null || ends === null || ends < today
      || starts > today + 30) continue;
    const participants = Math.max(0, challenge.participantCount);
    const reasons: RecommendedChallengeReason[] = [];
    let score = Math.min(participants, 20);
    if (interests.has(norm(challenge.topic))) {
      reasons.push('interest');
      score += 40;
    }
    if (starts > today && starts <= today + 7) {
      reasons.push('startingSoon');
      score += 15;
    } else if (starts <= today) {
      reasons.push('running');
      score += 10;
    }
    if (participants >= 5) {
      reasons.push('popular');
      score += 10;
    }
    if (challenge.totalDays > 0 && challenge.totalDays <= 14) {
      reasons.push('short');
      score += 5;
    }
    scored.push({
      id: challenge.id,
      title: challenge.title,
      topic: challenge.topic,
      startsOn: challenge.startsOn,
      endsOn: challenge.endsOn,
      participantCount: participants,
      reasons,
      score,
    });
  }
  scored.sort((a, b) => b.score - a.score
    || b.participantCount - a.participantCount
    || a.startsOn.localeCompare(b.startsOn));
  return {
    rows: scored.slice(0, 4).map(({ score: _score, ...row }) => row),
    total: scored.length,
    interestMatches: scored.filter(
      (row) => row.reasons.includes('interest')).length,
    startingSoon: scored.filter(
      (row) => row.reasons.includes('startingSoon')).length,
    running: scored.filter(
      (row) => row.reasons.includes('running')).length,
    participants: scored.reduce(
      (sum, row) => sum + row.participantCount, 0),
    quiet: scored.length === 0,
  };
}

// --- 2. Explore new meetups -------------------------------------------

export type NewMeetupRow = {
  id: string;
  title: string;
  topic: string;
  startsAt: string;
  createdAt: string;
  goingCount: number;
  free: boolean;
  seatsLeft: number | null;
  rsvpedByMe: boolean;
};

export type NewMeetups = {
  rows: NewMeetupRow[];
  total: number;
  createdToday: number;
  free: number;
  going: number;
  topics: number;
  unknownCreated: number;
  quiet: boolean;
};

export function summarizeNewMeetups(input: {
  meetups: {
    id: string; title: string; topic: string; startsAt: string;
    goingCount: number; capacity: number | null; priceKrw: number;
    rsvpedByMe: boolean; sample: boolean; seed?: boolean;
  }[];
  /** Creation dates read separately; a missing id stays unknown. */
  createdAtById: Record<string, string>;
  now?: Date;
}): NewMeetups {
  const now = input.now ?? new Date();
  const today = localDayOf(now.getTime());
  const rows: NewMeetupRow[] = [];
  let unknownCreated = 0;
  for (const meetup of input.meetups) {
    if (meetup.sample || meetup.seed) continue;
    if (!Number.isFinite(timeOf(meetup.startsAt))
      || timeOf(meetup.startsAt) < now.getTime()) continue;
    const createdAt = input.createdAtById[meetup.id];
    if (!createdAt || !Number.isFinite(timeOf(createdAt))) {
      unknownCreated += 1;
      continue;
    }
    if (timeOf(createdAt) <= now.getTime() - 7 * DAY_MS
      || timeOf(createdAt) > now.getTime()) continue;
    rows.push({
      id: meetup.id,
      title: meetup.title,
      topic: meetup.topic,
      startsAt: meetup.startsAt,
      createdAt,
      goingCount: Math.max(0, meetup.goingCount),
      free: meetup.priceKrw <= 0,
      seatsLeft: meetup.capacity === null ? null
        : Math.max(0, meetup.capacity - Math.max(0, meetup.goingCount)),
      rsvpedByMe: meetup.rsvpedByMe,
    });
  }
  rows.sort((a, b) => timeOf(b.createdAt) - timeOf(a.createdAt)
    || timeOf(a.startsAt) - timeOf(b.startsAt));
  return {
    rows: rows.slice(0, 4),
    total: rows.length,
    createdToday: rows.filter(
      (row) => localDayOf(timeOf(row.createdAt)) === today).length,
    free: rows.filter((row) => row.free).length,
    going: rows.reduce((sum, row) => sum + row.goingCount, 0),
    topics: new Set(rows.map((row) => norm(row.topic))
      .filter(Boolean)).size,
    unknownCreated,
    quiet: rows.length === 0,
  };
}

// --- 3. Meetup attendee activity --------------------------------------

export type AttendeeActivityRow = {
  userId: string;
  displayName: string;
  posts30d: number;
  comments30d: number;
  total30d: number;
};

export type AttendeeActivity = {
  rows: AttendeeActivityRow[];
  attendees: number;
  active30d: number;
  active7d: number;
  posts30d: number;
  comments30d: number;
  quietMembers: number;
  quiet: boolean;
};

export function summarizeAttendeeActivity(input: {
  attendees: { userId: string; displayName: string }[];
  posts: { userId: string; createdAt: string }[];
  comments: { userId: string; createdAt: string }[];
  now?: Date;
}): AttendeeActivity {
  const now = input.now ?? new Date();
  const names = new Map<string, string>();
  for (const attendee of input.attendees) {
    if (attendee.userId && !names.has(attendee.userId)) {
      names.set(attendee.userId, attendee.displayName);
    }
  }
  const stats = new Map<string, {
    posts30d: number; comments30d: number; lastActive: number;
  }>();
  const bump = (userId: string, createdAt: string, kind: 'posts' | 'comments') => {
    if (!names.has(userId)) return;
    const time = timeOf(createdAt);
    if (!Number.isFinite(time) || time > now.getTime()
      || time <= now.getTime() - 90 * DAY_MS) return;
    const row = stats.get(userId)
      ?? { posts30d: 0, comments30d: 0, lastActive: 0 };
    if (time > now.getTime() - 30 * DAY_MS) {
      if (kind === 'posts') row.posts30d += 1;
      else row.comments30d += 1;
    }
    row.lastActive = Math.max(row.lastActive, time);
    stats.set(userId, row);
  };
  for (const post of input.posts) bump(post.userId, post.createdAt, 'posts');
  for (const comment of input.comments) {
    bump(comment.userId, comment.createdAt, 'comments');
  }
  const rows = [...stats.entries()]
    .map(([userId, row]) => ({
      userId,
      displayName: names.get(userId) ?? '',
      posts30d: row.posts30d,
      comments30d: row.comments30d,
      total30d: row.posts30d + row.comments30d,
      lastActive: row.lastActive,
    }))
    .filter((row) => row.total30d > 0)
    .sort((a, b) => b.total30d - a.total30d
      || b.lastActive - a.lastActive);
  const posts30d = rows.reduce((sum, row) => sum + row.posts30d, 0);
  const comments30d = rows.reduce((sum, row) => sum + row.comments30d, 0);
  return {
    rows: rows.slice(0, 4).map(({ lastActive: _last, ...row }) => row),
    attendees: names.size,
    active30d: rows.length,
    active7d: [...stats.values()].filter(
      (row) => row.lastActive > now.getTime() - 7 * DAY_MS).length,
    posts30d,
    comments30d,
    quietMembers: names.size - rows.length,
    quiet: names.size === 0 || rows.length === 0,
  };
}

// --- 4. Group member interests ----------------------------------------

export type GroupMemberInterests = {
  rows: { interest: string; members: number; sharePercent: number }[];
  activeMembers: number;
  membersWithInterests: number;
  kinds: number;
  averageInterests: number;
  sharedWithMe: number;
  topSharePercent: number;
  quiet: boolean;
};

export function summarizeGroupMemberInterests(input: {
  members: {
    userId: string; status: string; mine?: boolean;
    interests?: string[]; visibility?: string | null;
  }[];
  myInterests: string[];
}): GroupMemberInterests {
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  const seen = new Set<string>();
  const byInterest = new Map<string, { label: string; members: number }>();
  let activeMembers = 0;
  let membersWithInterests = 0;
  let interestTotal = 0;
  let sharedWithMe = 0;
  for (const member of input.members) {
    if (member.status !== 'active' || !member.userId
      || seen.has(member.userId)) continue;
    seen.add(member.userId);
    activeMembers += 1;
    // A private profile's interests are not ours to aggregate
    // for other members; my own row still counts for myself.
    if (!member.mine && member.visibility === 'private') continue;
    const declared: [string, string][] = [...new Map(
      (member.interests ?? [])
        .map((interest): [string, string] =>
          [norm(interest), interest.trim()])
        .filter(([key]) => key !== '')).entries()];
    if (declared.length === 0) continue;
    membersWithInterests += 1;
    interestTotal += declared.length;
    if (!member.mine
      && declared.some(([key]) => mine.has(key))) sharedWithMe += 1;
    for (const [key, label] of declared) {
      const row = byInterest.get(key) ?? { label, members: 0 };
      row.members += 1;
      byInterest.set(key, row);
    }
  }
  const rows = [...byInterest.values()]
    .map((row) => ({
      interest: row.label,
      members: row.members,
      sharePercent: membersWithInterests === 0 ? 0
        : Math.round((row.members / membersWithInterests) * 100),
    }))
    .sort((a, b) => b.members - a.members
      || a.interest.localeCompare(b.interest))
    .slice(0, 5);
  return {
    rows,
    activeMembers,
    membersWithInterests,
    kinds: byInterest.size,
    averageInterests: membersWithInterests === 0 ? 0
      : Math.round((interestTotal / membersWithInterests) * 10) / 10,
    sharedWithMe,
    topSharePercent: rows[0]?.sharePercent ?? 0,
    quiet: membersWithInterests === 0,
  };
}

// --- 5. Challenge participant regions ---------------------------------

export type ParticipantRegions = {
  rows: {
    region: string; participants: number; sharePercent: number;
    checkins: number; completed: number; mine: boolean;
  }[];
  participants: number;
  known: number;
  unknown: number;
  kinds: number;
  topSharePercent: number;
  sameAsMe: number;
  sameRegionPairs: number;
  quiet: boolean;
};

export function summarizeParticipantRegions(input: {
  participants: {
    userId: string; mine: boolean; checkinCount: number;
    completed: boolean;
  }[];
  /** Declared cities from readable profiles; missing stays unknown. */
  cities: Record<string, string>;
  myCity: string;
}): ParticipantRegions {
  const myCity = norm(input.myCity);
  const seen = new Set<string>();
  const byRegion = new Map<string, {
    label: string; participants: number; checkins: number;
    completed: number;
  }>();
  let known = 0;
  let sameAsMe = 0;
  for (const participant of input.participants) {
    if (!participant.userId || seen.has(participant.userId)) continue;
    seen.add(participant.userId);
    const city = (input.cities[participant.userId] ?? '').trim();
    if (city === '') continue;
    known += 1;
    if (myCity !== '' && norm(city) === myCity && !participant.mine) {
      sameAsMe += 1;
    }
    const row = byRegion.get(norm(city))
      ?? { label: city, participants: 0, checkins: 0, completed: 0 };
    row.participants += 1;
    row.checkins += Math.max(0, participant.checkinCount);
    if (participant.completed) row.completed += 1;
    byRegion.set(norm(city), row);
  }
  const rows = [...byRegion.entries()]
    .map(([key, row]) => ({
      region: row.label,
      participants: row.participants,
      sharePercent: known === 0 ? 0
        : Math.round((row.participants / known) * 100),
      checkins: row.checkins,
      completed: row.completed,
      mine: myCity !== '' && key === myCity,
    }))
    .sort((a, b) => b.participants - a.participants
      || a.region.localeCompare(b.region))
    .slice(0, 5);
  return {
    rows,
    participants: seen.size,
    known,
    unknown: seen.size - known,
    kinds: byRegion.size,
    topSharePercent: rows[0]?.sharePercent ?? 0,
    sameAsMe,
    sameRegionPairs: [...byRegion.values()].reduce(
      (sum, row) => sum + (row.participants * (row.participants - 1)) / 2, 0),
    quiet: known === 0,
  };
}

// --- 6. My group activity ---------------------------------------------

export type MyGroupActivityRow = {
  id: string;
  name: string;
  role: string;
  upcomingMeetups: number;
  myGoingUpcoming: number;
  myBoardPosts30d: number;
  boardPosts30d: number;
};

export type MyGroupActivity = {
  rows: MyGroupActivityRow[];
  activeGroups: number;
  managerGroups: number;
  pendingGroups: number;
  upcomingMeetups: number;
  myGoingUpcoming: number;
  myBoardPosts30d: number;
  boardPosts30d: number;
  quietGroups: number;
  quiet: boolean;
};

export function summarizeMyGroupActivity(input: {
  groups: {
    id: string; name: string; role: string; status: string;
    upcomingMeetups: number; myGoingUpcoming: number;
    myBoardPosts30d: number; boardPosts30d: number;
  }[];
}): MyGroupActivity {
  const seen = new Set<string>();
  const active: MyGroupActivityRow[] = [];
  let pendingGroups = 0;
  for (const group of input.groups) {
    if (!group.id || seen.has(group.id)) continue;
    seen.add(group.id);
    if (group.status === 'pending') {
      pendingGroups += 1;
      continue;
    }
    if (group.status !== 'active') continue;
    active.push({
      id: group.id,
      name: group.name,
      role: group.role,
      upcomingMeetups: Math.max(0, group.upcomingMeetups),
      myGoingUpcoming: Math.max(0, group.myGoingUpcoming),
      myBoardPosts30d: Math.max(0, group.myBoardPosts30d),
      boardPosts30d: Math.max(0, group.boardPosts30d),
    });
  }
  const activityOf = (row: MyGroupActivityRow) =>
    row.upcomingMeetups * 2 + row.boardPosts30d + row.myBoardPosts30d;
  const rows = [...active]
    .sort((a, b) => activityOf(b) - activityOf(a)
      || a.name.localeCompare(b.name))
    .slice(0, 4);
  return {
    rows,
    activeGroups: active.length,
    managerGroups: active.filter(
      (row) => row.role === 'host' || row.role === 'moderator').length,
    pendingGroups,
    upcomingMeetups: active.reduce(
      (sum, row) => sum + row.upcomingMeetups, 0),
    myGoingUpcoming: active.reduce(
      (sum, row) => sum + row.myGoingUpcoming, 0),
    myBoardPosts30d: active.reduce(
      (sum, row) => sum + row.myBoardPosts30d, 0),
    boardPosts30d: active.reduce(
      (sum, row) => sum + row.boardPosts30d, 0),
    quietGroups: active.filter(
      (row) => row.upcomingMeetups === 0 && row.boardPosts30d === 0).length,
    quiet: active.length === 0 && pendingGroups === 0,
  };
}

// --- Admin aggregates -------------------------------------------------

export type Batch62AdminMetrics = {
  recChallengeOpen: number | null;
  recChallengeParticipants: number | null;
  recChallengeStarting7d: number | null;
  newMeetups7d: number | null;
  newMeetupGoing: number | null;
  newMeetupFree7d: number | null;
  attendeeActivityActive: number | null;
  attendeeActivityPosts30d: number | null;
  attendeeActivityComments30d: number | null;
  groupInterestMembers: number | null;
  groupInterestKinds: number | null;
  groupInterestGroups: number | null;
  participantRegionKnown: number | null;
  participantRegionKinds: number | null;
  participantRegionChallenges: number | null;
  myGroupActiveMemberships: number | null;
  myGroupManagerMemberships: number | null;
  myGroupBoardPosts30d: number | null;
};

export const BATCH62_ADMIN_UNAVAILABLE: Batch62AdminMetrics = {
  recChallengeOpen: null,
  recChallengeParticipants: null,
  recChallengeStarting7d: null,
  newMeetups7d: null,
  newMeetupGoing: null,
  newMeetupFree7d: null,
  attendeeActivityActive: null,
  attendeeActivityPosts30d: null,
  attendeeActivityComments30d: null,
  groupInterestMembers: null,
  groupInterestKinds: null,
  groupInterestGroups: null,
  participantRegionKnown: null,
  participantRegionKinds: null,
  participantRegionChallenges: null,
  myGroupActiveMemberships: null,
  myGroupManagerMemberships: null,
  myGroupBoardPosts30d: null,
};

export function summarizeBatch62AdminMetrics(input: {
  challenges: {
    id: string; startsOn: string; endsOn: string;
  }[] | null;
  participants: {
    challengeId: string; userId: string;
  }[] | null;
  events: {
    id: string; communityId: string; startsAt: string;
    createdAt: string | null; priceKrw: number | null;
    seed?: boolean;
  }[] | null;
  /** False when event creation dates could not be read. */
  eventCreatedKnown: boolean;
  /** False when event prices could not be read. */
  eventPriceKnown: boolean;
  rsvps: {
    eventId: string; userId: string; status: string;
  }[] | null;
  posts: { userId: string; createdAt: string }[] | null;
  comments: { userId: string; createdAt: string }[] | null;
  members: {
    communityId: string; userId: string; role: string;
    status: string;
  }[] | null;
  /** False when the member role could not be read. */
  memberRoleKnown: boolean;
  profiles: {
    id: string; interests: string[] | null; city: string | null;
    visibility: string | null;
  }[] | null;
  /** False when profile interests could not be read. */
  profileInterestKnown: boolean;
  /** False when profile cities could not be read. */
  profileCityKnown: boolean;
  boardPosts: {
    communityId: string; userId: string; createdAt: string;
  }[] | null;
  now?: Date;
}): Batch62AdminMetrics {
  const now = input.now ?? new Date();
  const today = localDayOf(now.getTime());
  const since7 = now.getTime() - 7 * DAY_MS;
  const since30 = now.getTime() - 30 * DAY_MS;
  const inWindow = (value: string, since: number) =>
    timeOf(value) > since && timeOf(value) <= now.getTime();

  let recChallengeOpen: number | null = null;
  let recChallengeParticipants: number | null = null;
  let recChallengeStarting7d: number | null = null;
  if (input.challenges) {
    const open = input.challenges.filter((challenge) => {
      const starts = dayNumber(challenge.startsOn);
      const ends = dayNumber(challenge.endsOn);
      return starts !== null && ends !== null
        && ends >= today && starts <= today + 30;
    });
    recChallengeOpen = open.length;
    recChallengeStarting7d = open.filter((challenge) => {
      const starts = dayNumber(challenge.startsOn) as number;
      return starts > today && starts <= today + 7;
    }).length;
    if (input.participants) {
      const ids = new Set(open.map((challenge) => challenge.id));
      recChallengeParticipants = new Set(input.participants
        .filter((row) => ids.has(row.challengeId))
        .map((row) => `${row.challengeId}:${row.userId}`)).size;
    }
  }

  let newMeetups7d: number | null = null;
  let newMeetupGoing: number | null = null;
  let newMeetupFree7d: number | null = null;
  if (input.events && input.eventCreatedKnown) {
    const fresh = input.events.filter((event) => !event.seed
      && event.createdAt !== null
      && inWindow(event.createdAt, since7)
      && timeOf(event.startsAt) >= now.getTime());
    newMeetups7d = fresh.length;
    if (input.eventPriceKnown) {
      newMeetupFree7d = fresh.filter(
        (event) => (event.priceKrw ?? 0) <= 0).length;
    }
    if (input.rsvps) {
      const ids = new Set(fresh.map((event) => event.id));
      newMeetupGoing = new Set(input.rsvps
        .filter((rsvp) => rsvp.status === 'going' && ids.has(rsvp.eventId))
        .map((rsvp) => `${rsvp.eventId}:${rsvp.userId}`)).size;
    }
  }

  let attendeeActivityActive: number | null = null;
  let attendeeActivityPosts30d: number | null = null;
  let attendeeActivityComments30d: number | null = null;
  if (input.events && input.rsvps && input.posts && input.comments) {
    const upcoming = new Set(input.events
      .filter((event) => !event.seed
        && timeOf(event.startsAt) >= now.getTime())
      .map((event) => event.id));
    const attendees = new Set(input.rsvps
      .filter((rsvp) => rsvp.status === 'going'
        && upcoming.has(rsvp.eventId))
      .map((rsvp) => rsvp.userId).filter(Boolean));
    const posts = input.posts.filter((post) =>
      attendees.has(post.userId) && inWindow(post.createdAt, since30));
    const comments = input.comments.filter((comment) =>
      attendees.has(comment.userId)
      && inWindow(comment.createdAt, since30));
    attendeeActivityPosts30d = posts.length;
    attendeeActivityComments30d = comments.length;
    attendeeActivityActive = new Set([
      ...posts.map((post) => post.userId),
      ...comments.map((comment) => comment.userId),
    ]).size;
  }

  let groupInterestMembers: number | null = null;
  let groupInterestKinds: number | null = null;
  let groupInterestGroups: number | null = null;
  if (input.members && input.profiles && input.profileInterestKnown) {
    const interestsByUser = new Map(input.profiles
      .filter((profile) => profile.visibility !== 'private')
      .map((profile) => [profile.id,
        [...new Set((profile.interests ?? []).map(norm)
          .filter(Boolean))]]));
    const active = input.members.filter(
      (member) => member.status === 'active');
    const withInterests = active.filter(
      (member) => (interestsByUser.get(member.userId) ?? []).length > 0);
    groupInterestMembers = new Set(
      withInterests.map((member) => member.userId)).size;
    const kinds = new Set<string>();
    for (const member of withInterests) {
      for (const interest of interestsByUser.get(member.userId) ?? []) {
        kinds.add(interest);
      }
    }
    groupInterestKinds = kinds.size;
    const perGroup = new Map<string, Set<string>>();
    for (const member of withInterests) {
      const set = perGroup.get(member.communityId) ?? new Set<string>();
      set.add(member.userId);
      perGroup.set(member.communityId, set);
    }
    groupInterestGroups = [...perGroup.values()]
      .filter((set) => set.size >= 3).length;
  }

  let participantRegionKnown: number | null = null;
  let participantRegionKinds: number | null = null;
  let participantRegionChallenges: number | null = null;
  if (input.participants && input.profiles && input.profileCityKnown) {
    const cityByUser = new Map(input.profiles
      .filter((profile) => profile.visibility !== 'private'
        && (profile.city ?? '').trim() !== '')
      .map((profile) => [profile.id, norm(profile.city as string)]));
    const known = input.participants.filter(
      (row) => cityByUser.has(row.userId));
    participantRegionKnown = new Set(known.map(
      (row) => `${row.challengeId}:${row.userId}`)).size;
    participantRegionKinds = new Set(known.map(
      (row) => cityByUser.get(row.userId))).size;
    participantRegionChallenges = new Set(
      known.map((row) => row.challengeId)).size;
  }

  let myGroupActiveMemberships: number | null = null;
  let myGroupManagerMemberships: number | null = null;
  let myGroupBoardPosts30d: number | null = null;
  if (input.members) {
    const active = input.members.filter(
      (member) => member.status === 'active');
    myGroupActiveMemberships = new Set(active.map(
      (member) => `${member.communityId}:${member.userId}`)).size;
    if (input.memberRoleKnown) {
      myGroupManagerMemberships = new Set(active
        .filter((member) => member.role === 'host'
          || member.role === 'moderator')
        .map((member) => `${member.communityId}:${member.userId}`)).size;
    }
    if (input.boardPosts) {
      const activeKeys = new Set(active.map(
        (member) => `${member.communityId}:${member.userId}`));
      myGroupBoardPosts30d = input.boardPosts.filter((post) =>
        activeKeys.has(`${post.communityId}:${post.userId}`)
        && inWindow(post.createdAt, since30)).length;
    }
  }

  return {
    recChallengeOpen,
    recChallengeParticipants,
    recChallengeStarting7d,
    newMeetups7d,
    newMeetupGoing,
    newMeetupFree7d,
    attendeeActivityActive,
    attendeeActivityPosts30d,
    attendeeActivityComments30d,
    groupInterestMembers,
    groupInterestKinds,
    groupInterestGroups,
    participantRegionKnown,
    participantRegionKinds,
    participantRegionChallenges,
    myGroupActiveMemberships,
    myGroupManagerMemberships,
    myGroupBoardPosts30d,
  };
}
