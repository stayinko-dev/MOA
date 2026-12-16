import { regionOfLocation } from '../explore/exploreBrowse';

/**
 * Batch unit 66 pure logic, six units in one PR, no migration:
 * 1. Home recommended-meetup reasons: why each real upcoming
 *    meetup is recommended, from declared interests, my own
 *    activity topics, region, timing, price and seats. Sample
 *    and seed meetups, mine and already-going never count.
 * 2. Explore group activity ranking: real groups ranked by
 *    upcoming and past meetups and known member counts. Board
 *    activity is not loaded in explore, so it is not claimed.
 * 3. Meetup attendee region matching: attendees whose declared
 *    city matches mine or the meetup region, shared declared
 *    interests first. Private profiles stay unknown.
 * 4. Group board reviews: review-category board posts only,
 *    announcements excluded, newest first.
 * 5. Challenge streak highlights: consecutive counted check-in
 *    days per participant. Rejected check-ins never count.
 * 6. My group meetups: upcoming meetups in groups I belong to,
 *    my going and waitlisted counts and quiet groups.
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

function dedupeTopics(topics: string[]): [string, string][] {
  return [...new Map(topics
    .map((topic): [string, string] => [norm(topic), topic.trim()])
    .filter(([key]) => key !== '')).entries()];
}

// --- 1. Home recommended-meetup reasons -------------------------------

export type MeetupReasonKind =
  | 'interest' | 'activity' | 'sameRegion' | 'soon' | 'free'
  | 'seats' | 'popular' | 'member' | 'openJoin';

export type MeetupReason = {
  kind: MeetupReasonKind;
  topic: string;
  days: number;
  seatsLeft: number | null;
  going: number;
};

export type MeetupReasonRow = {
  id: string;
  title: string;
  topic: string;
  startsAt: string;
  score: number;
  reasons: MeetupReason[];
};

export type MeetupReasonBoost = {
  rows: MeetupReasonRow[];
  candidates: number;
  withInterest: number;
  withRegion: number;
  soon: number;
  free: number;
  quiet: boolean;
};

export function summarizeMeetupReasonBoost(input: {
  meetups: {
    id: string; title: string; topic: string; startsAt: string;
    location: string | null; capacity: number | null;
    goingCount: number; priceKrw: number; member: boolean;
    joinPolicy: string; rsvpedByMe: boolean; mine: boolean;
    sample: boolean; seed?: boolean;
  }[];
  interests: string[];
  city: string;
  /** Topic weights from my own joined/hosted activity. */
  activityWeights: Record<string, number>;
  now?: Date;
}): MeetupReasonBoost {
  const now = input.now ?? new Date();
  const interests = new Set(input.interests.map(norm).filter(Boolean));
  const activity = new Map(Object.entries(input.activityWeights)
    .map(([topic, weight]) => [norm(topic), weight]));
  const myRegion = regionOfLocation(input.city);
  const seen = new Set<string>();
  const rows: MeetupReasonRow[] = [];
  let withInterest = 0;
  let withRegion = 0;
  let soon = 0;
  let free = 0;
  for (const meetup of input.meetups) {
    if (meetup.sample || meetup.seed || !meetup.id
      || seen.has(meetup.id) || meetup.mine || meetup.rsvpedByMe) {
      continue;
    }
    seen.add(meetup.id);
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()) continue;
    const days = Math.floor((time - now.getTime()) / DAY_MS);
    const topicKey = norm(meetup.topic);
    const seatsLeft = meetup.capacity !== null && meetup.capacity > 0
      ? meetup.capacity - meetup.goingCount : null;
    const reasons: MeetupReason[] = [];
    let score = 0;
    const add = (kind: MeetupReasonKind, points: number) => {
      reasons.push({
        kind,
        topic: meetup.topic,
        days,
        seatsLeft,
        going: Math.max(0, meetup.goingCount),
      });
      score += points;
    };
    if (topicKey !== '' && interests.has(topicKey)) {
      add('interest', 40);
      withInterest += 1;
    } else if (topicKey !== '' && (activity.get(topicKey) ?? 0) > 0) {
      add('activity', 20 + Math.min(10, activity.get(topicKey) ?? 0));
    }
    const region = regionOfLocation(meetup.location);
    if (myRegion && region && norm(region) === norm(myRegion)) {
      add('sameRegion', 25);
      withRegion += 1;
    }
    if (days <= 7) {
      add('soon', 10);
      soon += 1;
    }
    if (meetup.priceKrw === 0) {
      add('free', 5);
      free += 1;
    }
    if (seatsLeft !== null && seatsLeft > 0 && seatsLeft <= 3) {
      add('seats', 8);
    }
    if (meetup.goingCount >= 5) add('popular', 6);
    if (meetup.member) add('member', 8);
    else if (meetup.joinPolicy === 'open') add('openJoin', 4);
    if (reasons.length === 0) continue;
    rows.push({
      id: meetup.id,
      title: meetup.title,
      topic: meetup.topic,
      startsAt: meetup.startsAt,
      score,
      reasons,
    });
  }
  rows.sort((a, b) => b.score - a.score
    || a.startsAt.localeCompare(b.startsAt)
    || a.title.localeCompare(b.title));
  return {
    rows: rows.slice(0, 4),
    candidates: rows.length,
    withInterest,
    withRegion,
    soon,
    free,
    quiet: rows.length === 0,
  };
}

// --- 2. Explore group activity ranking --------------------------------

export type GroupActivityRow = {
  id: string;
  name: string;
  topic: string;
  score: number;
  upcoming: number;
  past: number;
  membersKnown: number | null;
  new30d: boolean;
  joined: boolean;
  openJoin: boolean;
  nextStartsAt: string | null;
};

export type GroupActivityRank = {
  rows: GroupActivityRow[];
  groups: number;
  activeGroups: number;
  upcoming: number;
  quiet: boolean;
};

export function summarizeGroupActivityRank(input: {
  groups: {
    id: string; name: string; topic: string; joinPolicy: string;
    memberCount: number | null; upcomingCount: number;
    pastCount: number; nextStartsAt: string | null;
    member: boolean; sample: boolean; seed?: boolean;
    status?: string; createdAt?: string;
  }[];
  now?: Date;
}): GroupActivityRank {
  const now = input.now ?? new Date();
  const newSince = now.getTime() - 30 * DAY_MS;
  const seen = new Set<string>();
  const rows: GroupActivityRow[] = [];
  let activeGroups = 0;
  let upcoming = 0;
  for (const group of input.groups) {
    if (group.sample || group.seed || !group.id || seen.has(group.id)
      || group.status === 'archived') continue;
    seen.add(group.id);
    const upcomingCount = Math.max(0, group.upcomingCount);
    const pastCount = Math.max(0, group.pastCount);
    upcoming += upcomingCount;
    if (upcomingCount > 0 || pastCount > 0) activeGroups += 1;
    const membersKnown = group.memberCount === null
      ? null : Math.max(0, group.memberCount);
    const created = group.createdAt ? timeOf(group.createdAt) : NaN;
    const new30d = Number.isFinite(created) && created >= newSince
      && created <= now.getTime();
    // Upcoming meetups weigh most; a known member count only
    // breaks the scale gently so hidden counts never punish a
    // group the viewer cannot read.
    const score = upcomingCount * 10
      + Math.min(pastCount, 20) * 2
      + (membersKnown === null
        ? 0 : Math.min(10, Math.floor(membersKnown / 10)))
      + (new30d ? 3 : 0);
    rows.push({
      id: group.id,
      name: group.name,
      topic: group.topic,
      score,
      upcoming: upcomingCount,
      past: pastCount,
      membersKnown,
      new30d,
      joined: group.member,
      openJoin: group.joinPolicy === 'open',
      nextStartsAt: group.nextStartsAt,
    });
  }
  rows.sort((a, b) => b.score - a.score
    || b.upcoming - a.upcoming
    || a.name.localeCompare(b.name));
  return {
    rows: rows.slice(0, 5),
    groups: rows.length,
    activeGroups,
    upcoming,
    quiet: rows.length === 0,
  };
}

// --- 3. Meetup attendee region matching -------------------------------

export type AttendeeRegionMatchRow = {
  userId: string;
  displayName: string;
  city: string;
  sameCity: boolean;
  meetupRegion: boolean;
  sharedInterests: string[];
};

export type AttendeeRegionMatch = {
  rows: AttendeeRegionMatchRow[];
  attendees: number;
  knownCity: number;
  sameCity: number;
  meetupRegion: number;
  matched: number;
  unknownCity: number;
  quiet: boolean;
};

export function summarizeAttendeeRegionMatch(input: {
  attendees: {
    userId: string; displayName: string; city: string;
    interests: string[]; mine: boolean;
  }[];
  myCity: string;
  meetupLocation: string | null;
  myInterests: string[];
}): AttendeeRegionMatch {
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  const myCityKey = norm(input.myCity);
  const myRegion = regionOfLocation(input.myCity);
  const meetupRegion = regionOfLocation(input.meetupLocation);
  const seen = new Set<string>();
  const rows: AttendeeRegionMatchRow[] = [];
  let attendees = 0;
  let knownCity = 0;
  let sameCity = 0;
  let meetupRegionCount = 0;
  for (const attendee of input.attendees) {
    if (!attendee.userId || seen.has(attendee.userId)
      || attendee.mine) continue;
    seen.add(attendee.userId);
    attendees += 1;
    const city = attendee.city.trim();
    if (city === '') continue;
    knownCity += 1;
    const region = regionOfLocation(city);
    const isSameCity = myCityKey !== ''
      && (norm(city) === myCityKey
        || (myRegion !== null && region !== null
          && norm(region) === norm(myRegion)));
    const isMeetupRegion = meetupRegion !== null && region !== null
      && norm(region) === norm(meetupRegion);
    if (isSameCity) sameCity += 1;
    if (isMeetupRegion) meetupRegionCount += 1;
    if (!isSameCity && !isMeetupRegion) continue;
    rows.push({
      userId: attendee.userId,
      displayName: attendee.displayName,
      city,
      sameCity: isSameCity,
      meetupRegion: isMeetupRegion,
      sharedInterests: dedupeTopics(attendee.interests)
        .filter(([key]) => mine.has(key))
        .map(([, label]) => label),
    });
  }
  rows.sort((a, b) => Number(b.sameCity) - Number(a.sameCity)
    || b.sharedInterests.length - a.sharedInterests.length
    || a.displayName.localeCompare(b.displayName));
  return {
    rows: rows.slice(0, 4),
    attendees,
    knownCity,
    sameCity,
    meetupRegion: meetupRegionCount,
    matched: rows.length,
    unknownCity: attendees - knownCity,
    quiet: rows.length === 0,
  };
}

// --- 4. Group board reviews -------------------------------------------

export type BoardReviewRow = {
  id: string;
  displayName: string;
  excerpt: string;
  createdAt: string;
  hasPhoto: boolean;
  mine: boolean;
  detailed: boolean;
};

export type BoardReviews = {
  rows: BoardReviewRow[];
  reviews: number;
  authors: number;
  last30d: number;
  withPhoto: number;
  mine: number;
  detailed: number;
  quiet: boolean;
};

export function summarizeBoardReviews(input: {
  posts: {
    id: string; userId: string; displayName: string; body: string;
    createdAt: string; mine: boolean; kind: string;
    category: string; photoUrl: string | null;
  }[];
  now?: Date;
}): BoardReviews {
  const now = input.now ?? new Date();
  const since30 = now.getTime() - 30 * DAY_MS;
  const seen = new Set<string>();
  const authors = new Set<string>();
  const rows: BoardReviewRow[] = [];
  let last30d = 0;
  let withPhoto = 0;
  let mine = 0;
  let detailed = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id)
      || post.kind === 'announcement'
      || post.category !== 'review') continue;
    seen.add(post.id);
    const body = post.body.trim();
    const time = timeOf(post.createdAt);
    authors.add(post.userId);
    if (Number.isFinite(time) && time >= since30
      && time <= now.getTime()) last30d += 1;
    if (post.photoUrl) withPhoto += 1;
    if (post.mine) mine += 1;
    const isDetailed = body.length >= 80;
    if (isDetailed) detailed += 1;
    rows.push({
      id: post.id,
      displayName: post.displayName,
      excerpt: body.slice(0, 80),
      createdAt: post.createdAt,
      hasPhoto: post.photoUrl !== null,
      mine: post.mine,
      detailed: isDetailed,
    });
  }
  rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    rows: rows.slice(0, 4),
    reviews: rows.length,
    authors: authors.size,
    last30d,
    withPhoto,
    mine,
    detailed,
    quiet: rows.length === 0,
  };
}

// --- 5. Challenge streak highlights -----------------------------------

export type StreakHighlightRow = {
  userId: string;
  displayName: string;
  longest: number;
  current: number;
  checkinDays: number;
  mine: boolean;
};

export type StreakHighlights = {
  rows: StreakHighlightRow[];
  members: number;
  withStreak3Plus: number;
  longest: number;
  myCurrent: number;
  myLongest: number;
  checkedToday: number;
  quiet: boolean;
};

function dayNumberOfDateKey(key: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(key);
  if (!match) return null;
  const time = Date.UTC(
    Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isFinite(time) ? Math.floor(time / DAY_MS) : null;
}

export function summarizeStreakHighlights(input: {
  checkins: {
    userId: string; displayName: string; checkinDate: string;
    reviewStatus: string; mine: boolean;
  }[];
  participants: { userId: string; displayName: string; mine: boolean }[];
  now?: Date;
}): StreakHighlights {
  const now = input.now ?? new Date();
  const todayKey = `${now.getFullYear()}-${
    String(now.getMonth() + 1).padStart(2, '0')}-${
    String(now.getDate()).padStart(2, '0')}`;
  const today = dayNumberOfDateKey(todayKey) ?? 0;
  const names = new Map<string, { name: string; mine: boolean }>();
  for (const participant of input.participants) {
    if (!participant.userId) continue;
    names.set(participant.userId, {
      name: participant.displayName,
      mine: participant.mine,
    });
  }
  const daysByUser = new Map<string, Set<number>>();
  for (const checkin of input.checkins) {
    if (!checkin.userId || checkin.reviewStatus === 'rejected') continue;
    const day = dayNumberOfDateKey(checkin.checkinDate);
    if (day === null || day > today) continue;
    if (!names.has(checkin.userId)) {
      names.set(checkin.userId, {
        name: checkin.displayName,
        mine: checkin.mine,
      });
    }
    const set = daysByUser.get(checkin.userId) ?? new Set();
    set.add(day);
    daysByUser.set(checkin.userId, set);
  }
  const rows: StreakHighlightRow[] = [];
  let withStreak3Plus = 0;
  let longest = 0;
  let myCurrent = 0;
  let myLongest = 0;
  let checkedToday = 0;
  for (const [userId, days] of daysByUser) {
    const sorted = [...days].sort((a, b) => a - b);
    let best = 0;
    let run = 0;
    let previous: number | null = null;
    for (const day of sorted) {
      run = previous !== null && day === previous + 1 ? run + 1 : 1;
      best = Math.max(best, run);
      previous = day;
    }
    // A streak is still current when the last check-in was
    // today or yesterday; older runs are history only.
    const last = sorted[sorted.length - 1];
    let current = 0;
    if (last === today || last === today - 1) {
      current = 1;
      for (let day = last - 1; days.has(day); day -= 1) current += 1;
    }
    const meta = names.get(userId) ?? { name: '', mine: false };
    if (best >= 3) withStreak3Plus += 1;
    longest = Math.max(longest, best);
    if (days.has(today)) checkedToday += 1;
    if (meta.mine) {
      myCurrent = current;
      myLongest = best;
    }
    rows.push({
      userId,
      displayName: meta.name,
      longest: best,
      current,
      checkinDays: days.size,
      mine: meta.mine,
    });
  }
  rows.sort((a, b) => b.longest - a.longest
    || b.current - a.current
    || b.checkinDays - a.checkinDays
    || a.displayName.localeCompare(b.displayName));
  return {
    rows: rows.slice(0, 4),
    members: rows.length,
    withStreak3Plus,
    longest,
    myCurrent,
    myLongest,
    checkedToday,
    quiet: rows.length === 0,
  };
}

// --- 6. My group meetups ----------------------------------------------

export type MyGroupMeetupRow = {
  groupId: string;
  groupName: string;
  upcoming: number;
  next7d: number;
  myGoing: number;
  nextStartsAt: string | null;
};

export type MyGroupMeetups = {
  rows: MyGroupMeetupRow[];
  groups: number;
  groupsWithUpcoming: number;
  quietGroups: number;
  upcoming30d: number;
  next7d: number;
  myGoing: number;
  myWaitlisted: number;
  hosting: number;
  nextMeetup: {
    id: string; title: string; groupName: string; startsAt: string;
  } | null;
  quiet: boolean;
};

export function summarizeMyGroupMeetups(input: {
  groups: {
    id: string; name: string; role: string; status: string;
  }[];
  meetups: {
    id: string; communityId: string; title: string;
    startsAt: string; myStatus: string; hosting: boolean;
    seed?: boolean;
  }[];
  now?: Date;
}): MyGroupMeetups {
  const now = input.now ?? new Date();
  const in7d = now.getTime() + 7 * DAY_MS;
  const in30d = now.getTime() + 30 * DAY_MS;
  const active = new Map<string, string>();
  for (const group of input.groups) {
    if (!group.id || group.status !== 'active'
      || active.has(group.id)) continue;
    active.set(group.id, group.name);
  }
  type Bucket = {
    upcoming: number; next7d: number; myGoing: number;
    nextTime: number; nextStartsAt: string | null;
  };
  const byGroup = new Map<string, Bucket>();
  const seen = new Set<string>();
  let upcoming30d = 0;
  let next7d = 0;
  let myGoing = 0;
  let myWaitlisted = 0;
  let hosting = 0;
  let nextMeetup: MyGroupMeetups['nextMeetup'] = null;
  let nextTime = Number.POSITIVE_INFINITY;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.seed
      || !active.has(meetup.communityId)) continue;
    seen.add(meetup.id);
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()) continue;
    const bucket = byGroup.get(meetup.communityId) ?? {
      upcoming: 0, next7d: 0, myGoing: 0,
      nextTime: Number.POSITIVE_INFINITY, nextStartsAt: null,
    };
    bucket.upcoming += 1;
    if (time <= in7d) {
      bucket.next7d += 1;
      next7d += 1;
    }
    if (time <= in30d) upcoming30d += 1;
    if (meetup.myStatus === 'going') {
      bucket.myGoing += 1;
      myGoing += 1;
    }
    if (meetup.myStatus === 'waitlisted') myWaitlisted += 1;
    if (meetup.hosting) hosting += 1;
    if (time < bucket.nextTime) {
      bucket.nextTime = time;
      bucket.nextStartsAt = meetup.startsAt;
    }
    byGroup.set(meetup.communityId, bucket);
    if (time < nextTime) {
      nextTime = time;
      nextMeetup = {
        id: meetup.id,
        title: meetup.title,
        groupName: active.get(meetup.communityId) ?? '',
        startsAt: meetup.startsAt,
      };
    }
  }
  const rows = [...byGroup.entries()]
    .map(([groupId, bucket]): MyGroupMeetupRow => ({
      groupId,
      groupName: active.get(groupId) ?? '',
      upcoming: bucket.upcoming,
      next7d: bucket.next7d,
      myGoing: bucket.myGoing,
      nextStartsAt: bucket.nextStartsAt,
    }))
    .sort((a, b) => b.upcoming - a.upcoming
      || b.myGoing - a.myGoing
      || a.groupName.localeCompare(b.groupName))
    .slice(0, 4);
  return {
    rows,
    groups: active.size,
    groupsWithUpcoming: byGroup.size,
    quietGroups: active.size - byGroup.size,
    upcoming30d,
    next7d,
    myGoing,
    myWaitlisted,
    hosting,
    nextMeetup,
    quiet: active.size === 0,
  };
}

// --- Admin aggregates -------------------------------------------------

export type Batch66AdminMetrics = {
  reasonMeetupsUpcoming: number | null;
  reasonFreeUpcoming: number | null;
  reasonSoonUpcoming: number | null;
  groupRankGroups: number | null;
  groupRankWithUpcoming: number | null;
  groupRankUpcomingMeetups: number | null;
  regionMatchGoingUpcoming: number | null;
  regionMatchKnownCityMembers: number | null;
  regionMatchCityKinds: number | null;
  boardReviewPosts30d: number | null;
  boardReviewGroups30d: number | null;
  boardReviewAuthors30d: number | null;
  streakCheckins30d: number | null;
  streakMembers30d: number | null;
  streakLongMembers: number | null;
  myGroupMeetupActiveGroups: number | null;
  myGroupMeetupsUpcoming: number | null;
  myGroupGoingUpcoming: number | null;
};

export const BATCH66_ADMIN_UNAVAILABLE: Batch66AdminMetrics = {
  reasonMeetupsUpcoming: null,
  reasonFreeUpcoming: null,
  reasonSoonUpcoming: null,
  groupRankGroups: null,
  groupRankWithUpcoming: null,
  groupRankUpcomingMeetups: null,
  regionMatchGoingUpcoming: null,
  regionMatchKnownCityMembers: null,
  regionMatchCityKinds: null,
  boardReviewPosts30d: null,
  boardReviewGroups30d: null,
  boardReviewAuthors30d: null,
  streakCheckins30d: null,
  streakMembers30d: null,
  streakLongMembers: null,
  myGroupMeetupActiveGroups: null,
  myGroupMeetupsUpcoming: null,
  myGroupGoingUpcoming: null,
};

export function summarizeBatch66AdminMetrics(input: {
  communities: {
    id: string; status: string; seed: boolean;
  }[] | null;
  events: {
    id: string; communityId: string; startsAt: string;
    priceKrw: number; seed: boolean;
  }[] | null;
  /** False when event prices could not be read. */
  eventPriceKnown: boolean;
  rsvps: { eventId: string; userId: string; status: string }[] | null;
  memberships: {
    communityId: string; userId: string; status: string;
  }[] | null;
  profiles: {
    id: string; city: string; visibility: string;
  }[] | null;
  /** False when profile cities could not be read. */
  profileCityKnown: boolean;
  boardPosts: {
    communityId: string; userId: string; category: string;
    createdAt: string;
  }[] | null;
  /** False when board categories could not be read. */
  boardCategoryKnown: boolean;
  checkins: {
    userId: string; checkinDate: string; reviewStatus: string;
  }[] | null;
  now?: Date;
}): Batch66AdminMetrics {
  const now = input.now ?? new Date();
  const in7d = now.getTime() + 7 * DAY_MS;
  const since30 = now.getTime() - 30 * DAY_MS;

  const upcomingEvents = new Map<string, {
    communityId: string; startsAt: string; priceKrw: number;
  }>();
  if (input.events !== null) {
    for (const event of input.events) {
      if (!event.id || upcomingEvents.has(event.id)
        || event.seed) continue;
      const time = timeOf(event.startsAt);
      if (!Number.isFinite(time) || time < now.getTime()) continue;
      upcomingEvents.set(event.id, {
        communityId: event.communityId,
        startsAt: event.startsAt,
        priceKrw: event.priceKrw,
      });
    }
  }

  let reasonMeetupsUpcoming: number | null = null;
  let reasonFreeUpcoming: number | null = null;
  let reasonSoonUpcoming: number | null = null;
  if (input.events !== null) {
    reasonMeetupsUpcoming = upcomingEvents.size;
    reasonSoonUpcoming = [...upcomingEvents.values()]
      .filter((event) => timeOf(event.startsAt) <= in7d).length;
    if (input.eventPriceKnown) {
      reasonFreeUpcoming = [...upcomingEvents.values()]
        .filter((event) => event.priceKrw === 0).length;
    }
  }

  let groupRankGroups: number | null = null;
  let groupRankWithUpcoming: number | null = null;
  let groupRankUpcomingMeetups: number | null = null;
  if (input.communities !== null && input.events !== null) {
    const realGroups = new Set<string>();
    for (const community of input.communities) {
      if (!community.id || community.seed
        || community.status === 'archived') continue;
      realGroups.add(community.id);
    }
    const withUpcoming = new Set<string>();
    let upcoming = 0;
    for (const event of upcomingEvents.values()) {
      if (!realGroups.has(event.communityId)) continue;
      withUpcoming.add(event.communityId);
      upcoming += 1;
    }
    groupRankGroups = realGroups.size;
    groupRankWithUpcoming = withUpcoming.size;
    groupRankUpcomingMeetups = upcoming;
  }

  let regionMatchGoingUpcoming: number | null = null;
  let regionMatchKnownCityMembers: number | null = null;
  let regionMatchCityKinds: number | null = null;
  if (input.events !== null && input.rsvps !== null) {
    const going = new Set<string>();
    for (const rsvp of input.rsvps) {
      if (rsvp.status !== 'going' || !rsvp.userId
        || !upcomingEvents.has(rsvp.eventId)) continue;
      going.add(`${rsvp.eventId}:${rsvp.userId}`);
    }
    regionMatchGoingUpcoming = going.size;
  }
  if (input.profiles !== null && input.profileCityKnown) {
    const cities = new Set<string>();
    let known = 0;
    for (const profile of input.profiles) {
      if (!profile.id || profile.visibility === 'private') continue;
      const city = norm(profile.city);
      if (city === '') continue;
      known += 1;
      cities.add(city);
    }
    regionMatchKnownCityMembers = known;
    regionMatchCityKinds = cities.size;
  }

  let boardReviewPosts30d: number | null = null;
  let boardReviewGroups30d: number | null = null;
  let boardReviewAuthors30d: number | null = null;
  if (input.boardPosts !== null && input.boardCategoryKnown) {
    const groups = new Set<string>();
    const authors = new Set<string>();
    let count = 0;
    for (const post of input.boardPosts) {
      if (post.category !== 'review') continue;
      const time = timeOf(post.createdAt);
      if (!Number.isFinite(time) || time < since30
        || time > now.getTime()) continue;
      count += 1;
      if (post.communityId) groups.add(post.communityId);
      if (post.userId) authors.add(post.userId);
    }
    boardReviewPosts30d = count;
    boardReviewGroups30d = groups.size;
    boardReviewAuthors30d = authors.size;
  }

  let streakCheckins30d: number | null = null;
  let streakMembers30d: number | null = null;
  let streakLongMembers: number | null = null;
  if (input.checkins !== null) {
    const todayKey = `${now.getFullYear()}-${
      String(now.getMonth() + 1).padStart(2, '0')}-${
      String(now.getDate()).padStart(2, '0')}`;
    const today = dayNumberOfDateKey(todayKey) ?? 0;
    const daysByUser = new Map<string, Set<number>>();
    const members30 = new Set<string>();
    let count30 = 0;
    for (const checkin of input.checkins) {
      if (!checkin.userId || checkin.reviewStatus === 'rejected') {
        continue;
      }
      const day = dayNumberOfDateKey(checkin.checkinDate);
      if (day === null || day > today) continue;
      const set = daysByUser.get(checkin.userId) ?? new Set();
      if (!set.has(day) && day > today - 30) {
        count30 += 1;
        members30.add(checkin.userId);
      }
      set.add(day);
      daysByUser.set(checkin.userId, set);
    }
    let longMembers = 0;
    for (const days of daysByUser.values()) {
      const sorted = [...days].sort((a, b) => a - b);
      let run = 0;
      let previous: number | null = null;
      let best = 0;
      for (const day of sorted) {
        run = previous !== null && day === previous + 1 ? run + 1 : 1;
        best = Math.max(best, run);
        previous = day;
      }
      if (best >= 3) longMembers += 1;
    }
    streakCheckins30d = count30;
    streakMembers30d = members30.size;
    streakLongMembers = longMembers;
  }

  let myGroupMeetupActiveGroups: number | null = null;
  let myGroupMeetupsUpcoming: number | null = null;
  let myGroupGoingUpcoming: number | null = null;
  if (input.memberships !== null) {
    const activeGroups = new Set<string>();
    for (const membership of input.memberships) {
      if (membership.status !== 'active'
        || !membership.communityId) continue;
      activeGroups.add(membership.communityId);
    }
    myGroupMeetupActiveGroups = activeGroups.size;
    if (input.events !== null) {
      myGroupMeetupsUpcoming = [...upcomingEvents.values()]
        .filter((event) => activeGroups.has(event.communityId)).length;
      if (input.rsvps !== null) {
        const going = new Set<string>();
        for (const rsvp of input.rsvps) {
          if (rsvp.status !== 'going' || !rsvp.userId) continue;
          const event = upcomingEvents.get(rsvp.eventId);
          if (!event || !activeGroups.has(event.communityId)) continue;
          going.add(`${rsvp.eventId}:${rsvp.userId}`);
        }
        myGroupGoingUpcoming = going.size;
      }
    }
  }

  return {
    reasonMeetupsUpcoming,
    reasonFreeUpcoming,
    reasonSoonUpcoming,
    groupRankGroups,
    groupRankWithUpcoming,
    groupRankUpcomingMeetups,
    regionMatchGoingUpcoming,
    regionMatchKnownCityMembers,
    regionMatchCityKinds,
    boardReviewPosts30d,
    boardReviewGroups30d,
    boardReviewAuthors30d,
    streakCheckins30d,
    streakMembers30d,
    streakLongMembers,
    myGroupMeetupActiveGroups,
    myGroupMeetupsUpcoming,
    myGroupGoingUpcoming,
  };
}
