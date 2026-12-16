/**
 * Batch unit 59 pure logic, six units in one PR, no migration:
 * 1. Home my week schedule: my going/hosting meetups in the
 *    next 7 days plus joined challenge deadlines and today's
 *    pending check-ins, from rows home already loaded.
 *    Samples and seeds never count as my schedule.
 * 2. Explore popular meetup topics: upcoming real meetups
 *    grouped by topic, ranked by going members then count.
 *    This is supply people actually joined, not search terms.
 * 3. Meetup attendee new members: going attendees who joined
 *    the host group within 30 days, from the member roster
 *    join date. Attendees without a roster row or join date
 *    stay unknown, never guessed as new or old.
 * 4. Group operator stats boost: 30-day vs previous-30-day
 *    member joins and board posts, upcoming meetup going
 *    average, pending request age. Manager-only panel.
 * 5. Challenge check-in photo highlights: distinct approved
 *    photo check-ins (most cheered, latest, longest caption)
 *    with photo share facts. Rejected photos never show.
 * 6. Group chat summary: loaded group messages only —
 *    7-day volume vs the week before, active senders, top
 *    sender share, pinned and reply counts. Message bodies
 *    are never summarized or reported.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles, topics
 * and bodies are never reported.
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

function todayKeyOf(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function localDayOf(time: number): number {
  const date = new Date(time);
  return Math.floor(Date.UTC(
    date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

// --- 1. Home my week schedule ----------------------------------------

export type MyWeekRow = {
  id: string;
  title: string;
  startsAt: string;
  location: string | null;
  hosting: boolean;
  inDays: number;
};

export type MyWeekSchedule = {
  rows: MyWeekRow[];
  meetups7d: number;
  todayMeetups: number;
  weekendMeetups: number;
  hosting7d: number;
  busiestDayMeetups: number;
  challengeDeadlines7d: number;
  checkinsPendingToday: number;
  quiet: boolean;
};

export function summarizeMyWeekSchedule(input: {
  meetups: {
    id: string; title: string; startsAt: string;
    location: string | null; rsvpedByMe: boolean; mine: boolean;
    sample: boolean; seed?: boolean;
  }[];
  challenges: {
    id: string; endsOn: string; joined: boolean;
    checkedInToday: boolean; seed?: boolean;
  }[];
  now?: Date;
}): MyWeekSchedule {
  const now = input.now ?? new Date();
  const today = localDayOf(now.getTime());
  const mine = input.meetups.filter((meetup) => !meetup.sample
    && !meetup.seed && (meetup.rsvpedByMe || meetup.mine)
    && Number.isFinite(timeOf(meetup.startsAt))
    && timeOf(meetup.startsAt) >= now.getTime()
    && localDayOf(timeOf(meetup.startsAt)) <= today + 7);
  const byDay = new Map<number, number>();
  for (const meetup of mine) {
    const day = localDayOf(timeOf(meetup.startsAt));
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }
  const joined = input.challenges.filter(
    (challenge) => challenge.joined && !challenge.seed);
  const deadlines = joined.filter((challenge) => {
    const end = dayNumber(challenge.endsOn);
    return end !== null && end >= today && end <= today + 7;
  });
  const pending = joined.filter((challenge) => {
    const end = dayNumber(challenge.endsOn);
    return !challenge.checkedInToday && end !== null && end >= today;
  });
  return {
    rows: [...mine]
      .sort((a, b) => timeOf(a.startsAt) - timeOf(b.startsAt))
      .slice(0, 3)
      .map((meetup) => ({
        id: meetup.id,
        title: meetup.title,
        startsAt: meetup.startsAt,
        location: meetup.location,
        hosting: meetup.mine,
        inDays: localDayOf(timeOf(meetup.startsAt)) - today,
      })),
    meetups7d: mine.length,
    todayMeetups: mine.filter(
      (meetup) => localDayOf(timeOf(meetup.startsAt)) === today).length,
    weekendMeetups: mine.filter((meetup) => {
      const weekday = new Date(timeOf(meetup.startsAt)).getDay();
      return weekday === 0 || weekday === 6;
    }).length,
    hosting7d: mine.filter((meetup) => meetup.mine).length,
    busiestDayMeetups: Math.max(0, ...byDay.values()),
    challengeDeadlines7d: deadlines.length,
    checkinsPendingToday: pending.length,
    quiet: mine.length === 0 && deadlines.length === 0
      && pending.length === 0,
  };
}

// --- 2. Explore popular meetup topics --------------------------------

export type PopularTopicRow = {
  topic: string;
  meetups: number;
  going: number;
  free: number;
  soon7d: number;
  nextStartsAt: string;
};

export type PopularMeetupTopics = {
  rows: PopularTopicRow[];
  topics: number;
  upcomingMeetups: number;
  goingTotal: number;
  quiet: boolean;
};

export function summarizePopularMeetupTopics(input: {
  meetups: {
    topic: string; startsAt: string; goingCount: number;
    priceKrw: number; sample: boolean; seed?: boolean;
  }[];
  now?: Date;
}): PopularMeetupTopics {
  const now = input.now ?? new Date();
  const upcoming = input.meetups.filter((meetup) => !meetup.sample
    && !meetup.seed && meetup.topic.trim() !== ''
    && Number.isFinite(timeOf(meetup.startsAt))
    && timeOf(meetup.startsAt) >= now.getTime());
  const byTopic = new Map<string, typeof upcoming>();
  for (const meetup of upcoming) {
    const list = byTopic.get(meetup.topic) ?? [];
    list.push(meetup);
    byTopic.set(meetup.topic, list);
  }
  const rows = [...byTopic.entries()]
    .map(([topic, meetups]) => ({
      topic,
      meetups: meetups.length,
      going: meetups.reduce(
        (sum, meetup) => sum + Math.max(0, meetup.goingCount), 0),
      free: meetups.filter((meetup) => meetup.priceKrw === 0).length,
      soon7d: meetups.filter(
        (meetup) => timeOf(meetup.startsAt)
          <= now.getTime() + 7 * DAY_MS).length,
      nextStartsAt: [...meetups]
        .sort((a, b) => timeOf(a.startsAt) - timeOf(b.startsAt))[0]
        .startsAt,
    }))
    .sort((a, b) => b.going - a.going || b.meetups - a.meetups
      || a.topic.localeCompare(b.topic))
    .slice(0, 5);
  return {
    rows,
    topics: byTopic.size,
    upcomingMeetups: upcoming.length,
    goingTotal: upcoming.reduce(
      (sum, meetup) => sum + Math.max(0, meetup.goingCount), 0),
    quiet: upcoming.length === 0,
  };
}

// --- 3. Meetup attendee new members ----------------------------------

export type NewAttendeeRow = {
  userId: string;
  displayName: string;
  joinedDaysAgo: number;
};

export type AttendeeNewMembers = {
  rows: NewAttendeeRow[];
  newMembers: number;
  knownAttendees: number;
  unknownAttendees: number;
  quiet: boolean;
};

export function summarizeAttendeeNewMembers(input: {
  attendees: { userId: string; displayName: string }[];
  members: {
    userId: string; status: string; joinedAt?: string | null;
  }[];
  now?: Date;
}): AttendeeNewMembers {
  const now = input.now ?? new Date();
  const today = localDayOf(now.getTime());
  const joinedByUser = new Map<string, number>();
  for (const member of input.members) {
    if (member.status !== 'active' || !member.joinedAt) continue;
    const joined = timeOf(member.joinedAt);
    if (!Number.isFinite(joined)) continue;
    joinedByUser.set(member.userId, localDayOf(joined));
  }
  const seen = new Set<string>();
  const rows: NewAttendeeRow[] = [];
  let known = 0;
  for (const attendee of input.attendees) {
    if (seen.has(attendee.userId)) continue;
    seen.add(attendee.userId);
    const joinedDay = joinedByUser.get(attendee.userId);
    if (joinedDay === undefined || joinedDay > today) continue;
    known += 1;
    const daysAgo = today - joinedDay;
    if (daysAgo <= 30) {
      rows.push({
        userId: attendee.userId,
        displayName: attendee.displayName,
        joinedDaysAgo: daysAgo,
      });
    }
  }
  rows.sort((a, b) => a.joinedDaysAgo - b.joinedDaysAgo
    || a.displayName.localeCompare(b.displayName));
  return {
    rows: rows.slice(0, 5),
    newMembers: rows.length,
    knownAttendees: known,
    unknownAttendees: seen.size - known,
    quiet: rows.length === 0,
  };
}

// --- 4. Group operator stats boost -----------------------------------

export type GroupOpsBoost = {
  joins30d: number;
  joinsPrev30d: number;
  boardPosts30d: number;
  boardPostsPrev30d: number;
  boardAuthors30d: number;
  upcomingMeetups: number;
  upcomingGoingAverage: number | null;
  pendingRequests: number;
  oldestPendingDays: number | null;
  quiet: boolean;
};

export function summarizeGroupOpsBoost(input: {
  members: {
    userId: string; status: string; joinedAt?: string | null;
  }[];
  posts: {
    userId: string; kind: string; createdAt: string;
  }[];
  meetups: {
    startsAt: string; goingCount: number;
    sample: boolean; seed?: boolean;
  }[];
  now?: Date;
}): GroupOpsBoost {
  const now = input.now ?? new Date();
  const since30 = now.getTime() - 30 * DAY_MS;
  const since60 = now.getTime() - 60 * DAY_MS;
  const inWindow = (value: string | null | undefined,
    from: number, to: number) => {
    if (!value) return false;
    const time = timeOf(value);
    return Number.isFinite(time) && time >= from && time < to;
  };
  const active = input.members.filter(
    (member) => member.status === 'active');
  const pending = input.members.filter(
    (member) => member.status === 'pending');
  const board = input.posts.filter((post) => post.kind === 'post');
  const upcoming = input.meetups.filter((meetup) => !meetup.sample
    && !meetup.seed && Number.isFinite(timeOf(meetup.startsAt))
    && timeOf(meetup.startsAt) >= now.getTime());
  const pendingDays = pending
    .map((member) => member.joinedAt
      ? localDayOf(now.getTime()) - localDayOf(timeOf(member.joinedAt))
      : null)
    .filter((days): days is number => days !== null && days >= 0);
  const joins30d = active.filter(
    (member) => inWindow(member.joinedAt, since30,
      now.getTime() + DAY_MS)).length;
  const boardPosts30d = board.filter(
    (post) => inWindow(post.createdAt, since30,
      now.getTime() + DAY_MS)).length;
  return {
    joins30d,
    joinsPrev30d: active.filter(
      (member) => inWindow(member.joinedAt, since60, since30)).length,
    boardPosts30d,
    boardPostsPrev30d: board.filter(
      (post) => inWindow(post.createdAt, since60, since30)).length,
    boardAuthors30d: new Set(board
      .filter((post) => inWindow(post.createdAt, since30,
        now.getTime() + DAY_MS))
      .map((post) => post.userId).filter(Boolean)).size,
    upcomingMeetups: upcoming.length,
    upcomingGoingAverage: upcoming.length === 0 ? null
      : Math.round((upcoming.reduce(
        (sum, meetup) => sum + Math.max(0, meetup.goingCount), 0)
        / upcoming.length) * 10) / 10,
    pendingRequests: pending.length,
    oldestPendingDays: pendingDays.length === 0 ? null
      : Math.max(...pendingDays),
    quiet: joins30d === 0 && boardPosts30d === 0
      && upcoming.length === 0 && pending.length === 0,
  };
}

// --- 5. Challenge check-in photo highlights --------------------------

export type PhotoHighlightKind = 'cheered' | 'latest' | 'caption';

export type PhotoHighlightRow = {
  id: string;
  kind: PhotoHighlightKind;
  displayName: string;
  checkinDate: string;
  cheers: number;
  excerpt: string;
};

export type PhotoHighlights = {
  rows: PhotoHighlightRow[];
  photoCheckins: number;
  photoShare: number;
  photoMembers: number;
  cheeredPhotos: number;
  quiet: boolean;
};

export function summarizePhotoHighlights(input: {
  checkins: {
    id: string; userId: string; displayName: string;
    checkinDate: string; body: string; photoUrl: string | null;
    createdAt: string; reviewStatus: string;
  }[];
  cheersByCheckin: Record<string, unknown[]>;
}): PhotoHighlights {
  const counted = input.checkins.filter(
    (checkin) => checkin.reviewStatus !== 'rejected');
  const photos = counted.filter((checkin) => !!checkin.photoUrl);
  const cheersOf = (id: string) =>
    (input.cheersByCheckin[id] ?? []).length;
  const picks: { kind: PhotoHighlightKind; checkin: typeof photos[number] }[] = [];
  const used = new Set<string>();
  const pick = (kind: PhotoHighlightKind,
    sorted: typeof photos) => {
    const found = sorted.find((checkin) => !used.has(checkin.id));
    if (found) {
      used.add(found.id);
      picks.push({ kind, checkin: found });
    }
  };
  pick('cheered', [...photos].sort(
    (a, b) => cheersOf(b.id) - cheersOf(a.id)
      || timeOf(b.createdAt) - timeOf(a.createdAt)));
  pick('latest', [...photos].sort(
    (a, b) => timeOf(b.createdAt) - timeOf(a.createdAt)));
  pick('caption', [...photos].sort(
    (a, b) => b.body.trim().length - a.body.trim().length
      || timeOf(b.createdAt) - timeOf(a.createdAt)));
  return {
    rows: picks.map(({ kind, checkin }) => ({
      id: checkin.id,
      kind,
      displayName: checkin.displayName,
      checkinDate: checkin.checkinDate,
      cheers: cheersOf(checkin.id),
      excerpt: checkin.body.trim().slice(0, 60),
    })),
    photoCheckins: photos.length,
    photoShare: counted.length === 0 ? 0
      : Math.round((photos.length / counted.length) * 100),
    photoMembers: new Set(photos.map((checkin) => checkin.userId)).size,
    cheeredPhotos: photos.filter(
      (checkin) => cheersOf(checkin.id) > 0).length,
    quiet: photos.length === 0,
  };
}

// --- 6. Group chat summary -------------------------------------------

export type GroupChatSummary = {
  messages7d: number;
  messagesPrev7d: number;
  activeSenders7d: number;
  topSenderShare: number | null;
  pinned: number;
  replies: number;
  lastActivityDaysAgo: number | null;
  quiet: boolean;
};

export function summarizeGroupChat(input: {
  messages: {
    senderId: string; createdAt: string; pinned: boolean;
    replyTo: unknown;
  }[];
  now?: Date;
}): GroupChatSummary {
  const now = input.now ?? new Date();
  const since7 = now.getTime() - 7 * DAY_MS;
  const since14 = now.getTime() - 14 * DAY_MS;
  const valid = input.messages.filter(
    (message) => Number.isFinite(timeOf(message.createdAt)));
  const recent = valid.filter(
    (message) => timeOf(message.createdAt) >= since7
      && timeOf(message.createdAt) <= now.getTime());
  const previous = valid.filter(
    (message) => timeOf(message.createdAt) >= since14
      && timeOf(message.createdAt) < since7);
  const bySender = new Map<string, number>();
  for (const message of recent) {
    if (!message.senderId) continue;
    bySender.set(message.senderId,
      (bySender.get(message.senderId) ?? 0) + 1);
  }
  const top = Math.max(0, ...bySender.values());
  const last = valid.length === 0 ? null
    : Math.max(...valid.map((message) => timeOf(message.createdAt)));
  return {
    messages7d: recent.length,
    messagesPrev7d: previous.length,
    activeSenders7d: bySender.size,
    topSenderShare: recent.length === 0 ? null
      : Math.round((top / recent.length) * 100),
    pinned: valid.filter((message) => message.pinned).length,
    replies: valid.filter((message) => !!message.replyTo).length,
    lastActivityDaysAgo: last === null ? null
      : Math.max(0, localDayOf(now.getTime()) - localDayOf(last)),
    quiet: valid.length === 0,
  };
}

// --- Admin aggregates -------------------------------------------------

export type Batch59AdminMetrics = {
  weekScheduleMeetups7d: number | null;
  weekScheduleMembers7d: number | null;
  weekScheduleDeadlines7d: number | null;
  popularTopicMeetupsUpcoming: number | null;
  popularTopicKindsUpcoming: number | null;
  popularTopicGoingUpcoming: number | null;
  newAttendeeGoingUpcoming: number | null;
  newAttendeeMeetupsUpcoming: number | null;
  newAttendeeMembers30d: number | null;
  opsBoostJoins30d: number | null;
  opsBoostBoardPosts30d: number | null;
  opsBoostPendingRequests: number | null;
  photoHighlightPhotos30d: number | null;
  photoHighlightMembers30d: number | null;
  photoHighlightCheered30d: number | null;
  groupChatMessages7d: number | null;
  groupChatSenders7d: number | null;
  groupChatConversations7d: number | null;
};

export const BATCH59_ADMIN_UNAVAILABLE: Batch59AdminMetrics = {
  weekScheduleMeetups7d: null,
  weekScheduleMembers7d: null,
  weekScheduleDeadlines7d: null,
  popularTopicMeetupsUpcoming: null,
  popularTopicKindsUpcoming: null,
  popularTopicGoingUpcoming: null,
  newAttendeeGoingUpcoming: null,
  newAttendeeMeetupsUpcoming: null,
  newAttendeeMembers30d: null,
  opsBoostJoins30d: null,
  opsBoostBoardPosts30d: null,
  opsBoostPendingRequests: null,
  photoHighlightPhotos30d: null,
  photoHighlightMembers30d: null,
  photoHighlightCheered30d: null,
  groupChatMessages7d: null,
  groupChatSenders7d: null,
  groupChatConversations7d: null,
};

export function summarizeBatch59AdminMetrics(input: {
  events: {
    id: string; communityId: string; topic: string | null;
    startsAt: string; seed?: boolean;
  }[] | null;
  /** False when the event topic could not be read. */
  eventTopicKnown: boolean;
  rsvps: {
    eventId: string; userId: string; status: string;
    createdAt?: string | null;
  }[] | null;
  members: {
    communityId: string; userId: string; status: string;
    createdAt: string | null;
  }[] | null;
  /** False when the member join date could not be read. */
  memberDateKnown: boolean;
  boardPosts: {
    communityId: string; kind: string | null; createdAt: string;
  }[] | null;
  /** False when the board post kind could not be read. */
  boardKindKnown: boolean;
  challenges: {
    id: string; endsOn: string; seed?: boolean;
  }[] | null;
  checkins: {
    id: string; userId: string; checkinDate: string;
    hasPhoto: boolean | null; reviewStatus: string | null;
  }[] | null;
  /** False when photo/review columns could not be read. */
  checkinDetailKnown: boolean;
  cheers: { checkinId: string; createdAt: string }[] | null;
  conversations: {
    id: string; kind: string | null;
  }[] | null;
  /** False when the conversation kind could not be read. */
  conversationKindKnown: boolean;
  messages: {
    conversationId: string; senderId: string; createdAt: string;
  }[] | null;
  now?: Date;
}): Batch59AdminMetrics {
  const now = input.now ?? new Date();
  const today = dayNumber(todayKeyOf(now)) ?? 0;
  const since7 = now.getTime() - 7 * DAY_MS;
  const since30 = now.getTime() - 30 * DAY_MS;

  const upcoming = input.events === null ? null
    : input.events.filter((event) => !event.seed
      && Number.isFinite(timeOf(event.startsAt))
      && timeOf(event.startsAt) >= now.getTime());
  const upcoming7d = upcoming === null ? null
    : upcoming.filter(
      (event) => timeOf(event.startsAt) <= now.getTime() + 7 * DAY_MS);
  const going = input.rsvps === null ? null
    : input.rsvps.filter((rsvp) => rsvp.status === 'going');

  let weekScheduleMeetups7d: number | null = null;
  let weekScheduleMembers7d: number | null = null;
  if (upcoming7d && going) {
    const ids = new Set(upcoming7d.map((event) => event.id));
    const rows = going.filter((rsvp) => ids.has(rsvp.eventId));
    weekScheduleMeetups7d = new Set(rows.map((rsvp) => rsvp.eventId)).size;
    weekScheduleMembers7d = new Set(
      rows.map((rsvp) => rsvp.userId).filter(Boolean)).size;
  }
  let weekScheduleDeadlines7d: number | null = null;
  if (input.challenges) {
    weekScheduleDeadlines7d = input.challenges.filter((challenge) => {
      if (challenge.seed) return false;
      const end = dayNumber(challenge.endsOn);
      return end !== null && end >= today && end <= today + 7;
    }).length;
  }

  let popularTopicMeetupsUpcoming: number | null = null;
  let popularTopicKindsUpcoming: number | null = null;
  let popularTopicGoingUpcoming: number | null = null;
  if (upcoming && input.eventTopicKnown) {
    const topical = upcoming.filter(
      (event) => (event.topic ?? '').trim() !== '');
    popularTopicMeetupsUpcoming = topical.length;
    popularTopicKindsUpcoming = new Set(
      topical.map((event) => event.topic)).size;
    if (going) {
      const ids = new Set(topical.map((event) => event.id));
      popularTopicGoingUpcoming = new Set(going
        .filter((rsvp) => ids.has(rsvp.eventId))
        .map((rsvp) => `${rsvp.eventId}:${rsvp.userId}`)).size;
    }
  }

  let newAttendeeGoingUpcoming: number | null = null;
  let newAttendeeMeetupsUpcoming: number | null = null;
  let newAttendeeMembers30d: number | null = null;
  let opsBoostJoins30d: number | null = null;
  let opsBoostPendingRequests: number | null = null;
  if (input.members) {
    opsBoostPendingRequests = input.members.filter(
      (member) => member.status === 'pending').length;
    if (input.memberDateKnown) {
      const newMembers = input.members.filter((member) =>
        member.status === 'active' && member.createdAt
        && timeOf(member.createdAt) >= since30
        && timeOf(member.createdAt) <= now.getTime());
      newAttendeeMembers30d = new Set(newMembers.map(
        (member) => `${member.communityId}:${member.userId}`)).size;
      opsBoostJoins30d = newAttendeeMembers30d;
      if (upcoming && going && input.events) {
        const communityByEvent = new Map(input.events.map(
          (event) => [event.id, event] as const));
        const newKeys = new Set(newMembers.map(
          (member) => `${member.communityId}:${member.userId}`));
        const upcomingIds = new Set(upcoming.map((event) => event.id));
        const rows = going.filter((rsvp) => {
          if (!upcomingIds.has(rsvp.eventId)) return false;
          const event = communityByEvent.get(rsvp.eventId);
          return !!event
            && newKeys.has(`${event.communityId}:${rsvp.userId}`);
        });
        newAttendeeGoingUpcoming = new Set(rows.map(
          (rsvp) => `${rsvp.eventId}:${rsvp.userId}`)).size;
        newAttendeeMeetupsUpcoming = new Set(
          rows.map((rsvp) => rsvp.eventId)).size;
      }
    }
  }

  let opsBoostBoardPosts30d: number | null = null;
  if (input.boardPosts && input.boardKindKnown) {
    opsBoostBoardPosts30d = input.boardPosts.filter((post) =>
      post.kind === 'post'
      && timeOf(post.createdAt) >= since30
      && timeOf(post.createdAt) <= now.getTime()).length;
  }

  let photoHighlightPhotos30d: number | null = null;
  let photoHighlightMembers30d: number | null = null;
  let photoHighlightCheered30d: number | null = null;
  if (input.checkins && input.checkinDetailKnown) {
    const photos = input.checkins.filter((checkin) => {
      const day = dayNumber(checkin.checkinDate);
      return checkin.hasPhoto === true
        && checkin.reviewStatus !== 'rejected'
        && day !== null && day > today - 30 && day <= today;
    });
    photoHighlightPhotos30d = photos.length;
    photoHighlightMembers30d = new Set(
      photos.map((checkin) => checkin.userId).filter(Boolean)).size;
    if (input.cheers) {
      const photoIds = new Set(photos.map((checkin) => checkin.id));
      photoHighlightCheered30d = new Set(input.cheers
        .filter((cheer) => photoIds.has(cheer.checkinId))
        .map((cheer) => cheer.checkinId)).size;
    }
  }

  let groupChatMessages7d: number | null = null;
  let groupChatSenders7d: number | null = null;
  let groupChatConversations7d: number | null = null;
  if (input.messages && input.conversations
    && input.conversationKindKnown) {
    const groupIds = new Set(input.conversations
      .filter((conversation) => conversation.kind === 'community')
      .map((conversation) => conversation.id));
    const recent = input.messages.filter((message) =>
      groupIds.has(message.conversationId)
      && timeOf(message.createdAt) >= since7
      && timeOf(message.createdAt) <= now.getTime());
    groupChatMessages7d = recent.length;
    groupChatSenders7d = new Set(
      recent.map((message) => message.senderId).filter(Boolean)).size;
    groupChatConversations7d = new Set(
      recent.map((message) => message.conversationId)).size;
  }

  return {
    weekScheduleMeetups7d,
    weekScheduleMembers7d,
    weekScheduleDeadlines7d,
    popularTopicMeetupsUpcoming,
    popularTopicKindsUpcoming,
    popularTopicGoingUpcoming,
    newAttendeeGoingUpcoming,
    newAttendeeMeetupsUpcoming,
    newAttendeeMembers30d,
    opsBoostJoins30d,
    opsBoostBoardPosts30d,
    opsBoostPendingRequests,
    photoHighlightPhotos30d,
    photoHighlightMembers30d,
    photoHighlightCheered30d,
    groupChatMessages7d,
    groupChatSenders7d,
    groupChatConversations7d,
  };
}
