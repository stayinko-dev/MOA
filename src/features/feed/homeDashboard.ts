import type { Meetup } from '../meetups/meetupsApi';
import type { Challenge } from '../challenges/challengesApi';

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

/** Popular challenges: most joined first, ended ones excluded. */
export function popularChallenges(challenges: Challenge[], limit = 3): Challenge[] {
  return challenges.filter((c) => c.phase !== 'ended')
    .sort((a, b) => b.participantCount - a.participantCount
      || a.startsOn.localeCompare(b.startsOn))
    .slice(0, limit);
}
