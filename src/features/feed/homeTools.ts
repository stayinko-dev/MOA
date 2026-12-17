import type { Meetup } from '../meetups/meetupsApi';
import type { Challenge } from '../challenges/challengesApi';
import {
  challengeRecommendationReasons, meetupRecommendationReasons,
  type RecommendationReason,
} from './homeDashboard';

/**
 * Home unit 2: section personalization (device-local), today's pick,
 * and my-schedule summary. Pure helpers; no schema, no tracking of
 * what a member hid or reordered.
 */

export type HomeSectionId =
  | 'today' | 'question' | 'weekly' | 'schedule' | 'interests' | 'meetups' | 'challenges' | 'news';

export const HOME_SECTIONS: HomeSectionId[] = [
  'today', 'question', 'weekly', 'schedule', 'interests', 'meetups', 'challenges', 'news',
];

// v2: home simplified to today/schedule/meetups by default; the
// other sections stay available through the customize sheet.
export const HOME_LAYOUT_KEY = 'moa-home-layout-v2';

export const DEFAULT_HIDDEN_HOME_SECTIONS: HomeSectionId[] = [
  'question', 'weekly', 'interests', 'challenges', 'news',
];

export type HomeLayout = {
  order: HomeSectionId[];
  hidden: HomeSectionId[];
};

export const DEFAULT_HOME_LAYOUT: HomeLayout = {
  order: [...HOME_SECTIONS],
  hidden: [...DEFAULT_HIDDEN_HOME_SECTIONS],
};

function sanitizeIds(value: unknown): HomeSectionId[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<HomeSectionId>();
  for (const item of value) {
    if (typeof item === 'string'
      && (HOME_SECTIONS as string[]).includes(item)
      && !seen.has(item as HomeSectionId)) {
      seen.add(item as HomeSectionId);
    }
  }
  return [...seen];
}

/** Parse a stored layout; unknown/duplicate ids drop, new sections append. */
export function parseHomeLayout(raw: string | null): HomeLayout {
  if (!raw) return { order: [...HOME_SECTIONS], hidden: [...DEFAULT_HIDDEN_HOME_SECTIONS] };
  try {
    const parsed = JSON.parse(raw) as { order?: unknown; hidden?: unknown };
    const order = sanitizeIds(parsed.order);
    for (const id of HOME_SECTIONS) {
      if (!order.includes(id)) order.push(id);
    }
    // Never hide everything: a fully hidden home reads as broken.
    const hidden = sanitizeIds(parsed.hidden);
    return {
      order,
      hidden: hidden.length >= HOME_SECTIONS.length ? [] : hidden,
    };
  } catch {
    return { order: [...HOME_SECTIONS], hidden: [...DEFAULT_HIDDEN_HOME_SECTIONS] };
  }
}

export function serializeHomeLayout(layout: HomeLayout): string {
  return JSON.stringify(layout);
}

export function visibleHomeSections(layout: HomeLayout): HomeSectionId[] {
  return layout.order.filter((id) => !layout.hidden.includes(id));
}

export function moveHomeSection(
  layout: HomeLayout, id: HomeSectionId, direction: -1 | 1,
): HomeLayout {
  const order = [...layout.order];
  const index = order.indexOf(id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= order.length) return layout;
  [order[index], order[target]] = [order[target], order[index]];
  return { ...layout, order };
}

export function toggleHomeSection(
  layout: HomeLayout, id: HomeSectionId,
): HomeLayout {
  if (layout.hidden.includes(id)) {
    return { ...layout, hidden: layout.hidden.filter((h) => h !== id) };
  }
  // Keep at least one section visible.
  if (layout.hidden.length >= HOME_SECTIONS.length - 1) return layout;
  return { ...layout, hidden: [...layout.hidden, id] };
}

export function isDefaultHomeLayout(layout: HomeLayout): boolean {
  return layout.hidden.length === DEFAULT_HIDDEN_HOME_SECTIONS.length
    && DEFAULT_HIDDEN_HOME_SECTIONS.every((id) => layout.hidden.includes(id))
    && layout.order.every((id, index) => id === HOME_SECTIONS[index]);
}

// ---------------------------------------------------------- today's pick

export type TodayPick = {
  meetup: { item: Meetup; reasons: RecommendationReason[] } | null;
  challenge: { item: Challenge; reasons: RecommendationReason[] } | null;
};

const DAY_MS = 24 * 3600_000;

/**
 * One meetup starting within 3 days and one active challenge, each
 * only when a real signal backs it (interest, activity, or same
 * area). Sample/seed rows never become "today's pick", and with no
 * signal the pick stays empty instead of inventing a recommendation.
 */
export function todayPick(
  meetups: Meetup[], challenges: Challenge[],
  interests: string[], city: string, now: Date,
  activityWeights?: Map<string, number>,
): TodayPick {
  const horizon = now.getTime() + 3 * DAY_MS;
  const meetupCandidates = meetups
    .filter((m) => !m.past && !m.sample && !m.seed
      && new Date(m.startsAt).getTime() <= horizon)
    .map((item) => ({
      item,
      reasons: meetupRecommendationReasons(item, interests, city, activityWeights),
    }))
    .filter((entry) => entry.reasons.length > 0)
    .sort((a, b) => b.reasons.length - a.reasons.length
      || a.item.startsAt.localeCompare(b.item.startsAt));

  const challengeCandidates = challenges
    .filter((c) => c.phase === 'active' && !c.seed && !c.joined)
    .map((item) => ({
      item,
      reasons: challengeRecommendationReasons(item, interests, activityWeights),
    }))
    .filter((entry) => entry.reasons.length > 0)
    .sort((a, b) => b.item.participantCount - a.item.participantCount
      || a.item.endsOn.localeCompare(b.item.endsOn));

  return {
    meetup: meetupCandidates[0] ?? null,
    challenge: challengeCandidates[0] ?? null,
  };
}

// -------------------------------------------------------- schedule summary

export type ScheduleSummary = {
  /** Soonest upcoming meetup I host or RSVP'd to (real rows only). */
  nextMeetup: Meetup | null;
  /** My meetups starting within 7 days. */
  meetupsThisWeek: number;
  /** Joined active challenges still unchecked today. */
  checkinsPending: number;
  unreadNotifications: number;
  unreadMessages: number;
  /** True when there is nothing to act on; UI shows a calm line. */
  quiet: boolean;
};

export function scheduleSummary(
  meetups: Meetup[], challenges: Challenge[],
  unreadNotifications: number, unreadMessages: number, now: Date,
): ScheduleSummary {
  const mine = meetups
    .filter((m) => !m.past && !m.sample && (m.rsvpedByMe || m.mine))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const weekHorizon = now.getTime() + 7 * DAY_MS;
  const meetupsThisWeek = mine
    .filter((m) => new Date(m.startsAt).getTime() <= weekHorizon).length;
  const checkinsPending = challenges
    .filter((c) => c.joined && c.phase === 'active' && !c.checkedInToday)
    .length;
  return {
    nextMeetup: mine[0] ?? null,
    meetupsThisWeek,
    checkinsPending,
    unreadNotifications,
    unreadMessages,
    quiet: mine.length === 0 && checkinsPending === 0
      && unreadNotifications === 0 && unreadMessages === 0,
  };
}
