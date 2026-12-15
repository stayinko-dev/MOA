import type { Challenge } from '../challenges/challengesApi';
import type { Group, Meetup } from '../meetups/meetupsApi';
import {
  challengeRecommendationReasons, meetupRecommendationReasons,
  type RecommendationReason,
} from '../feed/homeDashboard';

/**
 * Onboarding unit 2 (pure, unit-tested): first-connection picks,
 * interest-edit nudges, and admin onboarding aggregates. Everything
 * derives from rows the app already reads — no new schema. A pick or
 * a nudge is shown only when the signal behind it is real; sample and
 * seed rows never become a "first recommendation".
 */

export type FirstPick =
  | { kind: 'meetup'; item: Meetup; reasons: RecommendationReason[] }
  | { kind: 'group'; item: Group; reasons: RecommendationReason[] }
  | { kind: 'challenge'; item: Challenge; reasons: RecommendationReason[] };

function groupReasons(
  group: Group, interests: string[],
  activityWeights?: Map<string, number>,
): RecommendationReason[] {
  if (interests.includes(group.topic)) {
    return [{ kind: 'interest', topic: group.topic }];
  }
  if ((activityWeights?.get(group.topic) ?? 0) > 0) {
    return [{ kind: 'activity', topic: group.topic }];
  }
  return [];
}

/**
 * One first pick per kind (meetup / group / challenge) for a member
 * who has not connected yet. Only rows with a real reason — a declared
 * interest, own activity, or (meetups) the same area — qualify, and
 * anything already joined, past, ended, sample, or seed is excluded.
 * Soonest meetup, most upcoming group activity, and most-joined
 * challenge win inside each kind.
 */
export function firstPicks(input: {
  meetups: Meetup[];
  groups: Group[];
  challenges: Challenge[];
  interests: string[];
  city: string;
  activityWeights?: Map<string, number>;
}): FirstPick[] {
  const { interests, city, activityWeights } = input;
  const picks: FirstPick[] = [];

  const meetup = input.meetups
    .filter((m) => !m.sample && !m.seed && !m.past && !m.rsvpedByMe && !m.mine)
    .map((item) => ({
      item,
      reasons: meetupRecommendationReasons(item, interests, city, activityWeights),
    }))
    .filter((pick) => pick.reasons.length > 0)
    .sort((a, b) => b.reasons.length - a.reasons.length
      || a.item.startsAt.localeCompare(b.item.startsAt))[0];
  if (meetup) picks.push({ kind: 'meetup', ...meetup });

  const group = input.groups
    .filter((g) => !g.sample && !g.seed && g.status !== 'archived'
      && !g.member && !g.mine)
    .map((item) => ({ item, reasons: groupReasons(item, interests, activityWeights) }))
    .filter((pick) => pick.reasons.length > 0)
    .sort((a, b) => b.item.upcomingCount - a.item.upcomingCount
      || a.item.name.localeCompare(b.item.name))[0];
  if (group) picks.push({ kind: 'group', ...group });

  const challenge = input.challenges
    .filter((c) => !c.seed && c.phase !== 'ended' && !c.joined && !c.mine)
    .map((item) => ({
      item,
      reasons: challengeRecommendationReasons(item, interests, activityWeights),
    }))
    .filter((pick) => pick.reasons.length > 0)
    .sort((a, b) => b.item.participantCount - a.item.participantCount
      || a.item.startsOn.localeCompare(b.item.startsOn))[0];
  if (challenge) picks.push({ kind: 'challenge', ...challenge });

  return picks;
}

// ------------------------------------------------------- interest nudge

export type InterestNudge = 'pick' | 'add-more' | null;

export const NUDGE_SNOOZE_DAYS = 7;
const DAY_MS = 86_400_000;

export function interestNudgeKey(userId: string): string {
  return `moa-onboarding-nudge-${userId}`;
}

/**
 * Whether to invite the member back into interest setup. No interests
 * at all (skipped onboarding, or never picked) always nudges; a thin
 * set (< 3) nudges only until the first real connection, after which
 * recommendations have activity to learn from. A dismissal snoozes
 * the nudge on this device for a week; it is never reported.
 */
export function interestNudge(input: {
  interestCount: number;
  connected: boolean;
  dismissedAt: string | null;
  now: Date;
}): InterestNudge {
  if (input.dismissedAt) {
    const dismissed = new Date(input.dismissedAt).getTime();
    if (Number.isFinite(dismissed)
      && input.now.getTime() - dismissed < NUDGE_SNOOZE_DAYS * DAY_MS) {
      return null;
    }
  }
  if (input.interestCount === 0) return 'pick';
  if (input.interestCount < 3 && !input.connected) return 'add-more';
  return null;
}

// ------------------------------------------------------------ admin side

export type AdminOnboardingRow = {
  interestCount: number;
  hasCity: boolean;
  completedAt: string | null;
  skippedAt: string | null;
};

export type AdminOnboardingMetrics = {
  withInterests: number;
  withCity: number;
  completed7d: number;
  notStarted: number;
};

/**
 * Onboarding aggregates from readable profile rows. "Not started"
 * means no completion/skip stamp and no interests or city — the same
 * rule that gates the onboarding screen. Counts only; who is in which
 * bucket is never exposed.
 */
export function summarizeAdminOnboardingMetrics(
  rows: AdminOnboardingRow[], now: Date = new Date(),
): AdminOnboardingMetrics {
  const weekAgo = now.getTime() - 7 * DAY_MS;
  let withInterests = 0;
  let withCity = 0;
  let completed7d = 0;
  let notStarted = 0;
  for (const row of rows) {
    if (row.interestCount > 0) withInterests += 1;
    if (row.hasCity) withCity += 1;
    if (row.completedAt && new Date(row.completedAt).getTime() >= weekAgo) {
      completed7d += 1;
    }
    if (!row.completedAt && !row.skippedAt
      && row.interestCount === 0 && !row.hasCity) {
      notStarted += 1;
    }
  }
  return { withInterests, withCity, completed7d, notStarted };
}
