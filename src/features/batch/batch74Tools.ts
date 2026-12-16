import { extractHashtags } from '../feed/composeTools';

/**
 * Batch unit 74 pure logic, six units in one PR, no migration:
 * 1. Home my-group activity this week: meetups held in the
 *    last 7 days and coming in the next 7 across my groups.
 *    Home does not load board posts, so this is meetup-based
 *    and the panel says so.
 * 2. Explore challenge regions: declared profile cities of
 *    participants in open challenges. Challenges have no
 *    region of their own; private or undeclared cities stay
 *    unknown and are never guessed.
 * 3. Meetup attendee follow summary: readable follow links
 *    between me and the attendee list (who I follow, who
 *    follows me, mutual). Other members' follow graphs are
 *    not read.
 * 4. Group board hashtag ranking: hashtags members wrote on
 *    the board, announcements and internal markers excluded.
 * 5. Challenge participant interest ranking: declared
 *    interests ranked with check-ins, average progress,
 *    completions and creators. Private profiles excluded
 *    for others; my own row still counts for me.
 * 6. My notification month: the last 30 days against the
 *    prior 30, by kind, with weekly buckets. Counts only.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles, tags and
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

function share(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
}

// --- 1. Home my-group activity this week ------------------------------

export type MyGroupActivityRow = {
  communityId: string;
  communityName: string;
  held7d: number;
  upcoming7d: number;
  going: number;
  myGoing: number;
  nextMeetupId: string;
  nextTitle: string;
};

export type MyGroupActivityWeek = {
  rows: MyGroupActivityRow[];
  myGroups: number;
  activeGroups: number;
  quietGroups: number;
  held7d: number;
  upcoming7d: number;
  going: number;
  myGoing: number;
  today: number;
  weekend: number;
  quiet: boolean;
};

export function summarizeMyGroupActivityWeek(input: {
  groups: {
    id: string; name: string; member: boolean; mine: boolean;
    sample: boolean; seed?: boolean; status?: string;
  }[];
  meetups: {
    id: string; communityId: string; communityName: string;
    title: string; startsAt: string; goingCount: number;
    member: boolean; rsvpedByMe: boolean; mine: boolean;
    sample: boolean; seed?: boolean;
  }[];
  now?: Date;
}): MyGroupActivityWeek {
  const now = input.now ?? new Date();
  const myGroupIds = new Map<string, string>();
  for (const group of input.groups) {
    if (!group.id || group.sample || group.seed
      || group.status === 'archived'
      || (!group.member && !group.mine)) continue;
    myGroupIds.set(group.id, group.name);
  }
  type Entry = MyGroupActivityRow & { nextAt: string };
  const byGroup = new Map<string, Entry>();
  const seen = new Set<string>();
  let held7d = 0;
  let upcoming7d = 0;
  let going = 0;
  let myGoing = 0;
  let today = 0;
  let weekend = 0;
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    const inMyGroup = myGroupIds.has(meetup.communityId);
    if (!inMyGroup && !meetup.member) continue;
    seen.add(meetup.id);
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time)
      || time < now.getTime() - 7 * DAY_MS
      || time > now.getTime() + 7 * DAY_MS) continue;
    const upcoming = time >= now.getTime();
    const goingCount = Math.max(0, meetup.goingCount || 0);
    const mine = meetup.rsvpedByMe || meetup.mine;
    if (upcoming) {
      upcoming7d += 1;
      going += goingCount;
      if (mine) myGoing += 1;
      if (time <= endOfToday.getTime()) today += 1;
      const day = new Date(time).getDay();
      if (day === 0 || day === 6) weekend += 1;
    } else {
      held7d += 1;
    }
    const key = meetup.communityId || meetup.communityName;
    const entry = byGroup.get(key) ?? {
      communityId: meetup.communityId,
      communityName: myGroupIds.get(meetup.communityId)
        ?? meetup.communityName,
      held7d: 0, upcoming7d: 0, going: 0, myGoing: 0,
      nextMeetupId: '', nextTitle: '', nextAt: '',
    };
    if (upcoming) {
      entry.upcoming7d += 1;
      entry.going += goingCount;
      if (mine) entry.myGoing += 1;
      if (!entry.nextAt || meetup.startsAt < entry.nextAt) {
        entry.nextAt = meetup.startsAt;
        entry.nextMeetupId = meetup.id;
        entry.nextTitle = meetup.title;
      }
    } else {
      entry.held7d += 1;
    }
    byGroup.set(key, entry);
  }
  const rows = [...byGroup.values()]
    .map(({ nextAt: _nextAt, ...row }) => row)
    .sort((a, b) => (b.held7d + b.upcoming7d)
      - (a.held7d + a.upcoming7d)
      || b.going - a.going
      || a.communityName.localeCompare(b.communityName))
    .slice(0, 4);
  const activeGroups = byGroup.size;
  return {
    rows,
    myGroups: myGroupIds.size,
    activeGroups,
    quietGroups: Math.max(0, myGroupIds.size - activeGroups),
    held7d,
    upcoming7d,
    going,
    myGoing,
    today,
    weekend,
    quiet: held7d + upcoming7d === 0,
  };
}

// --- 2. Explore challenge regions -------------------------------------

export type ChallengeRegionRow = {
  city: string;
  participations: number;
  members: number;
  challenges: number;
  active: number;
  upcoming: number;
  sharePercent: number;
  topChallengeId: string;
  topTitle: string;
  myRegion: boolean;
};

export type ChallengeRegions = {
  rows: ChallengeRegionRow[];
  participations: number;
  known: number;
  unknown: number;
  kinds: number;
  challenges: number;
  quiet: boolean;
};

export function summarizeChallengeRegions(input: {
  challenges: {
    id: string; title: string; phase: string; seed?: boolean;
  }[];
  participants: { challengeId: string; userId: string }[];
  cities: Record<string, string>;
  myCity?: string;
}): ChallengeRegions {
  const open = new Map<string, { title: string; phase: string }>();
  for (const challenge of input.challenges) {
    if (!challenge.id || challenge.seed
      || challenge.phase === 'ended') continue;
    open.set(challenge.id, {
      title: challenge.title, phase: challenge.phase,
    });
  }
  type Entry = {
    city: string; participations: number; members: Set<string>;
    challenges: Set<string>; active: Set<string>;
    upcoming: Set<string>; byChallenge: Map<string, number>;
  };
  const byCity = new Map<string, Entry>();
  const seen = new Set<string>();
  let participations = 0;
  let known = 0;
  for (const participant of input.participants) {
    const challenge = open.get(participant.challengeId);
    if (!challenge || !participant.userId) continue;
    const key = `${participant.challengeId}:${participant.userId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    participations += 1;
    const city = (input.cities[participant.userId] ?? '').trim();
    if (!city) continue;
    known += 1;
    const cityKey = norm(city);
    const entry = byCity.get(cityKey) ?? {
      city, participations: 0, members: new Set<string>(),
      challenges: new Set<string>(), active: new Set<string>(),
      upcoming: new Set<string>(), byChallenge: new Map(),
    };
    entry.participations += 1;
    entry.members.add(participant.userId);
    entry.challenges.add(participant.challengeId);
    if (challenge.phase === 'active') {
      entry.active.add(participant.challengeId);
    } else {
      entry.upcoming.add(participant.challengeId);
    }
    entry.byChallenge.set(participant.challengeId,
      (entry.byChallenge.get(participant.challengeId) ?? 0) + 1);
    byCity.set(cityKey, entry);
  }
  const myCity = norm(input.myCity ?? '');
  const rows = [...byCity.entries()]
    .map(([key, entry]): ChallengeRegionRow => {
      const top = [...entry.byChallenge.entries()]
        .sort((a, b) => b[1] - a[1])[0];
      return {
        city: entry.city,
        participations: entry.participations,
        members: entry.members.size,
        challenges: entry.challenges.size,
        active: entry.active.size,
        upcoming: entry.upcoming.size,
        sharePercent: share(entry.participations, known),
        topChallengeId: top?.[0] ?? '',
        topTitle: top ? open.get(top[0])?.title ?? '' : '',
        myRegion: myCity !== '' && key === myCity,
      };
    })
    .sort((a, b) => b.participations - a.participations
      || b.members - a.members
      || a.city.localeCompare(b.city))
    .slice(0, 5);
  return {
    rows,
    participations,
    known,
    unknown: participations - known,
    kinds: byCity.size,
    challenges: new Set(
      [...byCity.values()].flatMap((entry) => [...entry.challenges]),
    ).size,
    quiet: known === 0,
  };
}

// --- 3. Meetup attendee follow summary --------------------------------

export type AttendeeFollowSummaryRow = {
  userId: string;
  displayName: string;
  username: string;
  sharedInterests: string[];
  relation: 'following' | 'follower' | 'mutual' | 'none';
};

export type AttendeeFollowSummary = {
  rows: AttendeeFollowSummaryRow[];
  attendees: number;
  following: number;
  followers: number;
  mutual: number;
  notYet: number;
  connectedSharePercent: number;
  quiet: boolean;
};

export function summarizeAttendeeFollowSummary(input: {
  attendees: {
    userId: string; displayName: string; username: string;
    interests: string[];
  }[];
  myUserId: string | null;
  myInterests: string[];
  followingIds: string[];
  followerIds: string[];
}): AttendeeFollowSummary {
  const following = new Set(input.followingIds);
  const followers = new Set(input.followerIds);
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  const seen = new Set<string>();
  const rows: AttendeeFollowSummaryRow[] = [];
  let followingCount = 0;
  let followerCount = 0;
  let mutual = 0;
  let notYet = 0;
  for (const attendee of input.attendees) {
    if (!attendee.userId || seen.has(attendee.userId)
      || attendee.userId === input.myUserId) continue;
    seen.add(attendee.userId);
    const iFollow = following.has(attendee.userId);
    const followsMe = followers.has(attendee.userId);
    if (iFollow) followingCount += 1;
    if (followsMe) followerCount += 1;
    if (iFollow && followsMe) mutual += 1;
    if (!iFollow && !followsMe) notYet += 1;
    const shared = [...new Map(
      attendee.interests
        .map((interest): [string, string] =>
          [norm(interest), interest.trim()])
        .filter(([key]) => key !== '' && mine.has(key)),
    ).values()];
    rows.push({
      userId: attendee.userId,
      displayName: attendee.displayName,
      username: attendee.username,
      sharedInterests: shared,
      relation: iFollow && followsMe ? 'mutual'
        : iFollow ? 'following'
          : followsMe ? 'follower' : 'none',
    });
  }
  const attendees = rows.length;
  const connected = attendees - notYet;
  return {
    rows: rows
      .sort((a, b) => b.sharedInterests.length
        - a.sharedInterests.length
        || a.displayName.localeCompare(b.displayName))
      .slice(0, 4),
    attendees,
    following: followingCount,
    followers: followerCount,
    mutual,
    notYet,
    connectedSharePercent: share(connected, attendees),
    quiet: attendees === 0,
  };
}

// --- 4. Group board hashtag ranking -----------------------------------

export type BoardHashtagRow = {
  tag: string;
  posts: number;
  authors: number;
  sharePercent: number;
  recent7d: number;
  prior7d: number;
  direction: 'up' | 'down' | 'flat' | 'new';
  photoPosts: number;
  latestPostId: string;
};

export type BoardHashtagRank = {
  rows: BoardHashtagRow[];
  taggedPosts: number;
  boardPosts: number;
  kinds: number;
  authors: number;
  quiet: boolean;
};

export function summarizeBoardHashtagRank(input: {
  posts: {
    id: string; userId: string; body: string; createdAt: string;
    kind: string; photoUrl: string | null;
  }[];
  now?: Date;
}): BoardHashtagRank {
  const now = input.now ?? new Date();
  type Entry = {
    tag: string; posts: number; authors: Set<string>;
    recent7d: number; prior7d: number; photoPosts: number;
    latestPostId: string; latestAt: string;
  };
  const byTag = new Map<string, Entry>();
  const seen = new Set<string>();
  const authors = new Set<string>();
  let taggedPosts = 0;
  let boardPosts = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.kind === 'announcement') {
      continue;
    }
    seen.add(post.id);
    boardPosts += 1;
    const tags = [...new Map(
      extractHashtags(post.body ?? '')
        .map((tag): [string, string] => [norm(tag), tag.trim()])
        .filter(([key]) => key !== '' && !key.startsWith('moa')),
    ).entries()];
    if (tags.length === 0) continue;
    taggedPosts += 1;
    if (post.userId) authors.add(post.userId);
    const time = timeOf(post.createdAt);
    const recent = inPastWindow(time, now, 7);
    const prior = Number.isFinite(time)
      && time >= now.getTime() - 14 * DAY_MS
      && time < now.getTime() - 7 * DAY_MS;
    for (const [key, label] of tags) {
      const entry = byTag.get(key) ?? {
        tag: label, posts: 0, authors: new Set<string>(),
        recent7d: 0, prior7d: 0, photoPosts: 0,
        latestPostId: post.id, latestAt: post.createdAt,
      };
      entry.posts += 1;
      if (post.userId) entry.authors.add(post.userId);
      if (recent) entry.recent7d += 1;
      if (prior) entry.prior7d += 1;
      if (post.photoUrl) entry.photoPosts += 1;
      if (post.createdAt > entry.latestAt) {
        entry.latestAt = post.createdAt;
        entry.latestPostId = post.id;
      }
      byTag.set(key, entry);
    }
  }
  const rows = [...byTag.values()]
    .map((entry): BoardHashtagRow => ({
      tag: entry.tag,
      posts: entry.posts,
      authors: entry.authors.size,
      sharePercent: share(entry.posts, taggedPosts),
      recent7d: entry.recent7d,
      prior7d: entry.prior7d,
      direction: entry.prior7d === 0 && entry.recent7d > 0 ? 'new'
        : entry.recent7d > entry.prior7d ? 'up'
          : entry.recent7d < entry.prior7d ? 'down' : 'flat',
      photoPosts: entry.photoPosts,
      latestPostId: entry.latestPostId,
    }))
    .sort((a, b) => b.posts - a.posts
      || b.recent7d - a.recent7d
      || a.tag.localeCompare(b.tag))
    .slice(0, 5);
  return {
    rows,
    taggedPosts,
    boardPosts,
    kinds: byTag.size,
    authors: authors.size,
    quiet: taggedPosts === 0,
  };
}

// --- 5. Challenge participant interest ranking ------------------------

export type ParticipantInterestRankRow = {
  interest: string;
  members: number;
  sharePercent: number;
  checkins: number;
  averageProgress: number;
  completed: number;
  creators: number;
  sharedWithMe: number;
  pairs: number;
  mine: boolean;
};

export type ParticipantInterestRank = {
  rows: ParticipantInterestRankRow[];
  participants: number;
  known: number;
  kinds: number;
  sharedMembers: number;
  quiet: boolean;
};

export function summarizeParticipantInterestRank(input: {
  participants: {
    userId: string; checkinCount: number; progress: number;
    completed: boolean; mine: boolean; isCreator: boolean;
  }[];
  interests: Record<string, string[]>;
  myInterests: string[];
}): ParticipantInterestRank {
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  type Entry = {
    interest: string; members: number; checkins: number;
    progressSum: number; completed: number; creators: number;
    sharedWithMe: number;
  };
  const byInterest = new Map<string, Entry>();
  const seen = new Set<string>();
  let participants = 0;
  let known = 0;
  let sharedMembers = 0;
  for (const participant of input.participants) {
    if (!participant.userId || seen.has(participant.userId)) continue;
    seen.add(participant.userId);
    participants += 1;
    const declared = [...new Map(
      (input.interests[participant.userId] ?? [])
        .map((interest): [string, string] =>
          [norm(interest), interest.trim()])
        .filter(([key]) => key !== ''),
    ).entries()];
    if (declared.length === 0) continue;
    known += 1;
    if (!participant.mine
      && declared.some(([key]) => mine.has(key))) {
      sharedMembers += 1;
    }
    for (const [key, label] of declared) {
      const entry = byInterest.get(key) ?? {
        interest: label, members: 0, checkins: 0, progressSum: 0,
        completed: 0, creators: 0, sharedWithMe: 0,
      };
      entry.members += 1;
      entry.checkins += Math.max(0, participant.checkinCount || 0);
      entry.progressSum += Math.max(0, Math.min(100,
        participant.progress || 0));
      if (participant.completed) entry.completed += 1;
      if (participant.isCreator) entry.creators += 1;
      if (!participant.mine && mine.has(key)) entry.sharedWithMe += 1;
      byInterest.set(key, entry);
    }
  }
  const rows = [...byInterest.entries()]
    .map(([key, entry]): ParticipantInterestRankRow => ({
      interest: entry.interest,
      members: entry.members,
      sharePercent: share(entry.members, known),
      checkins: entry.checkins,
      averageProgress: entry.members === 0 ? 0
        : Math.round(entry.progressSum / entry.members),
      completed: entry.completed,
      creators: entry.creators,
      sharedWithMe: entry.sharedWithMe,
      pairs: (entry.members * (entry.members - 1)) / 2,
      mine: mine.has(key),
    }))
    .sort((a, b) => b.members - a.members
      || b.checkins - a.checkins
      || a.interest.localeCompare(b.interest))
    .slice(0, 5);
  return {
    rows,
    participants,
    known,
    kinds: byInterest.size,
    sharedMembers,
    quiet: known === 0,
  };
}

// --- 6. My notification month -----------------------------------------

export type NotificationMonthKind =
  'like' | 'comment' | 'follow' | 'meetup' | 'challenge' | 'other';

export type NotificationMonth = {
  rows: {
    kind: NotificationMonthKind; count: number; unread: number;
    sharePercent: number;
  }[];
  weeks: { label: string; count: number; unread: number }[];
  total30d: number;
  prior30d: number;
  unread30d: number;
  today: number;
  actors30d: number;
  activeDays30d: number;
  direction: 'up' | 'down' | 'flat' | 'new';
  quiet: boolean;
};

const MONTH_KINDS: NotificationMonthKind[] =
  ['like', 'comment', 'follow', 'meetup', 'challenge', 'other'];

function monthKindOf(type: string): NotificationMonthKind {
  if (type === 'like') return 'like';
  if (type === 'comment' || type === 'mention') return 'comment';
  if (type === 'follow') return 'follow';
  if (type.startsWith('challenge')) return 'challenge';
  if (type === 'rsvp' || type.startsWith('meetup')
    || type.startsWith('community') || type === 'waitlist_promoted'
    || type === 'review_request') return 'meetup';
  return 'other';
}

export function summarizeNotificationMonth(input: {
  notifications: {
    id?: string; type: string; actorId: string | null;
    read: boolean; createdAt: string;
  }[];
  now?: Date;
}): NotificationMonth {
  const now = input.now ?? new Date();
  const counts = new Map<NotificationMonthKind,
    { count: number; unread: number }>(
    MONTH_KINDS.map((kind) => [kind, { count: 0, unread: 0 }]));
  const weeks = [3, 2, 1, 0].map((weeksAgo) => ({
    label: weeksAgo === 0 ? 'thisWeek' : `weeksAgo${weeksAgo}`,
    count: 0, unread: 0,
  }));
  const seen = new Set<string>();
  const actors = new Set<string>();
  const days = new Set<string>();
  let total30d = 0;
  let prior30d = 0;
  let unread30d = 0;
  let today = 0;
  const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  for (const item of input.notifications) {
    if (item.id) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
    }
    const time = timeOf(item.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()
      || time < now.getTime() - 60 * DAY_MS) continue;
    if (time < now.getTime() - 30 * DAY_MS) {
      prior30d += 1;
      continue;
    }
    total30d += 1;
    if (!item.read) unread30d += 1;
    if (item.actorId) actors.add(item.actorId);
    const date = new Date(time);
    const dayKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    days.add(dayKey);
    if (dayKey === todayKey) today += 1;
    const ageDays = (now.getTime() - time) / DAY_MS;
    if (ageDays < 28) {
      const bucket = weeks[3 - Math.floor(ageDays / 7)];
      bucket.count += 1;
      if (!item.read) bucket.unread += 1;
    }
    const bucket = counts.get(monthKindOf(item.type));
    if (bucket) {
      bucket.count += 1;
      if (!item.read) bucket.unread += 1;
    }
  }
  return {
    rows: MONTH_KINDS
      .map((kind) => ({
        kind,
        ...(counts.get(kind) ?? { count: 0, unread: 0 }),
        sharePercent: share(counts.get(kind)?.count ?? 0, total30d),
      }))
      .filter((row) => row.count > 0)
      .sort((a, b) => b.count - a.count),
    weeks,
    total30d,
    prior30d,
    unread30d,
    today,
    actors30d: actors.size,
    activeDays30d: days.size,
    direction: prior30d === 0 && total30d > 0 ? 'new'
      : total30d > prior30d ? 'up'
        : total30d < prior30d ? 'down' : 'flat',
    quiet: total30d === 0,
  };
}

// --- Admin aggregates -------------------------------------------------

export type Batch74AdminMetrics = {
  groupActivityWeekGroups: number | null;
  groupActivityWeekMeetups: number | null;
  groupActivityWeekGoing: number | null;
  challengeRegionKnown: number | null;
  challengeRegionKinds: number | null;
  challengeRegionChallenges: number | null;
  attendeeFollowPairsActive: number | null;
  attendeeFollowMembersActive: number | null;
  attendeeFollowMeetupsUpcoming: number | null;
  boardHashtagPosts30d: number | null;
  boardHashtagTags30d: number | null;
  boardHashtagAuthors30d: number | null;
  participantInterestMembers: number | null;
  participantInterestRankKinds: number | null;
  participantInterestChallenges: number | null;
  notifMonth30d: number | null;
  notifMonthUnread30d: number | null;
  notifMonthMembers30d: number | null;
};

export const BATCH74_ADMIN_UNAVAILABLE: Batch74AdminMetrics = {
  groupActivityWeekGroups: null,
  groupActivityWeekMeetups: null,
  groupActivityWeekGoing: null,
  challengeRegionKnown: null,
  challengeRegionKinds: null,
  challengeRegionChallenges: null,
  attendeeFollowPairsActive: null,
  attendeeFollowMembersActive: null,
  attendeeFollowMeetupsUpcoming: null,
  boardHashtagPosts30d: null,
  boardHashtagTags30d: null,
  boardHashtagAuthors30d: null,
  participantInterestMembers: null,
  participantInterestRankKinds: null,
  participantInterestChallenges: null,
  notifMonth30d: null,
  notifMonthUnread30d: null,
  notifMonthMembers30d: null,
};

export function summarizeBatch74AdminMetrics(input: {
  events: {
    id: string; communityId: string; startsAt: string; seed: boolean;
  }[] | null;
  rsvps: {
    eventId: string; userId: string; status: string;
  }[] | null;
  challenges: {
    id: string; phase: string; seed: boolean;
  }[] | null;
  participants: {
    challengeId: string; userId: string;
  }[] | null;
  profiles: {
    id: string; city: string; visibility: string | null;
    interests: string[];
  }[] | null;
  profileInterestsKnown: boolean;
  follows: {
    followerId: string; followedId: string; status: string;
  }[] | null;
  boardPosts: {
    id: string; communityId: string; userId: string; body: string;
    kind: string | null; createdAt: string;
  }[] | null;
  notifications: {
    id: string; userId: string; read: boolean; createdAt: string;
  }[] | null;
  now?: Date;
}): Batch74AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch74AdminMetrics = { ...BATCH74_ADMIN_UNAVAILABLE };

  const seedEvents = new Set<string>();
  const weekEvents = new Set<string>();
  const upcomingEvents = new Set<string>();
  if (input.events !== null) {
    const seen = new Set<string>();
    const groups = new Set<string>();
    let meetups = 0;
    for (const event of input.events) {
      if (!event.id || seen.has(event.id)) continue;
      seen.add(event.id);
      if (event.seed) {
        seedEvents.add(event.id);
        continue;
      }
      const time = timeOf(event.startsAt);
      if (!Number.isFinite(time)) continue;
      if (time >= now.getTime()) upcomingEvents.add(event.id);
      if (time < now.getTime() - 7 * DAY_MS
        || time > now.getTime() + 7 * DAY_MS) continue;
      meetups += 1;
      weekEvents.add(event.id);
      if (event.communityId) groups.add(event.communityId);
    }
    metrics.groupActivityWeekGroups = groups.size;
    metrics.groupActivityWeekMeetups = meetups;
  }

  const goingByEvent = new Map<string, Set<string>>();
  if (input.rsvps !== null && input.events !== null) {
    const going = new Set<string>();
    for (const rsvp of input.rsvps) {
      if (!rsvp.eventId || !rsvp.userId || rsvp.status !== 'going'
        || seedEvents.has(rsvp.eventId)) continue;
      const set = goingByEvent.get(rsvp.eventId) ?? new Set<string>();
      set.add(rsvp.userId);
      goingByEvent.set(rsvp.eventId, set);
      if (weekEvents.has(rsvp.eventId)) {
        going.add(`${rsvp.eventId}:${rsvp.userId}`);
      }
    }
    metrics.groupActivityWeekGoing = going.size;
    metrics.attendeeFollowMeetupsUpcoming = [...upcomingEvents]
      .filter((eventId) => (goingByEvent.get(eventId)?.size ?? 0) >= 2)
      .length;
  }

  const openChallenges = new Set<string>();
  if (input.challenges !== null) {
    for (const challenge of input.challenges) {
      if (!challenge.id || challenge.seed
        || challenge.phase === 'ended') continue;
      openChallenges.add(challenge.id);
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

  if (input.participants !== null && input.challenges !== null
    && input.profiles !== null) {
    const seen = new Set<string>();
    const kinds = new Set<string>();
    const regionChallenges = new Set<string>();
    const interestMembers = new Set<string>();
    const interestKinds = new Set<string>();
    const interestChallenges = new Set<string>();
    let known = 0;
    for (const participant of input.participants) {
      if (!participant.userId
        || !openChallenges.has(participant.challengeId)) continue;
      const key = `${participant.challengeId}:${participant.userId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const city = cityById.get(participant.userId);
      if (city) {
        known += 1;
        kinds.add(city);
        regionChallenges.add(participant.challengeId);
      }
      const interests = interestsById.get(participant.userId);
      if (interests) {
        interestMembers.add(participant.userId);
        interestChallenges.add(participant.challengeId);
        for (const interest of interests) interestKinds.add(interest);
      }
    }
    metrics.challengeRegionKnown = known;
    metrics.challengeRegionKinds = kinds.size;
    metrics.challengeRegionChallenges = regionChallenges.size;
    if (input.profileInterestsKnown) {
      metrics.participantInterestMembers = interestMembers.size;
      metrics.participantInterestRankKinds = interestKinds.size;
      metrics.participantInterestChallenges = interestChallenges.size;
    }
  }

  if (input.follows !== null && input.rsvps !== null
    && input.events !== null) {
    const seen = new Set<string>();
    const pairs = new Set<string>();
    const members = new Set<string>();
    for (const follow of input.follows) {
      if (!follow.followerId || !follow.followedId
        || follow.followerId === follow.followedId
        || follow.status !== 'active') continue;
      const key = `${follow.followerId}:${follow.followedId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      let sharedMeetup = false;
      for (const eventId of upcomingEvents) {
        const going = goingByEvent.get(eventId);
        if (going?.has(follow.followerId)
          && going.has(follow.followedId)) {
          sharedMeetup = true;
          break;
        }
      }
      if (!sharedMeetup) continue;
      pairs.add(key);
      members.add(follow.followerId);
      members.add(follow.followedId);
    }
    metrics.attendeeFollowPairsActive = pairs.size;
    metrics.attendeeFollowMembersActive = members.size;
  }

  if (input.boardPosts !== null) {
    const seen = new Set<string>();
    const tags = new Set<string>();
    const authors = new Set<string>();
    let posts30 = 0;
    for (const post of input.boardPosts) {
      if (!post.id || seen.has(post.id)
        || post.kind === 'announcement') continue;
      seen.add(post.id);
      if (!inPastWindow(timeOf(post.createdAt), now, 30)) continue;
      const found = [...new Set(
        extractHashtags(post.body ?? '').map(norm)
          .filter((tag) => tag !== '' && !tag.startsWith('moa')))];
      if (found.length === 0) continue;
      posts30 += 1;
      if (post.userId) authors.add(post.userId);
      for (const tag of found) tags.add(tag);
    }
    metrics.boardHashtagPosts30d = posts30;
    metrics.boardHashtagTags30d = tags.size;
    metrics.boardHashtagAuthors30d = authors.size;
  }

  if (input.notifications !== null) {
    const seen = new Set<string>();
    const members = new Set<string>();
    let total30 = 0;
    let unread30 = 0;
    for (const item of input.notifications) {
      if (!item.id || seen.has(item.id)) continue;
      seen.add(item.id);
      if (!inPastWindow(timeOf(item.createdAt), now, 30)) continue;
      total30 += 1;
      if (!item.read) unread30 += 1;
      if (item.userId) members.add(item.userId);
    }
    metrics.notifMonth30d = total30;
    metrics.notifMonthUnread30d = unread30;
    metrics.notifMonthMembers30d = members.size;
  }

  return metrics;
}
