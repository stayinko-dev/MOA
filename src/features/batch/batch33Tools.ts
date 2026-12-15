/**
 * Batch unit 33 pure logic, no migration:
 * 1. Home week strip: the next seven local days (today first)
 *    with the meetups already loaded on home, so a member sees
 *    the shape of their week at a glance. Sample/seed meetups
 *    stay labeled, never counted as real plans.
 * 2. Explore region cards: instead of a map (no coordinates are
 *    stored), each region derived from meetup locations gets a
 *    card with real counts — meetups, this-week meetups, people
 *    going, free meetups, top topics, and the next meetup.
 *    Favorite regions and the member's own city pin first.
 * 3. Interest weekly digest: what changed in the last seven
 *    days inside the member's declared interests — new posts,
 *    upcoming meetups, active challenges, new groups — from
 *    rows home already loaded. Nothing is invented; a quiet
 *    interest says so, and no interests means no digest.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Interest names and digest
 * contents are never reported.
 */

// --- shared -------------------------------------------------------

export function localDateKeyOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

// --- 1. Home week strip -------------------------------------------

export type WeekMeetup = {
  id: string;
  title: string;
  topic: string;
  startsAt: string;
  location: string | null;
  goingCount: number;
  mine: boolean;
  rsvpedByMe: boolean;
  sample?: boolean;
  seed?: boolean;
};

export type WeekDay = {
  dateKey: string;
  /** 0 = Sunday … 6 = Saturday, for localized labels. */
  weekday: number;
  dayOfMonth: number;
  isToday: boolean;
  meetups: WeekMeetup[];
  /** Real meetups I host or attend that day. */
  myCount: number;
};

export type WeekStrip = {
  days: WeekDay[];
  /** Real (non-sample, non-seed) meetups across the 7 days. */
  totalReal: number;
  /** Days with at least one real meetup. */
  busyDays: number;
  /** Real meetups I host or attend this week. */
  myTotal: number;
  hasSample: boolean;
};

/**
 * Seven local days starting today. A meetup lands on the local
 * calendar day it starts; past meetups earlier today still show
 * (they are part of today's shape) but days before today never do.
 */
export function buildWeekStrip(
  meetups: WeekMeetup[] | null,
  now = new Date(),
): WeekStrip {
  const days: WeekDay[] = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(now, index);
    return {
      dateKey: localDateKeyOf(date),
      weekday: date.getDay(),
      dayOfMonth: date.getDate(),
      isToday: index === 0,
      meetups: [],
      myCount: 0,
    };
  });
  const byKey = new Map(days.map((day) => [day.dateKey, day]));
  let hasSample = false;
  for (const meetup of meetups ?? []) {
    const started = new Date(meetup.startsAt);
    if (Number.isNaN(started.getTime())) continue;
    const day = byKey.get(localDateKeyOf(started));
    if (!day) continue;
    day.meetups.push(meetup);
    if (meetup.sample || meetup.seed) hasSample = true;
    else if (meetup.mine || meetup.rsvpedByMe) day.myCount += 1;
  }
  let totalReal = 0;
  let busyDays = 0;
  let myTotal = 0;
  for (const day of days) {
    day.meetups.sort((a, b) => a.startsAt.localeCompare(b.startsAt)
      || a.title.localeCompare(b.title));
    const real = day.meetups.filter((m) => !m.sample && !m.seed);
    totalReal += real.length;
    if (real.length > 0) busyDays += 1;
    myTotal += day.myCount;
  }
  return { days, totalReal, busyDays, myTotal, hasSample };
}

// --- 2. Explore region cards --------------------------------------

export type RegionMeetup = {
  id: string;
  title: string;
  topic: string;
  startsAt: string;
  /** Region label derived by the caller from the free-text
   *  location (regionOfLocation); null when unlocated. */
  region: string | null;
  goingCount: number;
  priceKrw: number;
  sample?: boolean;
  seed?: boolean;
};

export type RegionCard = {
  region: string;
  meetupCount: number;
  /** Meetups starting within the next seven days. */
  thisWeekCount: number;
  goingTotal: number;
  freeCount: number;
  /** Top topics in the region, busiest first, at most three. */
  topTopics: { topic: string; count: number }[];
  nextMeetup: { id: string; title: string; startsAt: string } | null;
  favorite: boolean;
  /** The member's own city resolves to this region. */
  mine: boolean;
  hasSample: boolean;
};

/**
 * One card per region with upcoming meetups. The member's own
 * region and favorite regions pin first, then busiest first.
 * Sample/seed meetups are labeled on the card, not hidden.
 */
export function buildRegionCards(input: {
  meetups: RegionMeetup[] | null;
  favoriteRegions?: string[];
  myRegion?: string | null;
  now?: Date;
}): RegionCard[] {
  const now = input.now ?? new Date();
  const weekEnd = addDays(now, 7).getTime();
  const favorites = new Set(input.favoriteRegions ?? []);
  const byRegion = new Map<string, RegionMeetup[]>();
  for (const meetup of input.meetups ?? []) {
    if (!meetup.region) continue;
    if (new Date(meetup.startsAt).getTime() < now.getTime()) continue;
    const list = byRegion.get(meetup.region) ?? [];
    list.push(meetup);
    byRegion.set(meetup.region, list);
  }
  const cards: RegionCard[] = [...byRegion.entries()].map(([region, list]) => {
    const sorted = [...list].sort((a, b) =>
      a.startsAt.localeCompare(b.startsAt) || a.title.localeCompare(b.title));
    const topicCounts = new Map<string, number>();
    for (const meetup of list) {
      if (meetup.topic) {
        topicCounts.set(meetup.topic, (topicCounts.get(meetup.topic) ?? 0) + 1);
      }
    }
    return {
      region,
      meetupCount: list.length,
      thisWeekCount: list.filter((m) =>
        new Date(m.startsAt).getTime() < weekEnd).length,
      goingTotal: list.reduce((sum, m) => sum + Math.max(0, m.goingCount), 0),
      freeCount: list.filter((m) => m.priceKrw <= 0).length,
      topTopics: [...topicCounts.entries()]
        .map(([topic, count]) => ({ topic, count }))
        .sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic))
        .slice(0, 3),
      nextMeetup: sorted[0]
        ? { id: sorted[0].id, title: sorted[0].title, startsAt: sorted[0].startsAt }
        : null,
      favorite: favorites.has(region),
      mine: Boolean(input.myRegion) && input.myRegion === region,
      hasSample: list.some((m) => m.sample || m.seed),
    };
  });
  return cards.sort((a, b) =>
    Number(b.mine) - Number(a.mine)
    || Number(b.favorite) - Number(a.favorite)
    || b.meetupCount - a.meetupCount
    || b.goingTotal - a.goingTotal
    || a.region.localeCompare(b.region));
}

export function summarizeRegionCards(cards: RegionCard[]): {
  regions: number;
  meetups: number;
  thisWeek: number;
} {
  return {
    regions: cards.length,
    meetups: cards.reduce((sum, card) => sum + card.meetupCount, 0),
    thisWeek: cards.reduce((sum, card) => sum + card.thisWeekCount, 0),
  };
}

// --- 3. Interest weekly digest ------------------------------------

export type DigestPost = {
  id: string;
  topics: string[];
  createdAt: string;
  likeCount: number;
  commentCount: number;
  sample?: boolean;
  scheduledAt?: string | null;
};

export type DigestMeetup = {
  id: string;
  topic: string;
  startsAt: string;
  sample?: boolean;
  seed?: boolean;
};

export type DigestChallenge = {
  id: string;
  topic: string;
  startsOn: string;
  endsOn: string;
  seed?: boolean;
};

export type DigestGroup = {
  id: string;
  topic: string;
  createdAt?: string;
  sample?: boolean;
  seed?: boolean;
  status?: string;
};

export type InterestDigestRow = {
  interest: string;
  /** Posts in this interest from the last seven days. */
  newPosts: number;
  /** Reactions (likes + comments) on those posts. */
  reactions: number;
  /** Upcoming meetups in this interest. */
  upcomingMeetups: number;
  /** Challenges active today in this interest. */
  activeChallenges: number;
  /** Groups created in the last seven days in this interest. */
  newGroups: number;
  quiet: boolean;
};

export type InterestDigest = {
  rows: InterestDigestRow[];
  /** Interests with any movement this week. */
  activeInterests: number;
  totalNewPosts: number;
  totalUpcomingMeetups: number;
  quiet: boolean;
};

/**
 * Last-seven-days movement inside the member's declared
 * interests, from rows home already loaded. Sample/seed rows
 * never count as movement; scheduled posts are not published
 * yet and do not count either.
 */
export function buildInterestDigest(input: {
  interests: string[];
  posts: DigestPost[] | null;
  meetups: DigestMeetup[] | null;
  challenges: DigestChallenge[] | null;
  groups: DigestGroup[] | null;
  now?: Date;
}): InterestDigest {
  const now = input.now ?? new Date();
  const weekAgo = now.getTime() - 7 * 24 * 3600_000;
  const todayKey = localDateKeyOf(now);
  const interests = [...new Set(
    input.interests.map((item) => item.trim()).filter(Boolean))];
  const rows: InterestDigestRow[] = interests.map((interest) => {
    const posts = (input.posts ?? []).filter((post) =>
      !post.sample && !post.scheduledAt
      && post.topics.includes(interest)
      && new Date(post.createdAt).getTime() >= weekAgo);
    const upcomingMeetups = (input.meetups ?? []).filter((meetup) =>
      !meetup.sample && !meetup.seed
      && meetup.topic === interest
      && new Date(meetup.startsAt).getTime() >= now.getTime()).length;
    const activeChallenges = (input.challenges ?? []).filter((challenge) =>
      !challenge.seed
      && challenge.topic === interest
      && challenge.startsOn <= todayKey
      && todayKey <= challenge.endsOn).length;
    const newGroups = (input.groups ?? []).filter((group) =>
      !group.sample && !group.seed && group.status !== 'archived'
      && group.topic === interest
      && group.createdAt
      && new Date(group.createdAt).getTime() >= weekAgo).length;
    const row: InterestDigestRow = {
      interest,
      newPosts: posts.length,
      reactions: posts.reduce(
        (sum, post) => sum + Math.max(0, post.likeCount)
          + Math.max(0, post.commentCount), 0),
      upcomingMeetups,
      activeChallenges,
      newGroups,
      quiet: false,
    };
    row.quiet = row.newPosts === 0 && row.upcomingMeetups === 0
      && row.activeChallenges === 0 && row.newGroups === 0;
    return row;
  }).sort((a, b) =>
    Number(a.quiet) - Number(b.quiet)
    || (b.newPosts + b.upcomingMeetups + b.activeChallenges + b.newGroups)
      - (a.newPosts + a.upcomingMeetups + a.activeChallenges + a.newGroups)
    || a.interest.localeCompare(b.interest));
  return {
    rows,
    activeInterests: rows.filter((row) => !row.quiet).length,
    totalNewPosts: rows.reduce((sum, row) => sum + row.newPosts, 0),
    totalUpcomingMeetups: rows.reduce(
      (sum, row) => sum + row.upcomingMeetups, 0),
    quiet: rows.every((row) => row.quiet),
  };
}

// --- Admin aggregates ---------------------------------------------

export type Batch33AdminMetrics = {
  /** Non-seed meetups starting in the next seven days. */
  weekStripMeetups7d: number | null;
  /** Distinct local days with meetups in that window. */
  weekStripBusyDays7d: number | null;
  /** Members going to those meetups. */
  weekStripGoing7d: number | null;
  /** Regions with upcoming located meetups. */
  regionCardsActive: number | null;
  /** Upcoming meetups with a derivable region. */
  regionCardsLocatedUpcoming: number | null;
  /** Largest region by upcoming meetups. */
  regionCardsLargest: number | null;
  /** Members with at least one declared interest. */
  digestMembersWithInterests: number | null;
  /** Members with three or more declared interests. */
  digestMembers3PlusInterests: number | null;
  /** Distinct interests declared across members. */
  digestDistinctInterests: number | null;
};

export const BATCH33_ADMIN_UNAVAILABLE: Batch33AdminMetrics = {
  weekStripMeetups7d: null,
  weekStripBusyDays7d: null,
  weekStripGoing7d: null,
  regionCardsActive: null,
  regionCardsLocatedUpcoming: null,
  regionCardsLargest: null,
  digestMembersWithInterests: null,
  digestMembers3PlusInterests: null,
  digestDistinctInterests: null,
};

export type Batch33AdminInput = {
  /** Upcoming non-seed events admin can read, or null. Region
   *  is derived by the caller; only counts leave here. */
  upcomingEvents: {
    startsAt: string;
    region: string | null;
    goingCount: number;
  }[] | null;
  /** Declared interest counts per member, or null. Interest
   *  names are counted for distinctness, never shown. */
  profileInterests: string[][] | null;
  now?: Date;
};

export function summarizeBatch33AdminMetrics(
  input: Batch33AdminInput,
): Batch33AdminMetrics {
  const now = input.now ?? new Date();
  let weekStripMeetups7d: number | null = null;
  let weekStripBusyDays7d: number | null = null;
  let weekStripGoing7d: number | null = null;
  let regionCardsActive: number | null = null;
  let regionCardsLocatedUpcoming: number | null = null;
  let regionCardsLargest: number | null = null;
  if (input.upcomingEvents) {
    const weekEnd = addDays(now, 7).getTime();
    const thisWeek = input.upcomingEvents.filter((event) => {
      const at = new Date(event.startsAt).getTime();
      return at >= now.getTime() && at < weekEnd;
    });
    weekStripMeetups7d = thisWeek.length;
    weekStripBusyDays7d = new Set(thisWeek.map((event) =>
      localDateKeyOf(new Date(event.startsAt)))).size;
    weekStripGoing7d = thisWeek.reduce(
      (sum, event) => sum + Math.max(0, event.goingCount), 0);
    const byRegion = new Map<string, number>();
    for (const event of input.upcomingEvents) {
      if (event.region) {
        byRegion.set(event.region, (byRegion.get(event.region) ?? 0) + 1);
      }
    }
    regionCardsActive = byRegion.size;
    regionCardsLocatedUpcoming = [...byRegion.values()]
      .reduce((sum, count) => sum + count, 0);
    regionCardsLargest = [...byRegion.values()]
      .reduce((max, count) => Math.max(max, count), 0);
  }

  let digestMembersWithInterests: number | null = null;
  let digestMembers3PlusInterests: number | null = null;
  let digestDistinctInterests: number | null = null;
  if (input.profileInterests) {
    const cleaned = input.profileInterests.map((interests) =>
      [...new Set(interests.map((item) => item.trim()).filter(Boolean))]);
    digestMembersWithInterests = cleaned
      .filter((interests) => interests.length > 0).length;
    digestMembers3PlusInterests = cleaned
      .filter((interests) => interests.length >= 3).length;
    digestDistinctInterests = new Set(cleaned.flat()).size;
  }

  return {
    weekStripMeetups7d,
    weekStripBusyDays7d,
    weekStripGoing7d,
    regionCardsActive,
    regionCardsLocatedUpcoming,
    regionCardsLargest,
    digestMembersWithInterests,
    digestMembers3PlusInterests,
    digestDistinctInterests,
  };
}
