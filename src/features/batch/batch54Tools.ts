/**
 * Batch unit 54 pure logic, six units in one PR, no migration:
 * 1. Home my-group news: upcoming meetups inside the groups I
 *    belong to, from the home rows already loaded. Board posts
 *    are not loaded on home, so this never claims board news;
 *    it is the next-meetup picture of my groups.
 * 2. Explore free meetups: upcoming meetups whose registered
 *    price is free, soonest first, with seats and topics.
 *    Samples/seeds/past meetups are not counted.
 * 3. Meetup review highlights: positive share, written reviews
 *    and up to three distinct highlight quotes (top rated, most
 *    detailed, latest positive) from the loaded reviews.
 * 4. Group popular members boost: board authors of the last
 *    30 days ranked by posts, photo posts and announcements,
 *    beside new/quiet member counts. Loaded board rows only.
 * 5. Challenge completion forecast boost: scenarios past the
 *    pace panel — checking in every remaining day, keeping the
 *    recent 7-day pace, the weekly rate 80% needs, and how many
 *    days can still be missed. Rejected check-ins never reach
 *    this function (the screen filters them out).
 * 6. Notification category summary boost: per-category totals,
 *    unread, today and 7-day counts over the loaded list, the
 *    action-needed types, and the oldest unread row. Tapping a
 *    row only sets the existing filter; nothing is auto-read.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Review/board/notification
 * bodies are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function within(value: string, since: number, now: Date): boolean {
  const time = timeOf(value);
  return Number.isFinite(time) && time >= since && time <= now.getTime();
}

// --- 1. Home my-group news -------------------------------------------

export type MyGroupNewsRow = {
  id: string;
  name: string;
  upcomingTotal: number;
  upcoming7d: number;
  nextTitle: string | null;
  nextStartsAt: string | null;
};

export type MyGroupNews = {
  myGroups: number;
  groupsWithUpcoming: number;
  quietGroups: number;
  upcomingMeetups: number;
  upcoming7d: number;
  goingMeetups: number;
  /** Groups with the soonest next meetup first, at most 3. */
  rows: MyGroupNewsRow[];
  quiet: boolean;
};

export function summarizeMyGroupNews(input: {
  groups: {
    id: string; name: string; member: boolean; mine: boolean;
    sample?: boolean; seed?: boolean; status?: string;
    upcomingCount: number; nextStartsAt: string | null;
  }[];
  meetups: {
    id: string; communityId: string; title: string;
    startsAt: string; rsvpedByMe: boolean; mine: boolean;
    sample?: boolean; seed?: boolean;
  }[];
  now?: Date;
}): MyGroupNews {
  const now = input.now ?? new Date();
  const soonEnd = now.getTime() + 7 * DAY_MS;
  const mine = input.groups.filter((group) => (group.member || group.mine)
    && !group.sample && !group.seed && group.status !== 'archived');
  const myIds = new Set(mine.map((group) => group.id));
  const upcoming = input.meetups.filter((meetup) => {
    const time = timeOf(meetup.startsAt);
    return myIds.has(meetup.communityId) && !meetup.sample
      && !meetup.seed && Number.isFinite(time) && time >= now.getTime();
  }).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const rows = mine.map((group) => {
    const own = upcoming.filter(
      (meetup) => meetup.communityId === group.id);
    return {
      id: group.id,
      name: group.name,
      upcomingTotal: own.length,
      upcoming7d: own.filter(
        (meetup) => timeOf(meetup.startsAt) <= soonEnd).length,
      nextTitle: own[0]?.title ?? null,
      nextStartsAt: own[0]?.startsAt ?? group.nextStartsAt,
    };
  }).sort((a, b) => {
    if (a.nextStartsAt && b.nextStartsAt) {
      return a.nextStartsAt.localeCompare(b.nextStartsAt);
    }
    if (a.nextStartsAt) return -1;
    if (b.nextStartsAt) return 1;
    return a.name.localeCompare(b.name);
  });
  const groupsWithUpcoming = rows.filter(
    (row) => row.upcomingTotal > 0).length;
  return {
    myGroups: mine.length,
    groupsWithUpcoming,
    quietGroups: mine.length - groupsWithUpcoming,
    upcomingMeetups: upcoming.length,
    upcoming7d: upcoming.filter(
      (meetup) => timeOf(meetup.startsAt) <= soonEnd).length,
    goingMeetups: upcoming.filter(
      (meetup) => meetup.rsvpedByMe || meetup.mine).length,
    rows: rows.slice(0, 3),
    quiet: mine.length === 0,
  };
}

// --- 2. Explore free meetups -----------------------------------------

export type FreeMeetupRow = {
  id: string;
  title: string;
  communityName: string;
  topic: string;
  startsAt: string;
  location: string | null;
  goingCount: number;
  seatsLeft: number | null;
  full: boolean;
  mine: boolean;
  rsvpedByMe: boolean;
};

export type FreeMeetups = {
  freeUpcoming: number;
  /** Free share of all real upcoming meetups, 0-100. */
  freeSharePercent: number;
  soon7d: number;
  withSeats: number;
  full: number;
  topics: number;
  goingTotal: number;
  /** Soonest first, at most 4. */
  rows: FreeMeetupRow[];
  quiet: boolean;
};

export function summarizeFreeMeetups(input: {
  meetups: {
    id: string; title: string; communityName: string; topic: string;
    startsAt: string; location: string | null;
    capacity: number | null; goingCount: number; priceKrw: number;
    rsvpedByMe: boolean; mine: boolean;
    sample?: boolean; seed?: boolean;
  }[];
  now?: Date;
}): FreeMeetups {
  const now = input.now ?? new Date();
  const soonEnd = now.getTime() + 7 * DAY_MS;
  const upcoming = input.meetups.filter((meetup) => {
    const time = timeOf(meetup.startsAt);
    return !meetup.sample && !meetup.seed && Number.isFinite(time)
      && time >= now.getTime();
  });
  const free = upcoming
    .filter((meetup) => meetup.priceKrw <= 0)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const seatsLeftOf = (meetup: (typeof free)[number]) => (
    meetup.capacity !== null && meetup.capacity > 0
      ? Math.max(0, meetup.capacity - meetup.goingCount)
      : null);
  return {
    freeUpcoming: free.length,
    freeSharePercent: upcoming.length === 0
      ? 0
      : Math.round((free.length / upcoming.length) * 100),
    soon7d: free.filter(
      (meetup) => timeOf(meetup.startsAt) <= soonEnd).length,
    withSeats: free.filter((meetup) => {
      const left = seatsLeftOf(meetup);
      return left === null || left > 0;
    }).length,
    full: free.filter((meetup) => seatsLeftOf(meetup) === 0).length,
    topics: new Set(free.map((meetup) => meetup.topic)
      .filter(Boolean)).size,
    goingTotal: free.reduce(
      (sum, meetup) => sum + Math.max(0, meetup.goingCount), 0),
    rows: free.slice(0, 4).map((meetup) => ({
      id: meetup.id,
      title: meetup.title,
      communityName: meetup.communityName,
      topic: meetup.topic,
      startsAt: meetup.startsAt,
      location: meetup.location,
      goingCount: Math.max(0, meetup.goingCount),
      seatsLeft: seatsLeftOf(meetup),
      full: seatsLeftOf(meetup) === 0,
      mine: meetup.mine,
      rsvpedByMe: meetup.rsvpedByMe,
    })),
    quiet: free.length === 0,
  };
}

// --- 3. Meetup review highlights -------------------------------------

export type ReviewHighlightKind = 'top' | 'detailed' | 'latest';

export type ReviewHighlight = {
  id: string;
  kind: ReviewHighlightKind;
  authorName: string;
  rating: number;
  snippet: string;
  createdAt: string;
  mine: boolean;
};

export type ReviewHighlights = {
  total: number;
  average: number | null;
  positive: number;
  positivePercent: number;
  withText: number;
  authors: number;
  recent30d: number;
  highlights: ReviewHighlight[];
  quiet: boolean;
};

export function summarizeReviewHighlights(input: {
  reviews: {
    id: string; userId: string; displayName: string; username: string;
    rating: number; body: string; createdAt: string; mine: boolean;
  }[];
  now?: Date;
}): ReviewHighlights {
  const now = input.now ?? new Date();
  const since30d = now.getTime() - 30 * DAY_MS;
  const reviews = input.reviews.filter(
    (review) => review.rating >= 1 && review.rating <= 5);
  const written = reviews.filter((review) => review.body.trim().length > 0);
  const positive = reviews.filter((review) => review.rating >= 4);
  const picked = new Map<string, ReviewHighlight>();
  const pick = (
    kind: ReviewHighlightKind,
    candidates: typeof written,
  ) => {
    const chosen = candidates.find((review) => !picked.has(review.id));
    if (!chosen) return;
    picked.set(chosen.id, {
      id: chosen.id,
      kind,
      authorName: chosen.displayName || chosen.username,
      rating: chosen.rating,
      snippet: chosen.body.trim().split('\n')[0].slice(0, 120),
      createdAt: chosen.createdAt,
      mine: chosen.mine,
    });
  };
  pick('top', [...written].sort((a, b) => b.rating - a.rating
    || b.body.trim().length - a.body.trim().length
    || b.createdAt.localeCompare(a.createdAt)));
  pick('detailed', [...written].sort(
    (a, b) => b.body.trim().length - a.body.trim().length
      || b.rating - a.rating
      || b.createdAt.localeCompare(a.createdAt)));
  pick('latest', written
    .filter((review) => review.rating >= 4)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  return {
    total: reviews.length,
    average: reviews.length === 0
      ? null
      : reviews.reduce((sum, review) => sum + review.rating, 0)
        / reviews.length,
    positive: positive.length,
    positivePercent: reviews.length === 0
      ? 0
      : Math.round((positive.length / reviews.length) * 100),
    withText: written.length,
    authors: new Set(reviews.map((review) => review.userId)
      .filter(Boolean)).size,
    recent30d: reviews.filter(
      (review) => within(review.createdAt, since30d, now)).length,
    highlights: [...picked.values()],
    quiet: reviews.length === 0,
  };
}

// --- 4. Group popular members boost ----------------------------------

export type PopularMemberRow = {
  userId: string;
  displayName: string;
  role: string;
  mine: boolean;
  posts30d: number;
  photoPosts30d: number;
  announcements30d: number;
  score: number;
  lastAt: string | null;
};

export type PopularMembers = {
  activeMembers: number;
  authors30d: number;
  quietMembers: number;
  newMembers30d: number;
  boardPosts30d: number;
  /** Top author's share of 30-day board posts, 0-100. */
  topSharePercent: number;
  rows: PopularMemberRow[];
  quiet: boolean;
};

export function summarizePopularMembers(input: {
  members: {
    userId: string; displayName: string; username: string;
    role: string; status: string; mine?: boolean;
    joinedAt?: string | null;
  }[];
  posts: {
    userId: string; displayName: string; kind: string;
    photoUrl: string | null; createdAt: string;
  }[];
  now?: Date;
}): PopularMembers {
  const now = input.now ?? new Date();
  const since30d = now.getTime() - 30 * DAY_MS;
  const active = input.members.filter(
    (member) => member.status === 'active' && member.userId);
  const memberById = new Map(active.map((member) => [member.userId, member]));
  const rows = new Map<string, PopularMemberRow>();
  const recentPosts = input.posts.filter(
    (post) => within(post.createdAt, since30d, now));
  for (const post of recentPosts) {
    const member = memberById.get(post.userId);
    if (!member) continue;
    let row = rows.get(post.userId);
    if (!row) {
      row = {
        userId: post.userId,
        displayName: member.displayName || member.username
          || post.displayName,
        role: member.role,
        mine: member.mine === true,
        posts30d: 0,
        photoPosts30d: 0,
        announcements30d: 0,
        score: 0,
        lastAt: null,
      };
      rows.set(post.userId, row);
    }
    row.posts30d += 1;
    if (post.photoUrl) row.photoPosts30d += 1;
    if (post.kind === 'announcement') row.announcements30d += 1;
    if (!row.lastAt || post.createdAt > row.lastAt) {
      row.lastAt = post.createdAt;
    }
  }
  for (const row of rows.values()) {
    row.score = row.posts30d * 2 + row.photoPosts30d
      + row.announcements30d;
  }
  const ranked = [...rows.values()].sort((a, b) => b.score - a.score
    || b.posts30d - a.posts30d
    || (b.lastAt ?? '').localeCompare(a.lastAt ?? '')
    || a.displayName.localeCompare(b.displayName));
  const boardPosts30d = ranked.reduce(
    (sum, row) => sum + row.posts30d, 0);
  return {
    activeMembers: active.length,
    authors30d: ranked.length,
    quietMembers: Math.max(0, active.length - ranked.length),
    newMembers30d: active.filter((member) => member.joinedAt
      && within(member.joinedAt, since30d, now)).length,
    boardPosts30d,
    topSharePercent: boardPosts30d === 0 || ranked.length === 0
      ? 0
      : Math.round((ranked[0].posts30d / boardPosts30d) * 100),
    rows: ranked.slice(0, 5),
    quiet: ranked.length === 0,
  };
}

// --- 5. Challenge completion forecast boost --------------------------

function dayNumber(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const time = Date.UTC(
    Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isFinite(time) ? Math.floor(time / DAY_MS) : null;
}

function dateKeyOfDay(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

export type CompletionForecast = {
  totalDays: number;
  checkedDays: number;
  /** Days still checkable, today included when unchecked. */
  remainingDays: number;
  /** Percent if every remaining day is checked in, 0-100. */
  dailyMaxPercent: number;
  /** Percent projected at the recent 7-day pace, 0-100. */
  paceProjectedPercent: number;
  recent7dCheckins: number;
  neededFor80: number;
  /** Check-ins per week 80% needs from here, null when done. */
  neededPerWeek80: number | null;
  /** Days that can still be missed and reach 80%, null when
   *  80% is already out of reach. */
  bufferDays80: number | null;
  /** Date 80% lands on when checking in daily from today. */
  reach80On: string | null;
  level: 'notStarted' | 'complete' | 'onTrack' | 'tight'
    | 'outOfReach' | 'ended';
};

export function summarizeCompletionForecast(input: {
  startsOn: string;
  endsOn: string;
  checkedDates: string[];
  today: string;
}): CompletionForecast {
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
  const checkedDays = checked.size;
  const todayOpen = today !== null && start !== null && end !== null
    && today >= start && today <= end && !checked.has(today);
  const remainingDays = end === null || today === null
    ? 0
    : Math.max(0, end - today) + (todayOpen ? 1 : 0);
  const recent7dCheckins = today === null
    ? 0
    : [...checked].filter((day) => day > today - 7 && day <= today).length;
  const target80 = Math.ceil(totalDays * 0.8);
  const neededFor80 = Math.max(0, target80 - checkedDays);
  const paceProjected = Math.min(
    totalDays,
    checkedDays + Math.round((recent7dCheckins / 7) * remainingDays));
  const weeksLeft = remainingDays / 7;
  const bufferDays80 = neededFor80 <= remainingDays
    ? remainingDays - neededFor80
    : null;
  const level: CompletionForecast['level'] = totalDays > 0
    && checkedDays >= totalDays
    ? 'complete'
    : today === null || start === null || today < start
      ? 'notStarted'
      : end !== null && today > end
        ? 'ended'
        : bufferDays80 === null
          ? 'outOfReach'
          : bufferDays80 <= 1
            ? 'tight'
            : 'onTrack';
  return {
    totalDays,
    checkedDays,
    remainingDays,
    dailyMaxPercent: totalDays === 0
      ? 0
      : Math.round(
        (Math.min(totalDays, checkedDays + remainingDays)
          / totalDays) * 100),
    paceProjectedPercent: totalDays === 0
      ? 0
      : Math.round((paceProjected / totalDays) * 100),
    recent7dCheckins,
    neededFor80,
    neededPerWeek80: neededFor80 === 0 || weeksLeft <= 0
      ? null
      : Math.ceil(neededFor80 / weeksLeft),
    bufferDays80,
    reach80On: neededFor80 > 0 && bufferDays80 !== null
      && today !== null
      ? dateKeyOfDay(today + (todayOpen ? 0 : 1) + neededFor80 - 1)
      : null,
    level,
  };
}

// --- 6. Notification category summary boost --------------------------

export const NOTIFICATION_CATEGORY_ORDER = [
  'social', 'follows', 'meetups', 'challenges', 'reminders',
] as const;
export type NotificationCategoryKey =
  (typeof NOTIFICATION_CATEGORY_ORDER)[number];

const ACTION_NEEDED_TYPES = new Set([
  'review_request', 'waitlist_promoted', 'meetup_rescheduled',
  'community_rejected', 'challenge_checkin_rejected',
]);

export type NotificationCategoryRow = {
  category: NotificationCategoryKey;
  total: number;
  unread: number;
  today: number;
  last7d: number;
  /** Share of all unread, 0-100. */
  unreadSharePercent: number;
};

export type NotificationCategorySummary = {
  total: number;
  unread: number;
  today: number;
  last7d: number;
  actors7d: number;
  actionNeeded: number;
  actionNeededUnread: number;
  oldestUnreadAt: string | null;
  topUnreadCategory: NotificationCategoryKey | null;
  rows: NotificationCategoryRow[];
  quiet: boolean;
};

export function summarizeNotificationCategories(input: {
  items: {
    type: string; category: string; read: boolean;
    createdAt: string; actorId: string | null;
  }[];
  now?: Date;
}): NotificationCategorySummary {
  const now = input.now ?? new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const since7d = now.getTime() - 7 * DAY_MS;
  const unreadTotal = input.items.filter((item) => !item.read).length;
  const rows = NOTIFICATION_CATEGORY_ORDER.map((category) => {
    const own = input.items.filter((item) => item.category === category);
    const unread = own.filter((item) => !item.read).length;
    return {
      category,
      total: own.length,
      unread,
      today: own.filter((item) => {
        const time = timeOf(item.createdAt);
        return Number.isFinite(time) && time >= startOfToday.getTime()
          && time <= now.getTime();
      }).length,
      last7d: own.filter(
        (item) => within(item.createdAt, since7d, now)).length,
      unreadSharePercent: unreadTotal === 0
        ? 0
        : Math.round((unread / unreadTotal) * 100),
    };
  });
  const unreadTimes = input.items
    .filter((item) => !item.read
      && Number.isFinite(timeOf(item.createdAt)))
    .map((item) => item.createdAt)
    .sort();
  const topRow = [...rows].sort((a, b) => b.unread - a.unread)[0];
  return {
    total: input.items.length,
    unread: unreadTotal,
    today: rows.reduce((sum, row) => sum + row.today, 0),
    last7d: rows.reduce((sum, row) => sum + row.last7d, 0),
    actors7d: new Set(input.items
      .filter((item) => within(item.createdAt, since7d, now))
      .map((item) => item.actorId).filter(Boolean)).size,
    actionNeeded: input.items.filter(
      (item) => ACTION_NEEDED_TYPES.has(item.type)).length,
    actionNeededUnread: input.items.filter(
      (item) => ACTION_NEEDED_TYPES.has(item.type) && !item.read).length,
    oldestUnreadAt: unreadTimes[0] ?? null,
    topUnreadCategory: topRow && topRow.unread > 0
      ? topRow.category
      : null,
    rows,
    quiet: input.items.length === 0,
  };
}

// --- Admin aggregates ------------------------------------------------

export type Batch54AdminMetrics = {
  groupNewsGroupsUpcoming: number | null;
  groupNewsMeetups7d: number | null;
  groupNewsGroupsQuiet: number | null;
  freeMeetupsUpcoming: number | null;
  freeMeetupsSoon7d: number | null;
  freeMeetupsWithSeats: number | null;
  reviewHighlights90d: number | null;
  reviewHighlightPositive90d: number | null;
  reviewEvents90d: number | null;
  popularBoardPosts30d: number | null;
  popularPhotoPosts30d: number | null;
  popularAuthors30d: number | null;
  forecastActiveChallenges: number | null;
  forecastEnding7d: number | null;
  forecastCheckinMembers7d: number | null;
  notifCategory7d: number | null;
  notifCategoryUnread7d: number | null;
  notifActionNeeded7d: number | null;
};

export const BATCH54_ADMIN_UNAVAILABLE: Batch54AdminMetrics = {
  groupNewsGroupsUpcoming: null,
  groupNewsMeetups7d: null,
  groupNewsGroupsQuiet: null,
  freeMeetupsUpcoming: null,
  freeMeetupsSoon7d: null,
  freeMeetupsWithSeats: null,
  reviewHighlights90d: null,
  reviewHighlightPositive90d: null,
  reviewEvents90d: null,
  popularBoardPosts30d: null,
  popularPhotoPosts30d: null,
  popularAuthors30d: null,
  forecastActiveChallenges: null,
  forecastEnding7d: null,
  forecastCheckinMembers7d: null,
  notifCategory7d: null,
  notifCategoryUnread7d: null,
  notifActionNeeded7d: null,
};

export function summarizeBatch54AdminMetrics(input: {
  communities: { id: string; seed?: boolean }[] | null;
  events: {
    communityId: string; startsAt: string;
    capacity: number | null;
    /** Null when the price column was unavailable. */
    priceKrw: number | null;
    goingCount: number | null;
    seed?: boolean;
  }[] | null;
  reviews: {
    eventId: string; rating: number; createdAt: string;
  }[] | null;
  boardPosts: {
    userId: string; createdAt: string;
    /** Null when the photo column was unavailable. */
    photo: boolean | null;
  }[] | null;
  challenges: {
    startsOn: string; endsOn: string; seed?: boolean;
  }[] | null;
  checkins: { userId: string; createdAt: string }[] | null;
  notifications: {
    type: string;
    /** Null when the read column was unavailable. */
    read: boolean | null;
    createdAt: string;
  }[] | null;
  now?: Date;
}): Batch54AdminMetrics {
  const now = input.now ?? new Date();
  const since7d = now.getTime() - 7 * DAY_MS;
  const since30d = now.getTime() - 30 * DAY_MS;
  const since90d = now.getTime() - 90 * DAY_MS;

  let groupNewsGroupsUpcoming: number | null = null;
  let groupNewsMeetups7d: number | null = null;
  let groupNewsGroupsQuiet: number | null = null;
  let freeMeetupsUpcoming: number | null = null;
  let freeMeetupsSoon7d: number | null = null;
  let freeMeetupsWithSeats: number | null = null;
  if (input.events) {
    const upcoming = input.events.filter((event) => {
      const time = timeOf(event.startsAt);
      return !event.seed && Number.isFinite(time)
        && time >= now.getTime();
    });
    const soon = upcoming.filter(
      (event) => timeOf(event.startsAt) <= now.getTime() + 7 * DAY_MS);
    groupNewsMeetups7d = soon.length;
    if (input.communities) {
      const realGroups = input.communities.filter(
        (group) => !group.seed);
      const withUpcoming = new Set(
        upcoming.map((event) => event.communityId).filter(Boolean));
      groupNewsGroupsUpcoming = realGroups.filter(
        (group) => withUpcoming.has(group.id)).length;
      groupNewsGroupsQuiet = realGroups.length
        - groupNewsGroupsUpcoming;
    }
    if (upcoming.some((event) => event.priceKrw === null)) {
      freeMeetupsUpcoming = null;
      freeMeetupsSoon7d = null;
      freeMeetupsWithSeats = null;
    } else {
      const free = upcoming.filter(
        (event) => (event.priceKrw ?? 0) <= 0);
      freeMeetupsUpcoming = free.length;
      freeMeetupsSoon7d = free.filter(
        (event) => timeOf(event.startsAt)
          <= now.getTime() + 7 * DAY_MS).length;
      freeMeetupsWithSeats = free.some(
        (event) => event.capacity !== null
          && event.goingCount === null)
        ? null
        : free.filter((event) => event.capacity === null
          || event.capacity <= 0
          || (event.goingCount ?? 0) < event.capacity).length;
    }
  }

  let reviewHighlights90d: number | null = null;
  let reviewHighlightPositive90d: number | null = null;
  let reviewEvents90d: number | null = null;
  if (input.reviews) {
    const recent = input.reviews.filter(
      (review) => within(review.createdAt, since90d, now));
    reviewHighlights90d = recent.length;
    reviewHighlightPositive90d = recent.filter(
      (review) => review.rating >= 4).length;
    reviewEvents90d = new Set(
      recent.map((review) => review.eventId).filter(Boolean)).size;
  }

  let popularBoardPosts30d: number | null = null;
  let popularPhotoPosts30d: number | null = null;
  let popularAuthors30d: number | null = null;
  if (input.boardPosts) {
    const recent = input.boardPosts.filter(
      (post) => within(post.createdAt, since30d, now));
    popularBoardPosts30d = recent.length;
    popularPhotoPosts30d = recent.some((post) => post.photo === null)
      ? null
      : recent.filter((post) => post.photo).length;
    popularAuthors30d = new Set(
      recent.map((post) => post.userId).filter(Boolean)).size;
  }

  let forecastActiveChallenges: number | null = null;
  let forecastEnding7d: number | null = null;
  if (input.challenges) {
    const pad = (value: number) => String(value).padStart(2, '0');
    const todayKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const weekKey = dateKeyOfDay(
      (dayNumber(todayKey) ?? 0) + 7);
    const active = input.challenges.filter(
      (challenge) => !challenge.seed
        && challenge.startsOn <= todayKey
        && challenge.endsOn >= todayKey);
    forecastActiveChallenges = active.length;
    forecastEnding7d = active.filter(
      (challenge) => challenge.endsOn <= weekKey).length;
  }

  let forecastCheckinMembers7d: number | null = null;
  if (input.checkins) {
    forecastCheckinMembers7d = new Set(input.checkins
      .filter((checkin) => within(checkin.createdAt, since7d, now))
      .map((checkin) => checkin.userId).filter(Boolean)).size;
  }

  let notifCategory7d: number | null = null;
  let notifCategoryUnread7d: number | null = null;
  let notifActionNeeded7d: number | null = null;
  if (input.notifications) {
    const recent = input.notifications.filter(
      (item) => within(item.createdAt, since7d, now));
    notifCategory7d = recent.length;
    notifCategoryUnread7d = recent.some((item) => item.read === null)
      ? null
      : recent.filter((item) => !item.read).length;
    notifActionNeeded7d = recent.filter(
      (item) => ACTION_NEEDED_TYPES.has(item.type)).length;
  }

  return {
    groupNewsGroupsUpcoming,
    groupNewsMeetups7d,
    groupNewsGroupsQuiet,
    freeMeetupsUpcoming,
    freeMeetupsSoon7d,
    freeMeetupsWithSeats,
    reviewHighlights90d,
    reviewHighlightPositive90d,
    reviewEvents90d,
    popularBoardPosts30d,
    popularPhotoPosts30d,
    popularAuthors30d,
    forecastActiveChallenges,
    forecastEnding7d,
    forecastCheckinMembers7d,
    notifCategory7d,
    notifCategoryUnread7d,
    notifActionNeeded7d,
  };
}
