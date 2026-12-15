/**
 * Batch unit 36 pure logic, no migration:
 * 1. Home today meetup picks, strengthened: up to three real
 *    meetups starting today (filled with tomorrow, labeled as
 *    such) ranked by declared interest, own activity, same
 *    area, start proximity, going count, price, and seats
 *    left. Every shown reason is a real signal; sample/seed
 *    rows and meetups I already host or joined never appear.
 * 2. Explore category populars: for each explore category,
 *    the most active real group and the most-joined upcoming
 *    real meetup, from the rows explore home already loads.
 *    Group member counts are only readable for my groups, so
 *    group rank uses upcoming/past meetup activity and says
 *    so instead of inventing a member number.
 * 3. Community weekly best: the last seven days' most
 *    reacted real posts, the most-joined meetup starting in
 *    the next seven days, and the most-joined active
 *    challenge. Sample/seed/scheduled rows never rank.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Recommendation inputs
 * (interests, city, activity) are never reported.
 */

import type { Challenge } from '../challenges/challengesApi';
import type { FeedPost } from '../feed/feedApi';
import type { Group, Meetup } from '../meetups/meetupsApi';

const DAY_MS = 86_400_000;

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
    .getTime();
}

// --- 1. Home today meetup picks -----------------------------------

export type TodayPickReason =
  | 'interest' | 'activity' | 'sameArea' | 'today' | 'tomorrow'
  | 'soon' | 'free' | 'popular' | 'seatsLeft' | 'almostFull' | 'full';

export type TodayMeetupPick = {
  meetup: Meetup;
  score: number;
  reasons: TodayPickReason[];
  when: 'today' | 'tomorrow';
  /** Null when capacity is unlimited or unknown. */
  seatsLeft: number | null;
};

export type TodayMeetupPicks = {
  picks: TodayMeetupPick[];
  todayCount: number;
  tomorrowCount: number;
  quiet: boolean;
};

/**
 * Ranked meetups I can still join today, then tomorrow.
 * A meetup that already started, is sample/seed, or is one I
 * host or already joined is not a recommendation. Full
 * meetups stay visible at the bottom (waitlist is real), but
 * never outrank one with seats on popularity alone.
 */
export function todayMeetupPicks(input: {
  meetups: Meetup[];
  interests: string[];
  city: string;
  activityWeights?: Map<string, number>;
  now?: Date;
  limit?: number;
}): TodayMeetupPicks {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const tomorrowStart = startOfDay(now) + DAY_MS;
  const dayAfterStart = tomorrowStart + DAY_MS;
  const limit = input.limit ?? 3;

  const scored: TodayMeetupPick[] = [];
  for (const meetup of input.meetups) {
    const starts = new Date(meetup.startsAt).getTime();
    if (Number.isNaN(starts) || meetup.past || meetup.sample
      || meetup.seed || meetup.mine || meetup.rsvpedByMe
      || starts < nowMs || starts >= dayAfterStart) {
      continue;
    }
    const when = starts < tomorrowStart ? 'today' : 'tomorrow';
    const seatsLeft = meetup.capacity === null
      ? null : Math.max(0, meetup.capacity - meetup.goingCount);
    const reasons: TodayPickReason[] = [];
    let score = when === 'today' ? 15 : 5;
    reasons.push(when);
    if (input.interests.includes(meetup.topic)) {
      score += 40;
      reasons.push('interest');
    } else if ((input.activityWeights?.get(meetup.topic) ?? 0) > 0) {
      score += 25;
      reasons.push('activity');
    }
    if (input.city && meetup.location?.includes(input.city)) {
      score += 20;
      reasons.push('sameArea');
    }
    if (starts - nowMs <= 3 * 3600_000) {
      score += 10;
      reasons.push('soon');
    }
    if (meetup.goingCount >= 3) {
      score += Math.min(meetup.goingCount, 10);
      reasons.push('popular');
    }
    if (meetup.priceKrw <= 0) {
      score += 5;
      reasons.push('free');
    }
    if (seatsLeft === null) {
      score += 3;
    } else if (seatsLeft === 0) {
      score -= 30;
      reasons.push('full');
    } else if (seatsLeft <= 2) {
      score += 8;
      reasons.push('almostFull');
    } else {
      score += 5;
      reasons.push('seatsLeft');
    }
    scored.push({ meetup, score, reasons, when, seatsLeft });
  }

  scored.sort((a, b) =>
    Number(a.seatsLeft === 0) - Number(b.seatsLeft === 0)
    || b.score - a.score
    || a.meetup.startsAt.localeCompare(b.meetup.startsAt)
    || a.meetup.id.localeCompare(b.meetup.id));
  return {
    picks: scored.slice(0, limit),
    todayCount: scored.filter((pick) => pick.when === 'today').length,
    tomorrowCount: scored.filter((pick) => pick.when === 'tomorrow').length,
    quiet: scored.length === 0,
  };
}

// --- 2. Explore category populars ---------------------------------

export type CategoryPopular = {
  categoryId: string;
  group: Group | null;
  meetup: Meetup | null;
  groupCount: number;
  meetupCount: number;
  goingTotal: number;
};

/** Group activity rank: upcoming meetups weigh most. */
export function groupActivityScore(group: Group): number {
  return group.upcomingCount * 3 + group.pastCount
    + Math.min(group.memberCount ?? 0, 20);
}

/**
 * One popular group and one popular upcoming meetup per
 * category that has either. Categories are ordered by real
 * activity (meetups + going + groups), never by a fixed
 * editorial order pretending to be popularity.
 */
export function categoryPopulars(input: {
  categories: readonly { id: string; topics: readonly string[] }[];
  groups: Group[];
  meetups: Meetup[];
  now?: Date;
  limit?: number;
}): CategoryPopular[] {
  const nowMs = (input.now ?? new Date()).getTime();
  const realGroups = input.groups.filter((group) => !group.sample
    && !group.seed && group.status !== 'archived');
  const realMeetups = input.meetups.filter((meetup) => !meetup.sample
    && !meetup.seed && !meetup.past
    && new Date(meetup.startsAt).getTime() >= nowMs);

  const rows: CategoryPopular[] = [];
  for (const category of input.categories) {
    const topics = new Set(category.topics);
    const groups = realGroups
      .filter((group) => topics.has(group.topic))
      .sort((a, b) => groupActivityScore(b) - groupActivityScore(a)
        || (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
        || a.id.localeCompare(b.id));
    const meetups = realMeetups
      .filter((meetup) => topics.has(meetup.topic))
      .sort((a, b) => b.goingCount - a.goingCount
        || a.startsAt.localeCompare(b.startsAt)
        || a.id.localeCompare(b.id));
    if (groups.length === 0 && meetups.length === 0) continue;
    rows.push({
      categoryId: category.id,
      group: groups[0] ?? null,
      meetup: meetups[0] ?? null,
      groupCount: groups.length,
      meetupCount: meetups.length,
      goingTotal: meetups.reduce(
        (sum, meetup) => sum + Math.max(0, meetup.goingCount), 0),
    });
  }
  rows.sort((a, b) =>
    (b.meetupCount * 2 + b.goingTotal + b.groupCount)
    - (a.meetupCount * 2 + a.goingTotal + a.groupCount)
    || a.categoryId.localeCompare(b.categoryId));
  return rows.slice(0, input.limit ?? 4);
}

// --- 3. Community weekly best -------------------------------------

export type WeeklyBestPost = {
  post: FeedPost;
  score: number;
  rank: number;
};

export type WeeklyBest = {
  posts: WeeklyBestPost[];
  meetup: Meetup | null;
  challenge: Challenge | null;
  totalReactions: number;
  quiet: boolean;
};

/**
 * This week's best from loaded rows: posts written in the
 * last seven days ranked by reactions (comments weigh
 * double), the most-joined real meetup starting in the next
 * seven days, and the most-joined active real challenge.
 */
export function weeklyBest(input: {
  posts: FeedPost[];
  meetups: Meetup[];
  challenges: Challenge[];
  now?: Date;
  limit?: number;
}): WeeklyBest {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const weekAgo = nowMs - 7 * DAY_MS;
  const weekAhead = nowMs + 7 * DAY_MS;

  const rankedPosts = input.posts
    .filter((post) => {
      const created = new Date(post.createdAt).getTime();
      return !post.sample && !Number.isNaN(created)
        && created >= weekAgo && created <= nowMs
        && (!post.scheduledAt
          || new Date(post.scheduledAt).getTime() <= nowMs)
        && post.likeCount + post.commentCount > 0;
    })
    .map((post) => ({
      post,
      score: post.likeCount + 2 * post.commentCount,
    }))
    .sort((a, b) => b.score - a.score
      || b.post.createdAt.localeCompare(a.post.createdAt)
      || a.post.id.localeCompare(b.post.id));
  const posts = rankedPosts
    .slice(0, input.limit ?? 3)
    .map((entry, index) => ({ ...entry, rank: index + 1 }));

  const meetup = input.meetups
    .filter((item) => {
      const starts = new Date(item.startsAt).getTime();
      return !item.sample && !item.seed && !item.past
        && starts >= nowMs && starts <= weekAhead
        && item.goingCount > 0;
    })
    .sort((a, b) => b.goingCount - a.goingCount
      || a.startsAt.localeCompare(b.startsAt)
      || a.id.localeCompare(b.id))[0] ?? null;

  const challenge = input.challenges
    .filter((item) => !item.seed && item.phase === 'active'
      && item.participantCount > 0)
    .sort((a, b) => b.participantCount - a.participantCount
      || a.endsOn.localeCompare(b.endsOn)
      || a.id.localeCompare(b.id))[0] ?? null;

  return {
    posts,
    meetup,
    challenge,
    totalReactions: rankedPosts.reduce(
      (sum, entry) => sum + entry.post.likeCount
        + entry.post.commentCount, 0),
    quiet: posts.length === 0 && !meetup && !challenge,
  };
}

// --- Admin aggregates ---------------------------------------------

export type Batch36AdminMetrics = {
  /** Real meetups still starting today. */
  todayPicksToday: number | null;
  /** Going RSVPs for those meetups. */
  todayPicksGoing: number | null;
  /** Real meetups starting tomorrow. */
  todayPicksTomorrow: number | null;
  /** Categories with an active group or upcoming meetup. */
  categoryPopularCategories: number | null;
  /** Active groups whose topic sits in a category. */
  categoryPopularGroups: number | null;
  /** Upcoming meetups whose topic sits in a category. */
  categoryPopularMeetups: number | null;
  /** Posts written in the last seven days. */
  weeklyBestPosts7d: number | null;
  /** Likes + comments on those posts. */
  weeklyBestReactions7d: number | null;
  /** Real meetups starting in the next seven days. */
  weeklyBestMeetups7d: number | null;
};

export const BATCH36_ADMIN_UNAVAILABLE: Batch36AdminMetrics = {
  todayPicksToday: null,
  todayPicksGoing: null,
  todayPicksTomorrow: null,
  categoryPopularCategories: null,
  categoryPopularGroups: null,
  categoryPopularMeetups: null,
  weeklyBestPosts7d: null,
  weeklyBestReactions7d: null,
  weeklyBestMeetups7d: null,
};

export type Batch36AdminInput = {
  meetups: {
    startsAt: string; goingCount: number; topic: string;
  }[] | null;
  groups: { topic: string; active: boolean }[] | null;
  posts7d: { likeCount: number; commentCount: number }[] | null;
  categories: readonly { id: string; topics: readonly string[] }[];
  now?: Date;
};

export function summarizeBatch36AdminMetrics(
  input: Batch36AdminInput,
): Batch36AdminMetrics {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const tomorrowStart = startOfDay(now) + DAY_MS;
  const dayAfterStart = tomorrowStart + DAY_MS;
  const weekAhead = nowMs + 7 * DAY_MS;
  const categoryTopics = new Set(
    input.categories.flatMap((category) => [...category.topics]));

  let todayPicksToday: number | null = null;
  let todayPicksGoing: number | null = null;
  let todayPicksTomorrow: number | null = null;
  let categoryPopularMeetups: number | null = null;
  let weeklyBestMeetups7d: number | null = null;
  const meetupTopics = new Set<string>();
  if (input.meetups) {
    const rows = input.meetups
      .map((meetup) => ({
        at: new Date(meetup.startsAt).getTime(),
        going: Math.max(0, meetup.goingCount),
        topic: meetup.topic,
      }))
      .filter((meetup) => !Number.isNaN(meetup.at));
    const today = rows.filter(
      (meetup) => meetup.at >= nowMs && meetup.at < tomorrowStart);
    todayPicksToday = today.length;
    todayPicksGoing = today.reduce(
      (sum, meetup) => sum + meetup.going, 0);
    todayPicksTomorrow = rows.filter(
      (meetup) => meetup.at >= tomorrowStart
        && meetup.at < dayAfterStart).length;
    const upcoming = rows.filter((meetup) => meetup.at >= nowMs);
    categoryPopularMeetups = upcoming.filter(
      (meetup) => categoryTopics.has(meetup.topic)).length;
    for (const meetup of upcoming) meetupTopics.add(meetup.topic);
    weeklyBestMeetups7d = rows.filter(
      (meetup) => meetup.at >= nowMs && meetup.at <= weekAhead).length;
  }

  let categoryPopularGroups: number | null = null;
  const groupTopics = new Set<string>();
  if (input.groups) {
    const active = input.groups.filter((group) => group.active);
    categoryPopularGroups = active.filter(
      (group) => categoryTopics.has(group.topic)).length;
    for (const group of active) groupTopics.add(group.topic);
  }

  const categoryPopularCategories = input.meetups && input.groups
    ? input.categories.filter((category) => category.topics.some(
      (topic) => meetupTopics.has(topic) || groupTopics.has(topic),
    )).length
    : null;

  return {
    todayPicksToday,
    todayPicksGoing,
    todayPicksTomorrow,
    categoryPopularCategories,
    categoryPopularGroups,
    categoryPopularMeetups,
    weeklyBestPosts7d: input.posts7d ? input.posts7d.length : null,
    weeklyBestReactions7d: input.posts7d
      ? input.posts7d.reduce((sum, post) => sum
        + Math.max(0, post.likeCount)
        + Math.max(0, post.commentCount), 0)
      : null,
    weeklyBestMeetups7d,
  };
}
