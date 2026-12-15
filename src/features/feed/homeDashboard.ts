import type { Meetup } from '../meetups/meetupsApi';
import type { Challenge } from '../challenges/challengesApi';

export type RecommendationReason =
  | { kind: 'interest'; topic: string }
  | { kind: 'same-area'; city: string };

/** Reasons derived only from the member's declared interests and city. */
export function meetupRecommendationReasons(
  meetup: Meetup, interests: string[], city: string,
): RecommendationReason[] {
  const reasons: RecommendationReason[] = [];
  if (interests.includes(meetup.topic)) reasons.push({ kind: 'interest', topic: meetup.topic });
  if (city && meetup.location?.includes(city)) reasons.push({ kind: 'same-area', city });
  return reasons;
}

export function challengeRecommendationReasons(
  challenge: Challenge, interests: string[],
): RecommendationReason[] {
  return interests.includes(challenge.topic)
    ? [{ kind: 'interest', topic: challenge.topic }] : [];
}

/** Recommended meetups: interest match first, then region, then popularity. */
export function recommendMeetups(
  meetups: Meetup[], interests: string[], city: string, limit = 3,
): Meetup[] {
  const interestSet = new Set(interests);
  const score = (m: Meetup) =>
    (interestSet.has(m.topic) ? 2 : 0)
    + (city && m.location?.includes(city) ? 1 : 0);
  return meetups.filter((m) => !m.past)
    .sort((a, b) => score(b) - score(a) || b.goingCount - a.goingCount
      || a.startsAt.localeCompare(b.startsAt))
    .slice(0, limit);
}

/** Recommended challenges: interest match first, then most joined. */
export function popularChallenges(
  challenges: Challenge[], interests: string[] = [], limit = 3,
): Challenge[] {
  const interestSet = new Set(interests);
  return challenges.filter((c) => c.phase !== 'ended')
    .sort((a, b) => Number(interestSet.has(b.topic)) - Number(interestSet.has(a.topic))
      || b.participantCount - a.participantCount
      || a.startsOn.localeCompare(b.startsOn))
    .slice(0, limit);
}
