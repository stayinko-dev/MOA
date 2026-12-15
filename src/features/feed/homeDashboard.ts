import type { Meetup } from '../meetups/meetupsApi';
import type { Challenge } from '../challenges/challengesApi';
import {
  dedupeById, recommendationScore,
} from '../explore/searchQuality';

export type RecommendationReason =
  | { kind: 'interest'; topic: string }
  | { kind: 'same-area'; city: string }
  | { kind: 'activity'; topic: string };

/**
 * Reasons derived only from the member's declared interests, city,
 * and their own visible activity weights. A reason is shown only
 * when the signal behind it is real.
 */
export function meetupRecommendationReasons(
  meetup: Meetup, interests: string[], city: string,
  activityWeights?: Map<string, number>,
): RecommendationReason[] {
  const reasons: RecommendationReason[] = [];
  if (interests.includes(meetup.topic)) {
    reasons.push({ kind: 'interest', topic: meetup.topic });
  } else if ((activityWeights?.get(meetup.topic) ?? 0) > 0) {
    reasons.push({ kind: 'activity', topic: meetup.topic });
  }
  if (city && meetup.location?.includes(city)) reasons.push({ kind: 'same-area', city });
  return reasons;
}

export function challengeRecommendationReasons(
  challenge: Challenge, interests: string[],
  activityWeights?: Map<string, number>,
): RecommendationReason[] {
  if (interests.includes(challenge.topic)) {
    return [{ kind: 'interest', topic: challenge.topic }];
  }
  if ((activityWeights?.get(challenge.topic) ?? 0) > 0) {
    return [{ kind: 'activity', topic: challenge.topic }];
  }
  return [];
}

/**
 * Recommended meetups: declared interest, same area, own activity,
 * then capped popularity. Deduped so a meetup never repeats.
 */
export function recommendMeetups(
  meetups: Meetup[], interests: string[], city: string, limit = 3,
  activityWeights?: Map<string, number>,
): Meetup[] {
  const score = (m: Meetup) => recommendationScore({
    topic: m.topic, city: m.location, popularity: m.goingCount,
    interests, myCity: city, activityWeights,
  });
  return dedupeById(meetups.filter((m) => !m.past))
    .sort((a, b) => score(b) - score(a)
      || a.startsAt.localeCompare(b.startsAt))
    .slice(0, limit);
}

/** Recommended challenges: interest/activity first, then most joined. */
export function popularChallenges(
  challenges: Challenge[], interests: string[] = [], limit = 3,
  activityWeights?: Map<string, number>,
): Challenge[] {
  const score = (c: Challenge) => recommendationScore({
    topic: c.topic, popularity: c.participantCount,
    interests, activityWeights,
  });
  return dedupeById(challenges.filter((c) => c.phase !== 'ended'))
    .sort((a, b) => score(b) - score(a)
      || a.startsOn.localeCompare(b.startsOn))
    .slice(0, limit);
}
