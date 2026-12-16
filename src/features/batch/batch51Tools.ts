import type { TrustStats } from '../trust/trust';
import {
  BOARD_CATEGORIES, type BoardCategory,
} from '../meetups/groupDetail';

/**
 * Batch unit 51 pure logic, no migration:
 * 1. Home weekend curation: the home meetup list already
 *    loads upcoming meetups. This narrows to the coming
 *    weekend (the rest of this weekend on Sat/Sun, otherwise
 *    next Sat-Sun) and ranks a short pick list with honest
 *    reasons — my interest, near my city, free, seats left,
 *    people going. Sample and seed meetups never count, and
 *    full meetups sink to the back instead of disappearing.
 * 2. Host trust card: the trust panel already shows hosted /
 *    attended / review counts from the member_trust_stats
 *    RPC. This turns those same real counts into a level
 *    (new / first / steady / proven) plus one guidance line,
 *    so a first-time host reads as "check the details"
 *    rather than as a blank. No score is invented, no-show
 *    counts are never used here, and a null stats payload
 *    (RPC not applied yet) hides the card upstream.
 * 3. Group category activity: the group board already loads
 *    posts with categories. This sums the last 30 days per
 *    category against the 30 before — posts, authors, photo
 *    posts, latest activity, share — with announcements
 *    counted separately, never as a board category.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Meetup titles, host
 * names, and post bodies are never reported.
 */

// --- 1. Home weekend curation ----------------------------------------

export type WeekendWindow = {
  /** Inclusive start (local midnight of Saturday, or now). */
  start: Date;
  /** Exclusive end (local midnight after Sunday). */
  end: Date;
  /** True when today is already Saturday or Sunday. */
  thisWeekend: boolean;
};

export function weekendWindow(now: Date = new Date()): WeekendWindow {
  const day = now.getDay();
  const saturday = new Date(now);
  saturday.setHours(0, 0, 0, 0);
  if (day === 0) {
    // Sunday: the weekend started yesterday.
    saturday.setDate(saturday.getDate() - 1);
  } else if (day !== 6) {
    saturday.setDate(saturday.getDate() + (6 - day));
  }
  const end = new Date(saturday);
  end.setDate(end.getDate() + 2);
  return { start: saturday, end, thisWeekend: day === 0 || day === 6 };
}

export type WeekendMeetup = {
  id: string;
  title: string;
  topic: string;
  startsAt: string;
  location: string | null;
  priceKrw: number;
  goingCount: number;
  capacity: number | null;
  rsvpedByMe?: boolean;
  mine?: boolean;
  past?: boolean;
  sample?: boolean;
  seed?: boolean;
};

export type WeekendReason =
  | 'interest' | 'nearby' | 'free' | 'seats' | 'popular' | 'going';

export type WeekendPick = {
  meetup: WeekendMeetup;
  day: 'saturday' | 'sunday';
  full: boolean;
  seatsLeft: number | null;
  reasons: WeekendReason[];
  score: number;
};

export type WeekendCuration = {
  window: WeekendWindow;
  total: number;
  saturdayCount: number;
  sundayCount: number;
  freeCount: number;
  fullCount: number;
  goingTotal: number;
  picks: WeekendPick[];
};

export function buildWeekendCuration(input: {
  meetups: WeekendMeetup[];
  interests: string[];
  myCity: string;
  now?: Date;
  limit?: number;
}): WeekendCuration {
  const now = input.now ?? new Date();
  const window = weekendWindow(now);
  const interests = new Set(input.interests);
  const city = input.myCity.trim().toLowerCase();
  const real = input.meetups.filter((meetup) => {
    const time = new Date(meetup.startsAt).getTime();
    return !meetup.sample && !meetup.seed && !meetup.past
      && Number.isFinite(time)
      && time >= now.getTime()
      && time >= window.start.getTime()
      && time < window.end.getTime();
  });

  const picks: WeekendPick[] = real.map((meetup) => {
    const start = new Date(meetup.startsAt);
    const full = meetup.capacity !== null && meetup.capacity > 0
      && meetup.goingCount >= meetup.capacity;
    const seatsLeft = meetup.capacity !== null && meetup.capacity > 0
      ? Math.max(0, meetup.capacity - meetup.goingCount)
      : null;
    const reasons: WeekendReason[] = [];
    let score = 0;
    if (meetup.rsvpedByMe || meetup.mine) {
      reasons.push('going');
      score += 5;
    }
    if (interests.has(meetup.topic)) {
      reasons.push('interest');
      score += 4;
    }
    if (city && meetup.location
      && meetup.location.toLowerCase().includes(city)) {
      reasons.push('nearby');
      score += 3;
    }
    if (meetup.priceKrw <= 0) {
      reasons.push('free');
      score += 1;
    }
    if (!full && seatsLeft !== null && seatsLeft <= 3) {
      reasons.push('seats');
      score += 2;
    }
    if (meetup.goingCount >= 5) {
      reasons.push('popular');
      score += 2;
    }
    if (full) score -= 10;
    return {
      meetup,
      day: start.getDay() === 0 ? 'sunday' as const : 'saturday' as const,
      full,
      seatsLeft,
      reasons,
      score,
    };
  }).sort((a, b) => b.score - a.score
    || a.meetup.startsAt.localeCompare(b.meetup.startsAt)
    || a.meetup.id.localeCompare(b.meetup.id));

  return {
    window,
    total: real.length,
    saturdayCount: picks.filter((pick) => pick.day === 'saturday').length,
    sundayCount: picks.filter((pick) => pick.day === 'sunday').length,
    freeCount: real.filter((meetup) => meetup.priceKrw <= 0).length,
    fullCount: picks.filter((pick) => pick.full).length,
    goingTotal: real.reduce(
      (sum, meetup) => sum + Math.max(0, meetup.goingCount), 0),
    picks: picks.slice(0, input.limit ?? 4),
  };
}

// --- 2. Host trust card ----------------------------------------------

export type HostTrustLevel = 'new' | 'first' | 'steady' | 'proven';

export type HostTrustCard = {
  level: HostTrustLevel;
  hostedCount: number;
  attendedCount: number;
  reviewCount: number;
  reviewAverage: number | null;
  completedChallenges: number;
  /** Real community activity beyond hosting (attended/challenges). */
  activeMember: boolean;
  /** Guidance key the panel localizes. */
  guidance: 'checkDetails' | 'growing' | 'steady' | 'proven';
};

/**
 * Level from the same counts the trust panel shows. Proven
 * needs both volume and reviews, so one lucky 5-star review
 * never reads as proven; a host with reviews but a low
 * average stays steady, and the average itself is shown by
 * the trust panel rather than hidden behind the level.
 */
export function summarizeHostTrust(stats: TrustStats): HostTrustCard {
  const activeMember = stats.attendedCount > 0
    || stats.completedChallenges > 0;
  let level: HostTrustLevel;
  if (stats.hostedCount >= 5 && stats.reviewCount >= 3
    && stats.reviewAverage !== null && stats.reviewAverage >= 4.5) {
    level = 'proven';
  } else if (stats.hostedCount >= 2 || stats.reviewCount >= 2) {
    level = 'steady';
  } else if (stats.hostedCount >= 1 || stats.reviewCount >= 1) {
    level = 'first';
  } else {
    level = 'new';
  }
  return {
    level,
    hostedCount: stats.hostedCount,
    attendedCount: stats.attendedCount,
    reviewCount: stats.reviewCount,
    reviewAverage: stats.reviewAverage,
    completedChallenges: stats.completedChallenges,
    activeMember,
    guidance: level === 'new'
      ? 'checkDetails'
      : level === 'first'
        ? 'growing'
        : level,
  };
}

// --- 3. Group category activity --------------------------------------

export type CategoryActivityPost = {
  id: string;
  userId: string;
  kind: 'post' | 'announcement';
  category: BoardCategory;
  photoUrl: string | null;
  createdAt: string;
};

export type CategoryActivityRow = {
  category: BoardCategory;
  posts30d: number;
  previous30d: number;
  trend: number;
  authors30d: number;
  photoPosts30d: number;
  latestAt: string | null;
  /** Share of the last 30 days of board posts, 0-100. */
  sharePercent: number;
};

export type GroupCategoryActivity = {
  rows: CategoryActivityRow[];
  total30d: number;
  previousTotal30d: number;
  announcements30d: number;
  authors30d: number;
  busiest: BoardCategory | null;
  quiet: boolean;
};

export function summarizeGroupCategoryActivity(input: {
  posts: CategoryActivityPost[];
  now?: Date;
}): GroupCategoryActivity {
  const now = input.now ?? new Date();
  const since30d = now.getTime() - 30 * 86_400_000;
  const since60d = now.getTime() - 60 * 86_400_000;
  const timeOf = (value: string) => new Date(value).getTime();
  const board = input.posts.filter((post) => post.kind === 'post'
    && Number.isFinite(timeOf(post.createdAt))
    && timeOf(post.createdAt) <= now.getTime());
  const recent = board.filter(
    (post) => timeOf(post.createdAt) >= since30d);
  const previous = board.filter((post) => {
    const time = timeOf(post.createdAt);
    return time >= since60d && time < since30d;
  });

  const rows: CategoryActivityRow[] = BOARD_CATEGORIES.map((category) => {
    const mine = recent.filter((post) => post.category === category);
    const before = previous.filter(
      (post) => post.category === category).length;
    const latest = mine
      .map((post) => post.createdAt)
      .sort((a, b) => b.localeCompare(a))[0] ?? null;
    return {
      category,
      posts30d: mine.length,
      previous30d: before,
      trend: mine.length - before,
      authors30d: new Set(mine.map((post) => post.userId).filter(Boolean))
        .size,
      photoPosts30d: mine.filter((post) => post.photoUrl).length,
      latestAt: latest,
      sharePercent: recent.length === 0
        ? 0
        : Math.round((mine.length / recent.length) * 100),
    };
  }).sort((a, b) => b.posts30d - a.posts30d
    || BOARD_CATEGORIES.indexOf(a.category)
      - BOARD_CATEGORIES.indexOf(b.category));

  return {
    rows,
    total30d: recent.length,
    previousTotal30d: previous.length,
    announcements30d: input.posts.filter((post) => {
      const time = timeOf(post.createdAt);
      return post.kind === 'announcement' && Number.isFinite(time)
        && time >= since30d && time <= now.getTime();
    }).length,
    authors30d: new Set(recent.map((post) => post.userId).filter(Boolean))
      .size,
    busiest: recent.length === 0 ? null : rows[0].category,
    quiet: recent.length === 0,
  };
}

// --- Admin aggregates ------------------------------------------------

export type Batch51AdminMetrics = {
  weekendMeetups: number | null;
  weekendFreeMeetups: number | null;
  weekendHosts: number | null;
  hostTrustReviewedHosts: number | null;
  hostTrustProvenHosts: number | null;
  hostTrustReviews90d: number | null;
  categoryBoardPosts30d: number | null;
  categoryActiveGroups30d: number | null;
  categoryDistinct30d: number | null;
};

export const BATCH51_ADMIN_UNAVAILABLE: Batch51AdminMetrics = {
  weekendMeetups: null,
  weekendFreeMeetups: null,
  weekendHosts: null,
  hostTrustReviewedHosts: null,
  hostTrustProvenHosts: null,
  hostTrustReviews90d: null,
  categoryBoardPosts30d: null,
  categoryActiveGroups30d: null,
  categoryDistinct30d: null,
};

export function summarizeBatch51AdminMetrics(input: {
  events: {
    id: string;
    startsAt: string;
    hostId: string | null;
    priceKrw: number | null;
    seed?: boolean;
  }[] | null;
  reviews: {
    eventId: string;
    rating: number;
    createdAt: string;
  }[] | null;
  boardPosts: {
    communityId: string;
    category: string | null;
    kind: string | null;
    createdAt: string;
  }[] | null;
  now?: Date;
}): Batch51AdminMetrics {
  const now = input.now ?? new Date();
  const timeOf = (value: string) => new Date(value).getTime();
  const window = weekendWindow(now);

  let weekendMeetups: number | null = null;
  let weekendFreeMeetups: number | null = null;
  let weekendHosts: number | null = null;
  let hostTrustReviewedHosts: number | null = null;
  let hostTrustProvenHosts: number | null = null;
  if (input.events) {
    const weekend = input.events.filter((event) => {
      const time = timeOf(event.startsAt);
      return !event.seed && Number.isFinite(time)
        && time >= now.getTime()
        && time >= window.start.getTime()
        && time < window.end.getTime();
    });
    weekendMeetups = weekend.length;
    weekendFreeMeetups = weekend.some(
      (event) => event.priceKrw === null)
      ? null
      : weekend.filter((event) => (event.priceKrw ?? 0) <= 0).length;
    weekendHosts = new Set(
      weekend.map((event) => event.hostId).filter(Boolean)).size;

    if (input.reviews) {
      const hostOf = new Map(input.events
        .filter((event) => event.hostId)
        .map((event) => [event.id, event.hostId as string]));
      const byHost = new Map<string, number[]>();
      for (const review of input.reviews) {
        const host = hostOf.get(review.eventId);
        if (!host || !Number.isFinite(review.rating)) continue;
        byHost.set(host, [...(byHost.get(host) ?? []), review.rating]);
      }
      hostTrustReviewedHosts = byHost.size;
      hostTrustProvenHosts = [...byHost.values()].filter((ratings) => {
        const average = ratings.reduce((sum, r) => sum + r, 0)
          / ratings.length;
        return ratings.length >= 3 && average >= 4.5;
      }).length;
    }
  }

  let hostTrustReviews90d: number | null = null;
  if (input.reviews) {
    const since90d = now.getTime() - 90 * 86_400_000;
    hostTrustReviews90d = input.reviews.filter((review) => {
      const time = timeOf(review.createdAt);
      return Number.isFinite(time)
        && time >= since90d && time <= now.getTime();
    }).length;
  }

  let categoryBoardPosts30d: number | null = null;
  let categoryActiveGroups30d: number | null = null;
  let categoryDistinct30d: number | null = null;
  if (input.boardPosts) {
    const since30d = now.getTime() - 30 * 86_400_000;
    const recent = input.boardPosts.filter((post) => {
      const time = timeOf(post.createdAt);
      return post.kind !== 'announcement' && Number.isFinite(time)
        && time >= since30d && time <= now.getTime();
    });
    categoryBoardPosts30d = recent.length;
    categoryActiveGroups30d = new Set(
      recent.map((post) => post.communityId).filter(Boolean)).size;
    categoryDistinct30d = recent.some((post) => post.category === null)
      ? null
      : new Set(recent.map((post) => post.category).filter(Boolean)).size;
  }

  return {
    weekendMeetups,
    weekendFreeMeetups,
    weekendHosts,
    hostTrustReviewedHosts,
    hostTrustProvenHosts,
    hostTrustReviews90d,
    categoryBoardPosts30d,
    categoryActiveGroups30d,
    categoryDistinct30d,
  };
}
