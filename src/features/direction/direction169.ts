/**
 * Batch 169 direction: life-help meetups + know-how records.
 * One structure, more categories: help is a meetup topic, know-how
 * is a post topic. No new tables; topics ride post_topics /
 * communities.topic, "helped me" rides the existing like reaction,
 * spoken languages ride profile interests, event news rides the
 * existing notifications table type column.
 */
export const LIFE_HELP_TOPICS = [
  'Language help', 'Hospital help', 'Public office', 'Documents', 'Housing help',
] as const;
export const KNOWHOW_TOPIC = 'Know-how';
export const KNOWHOW_FIELDS = [
  'Ballet', 'Yoga', 'Cooking know-how', 'Language know-how', 'Life skills',
] as const;
export const SPOKEN_LANGUAGES = [
  'Speaks Korean', 'Speaks English', 'Speaks Chinese',
  'Speaks Japanese', 'Speaks Vietnamese',
] as const;

export const isLifeHelpTopic = (t: string) =>
  (LIFE_HELP_TOPICS as readonly string[]).includes(t);
export const isKnowhowTopic = (t: string) =>
  t === KNOWHOW_TOPIC || (KNOWHOW_FIELDS as readonly string[]).includes(t);
export const isSpokenLanguage = (t: string) =>
  (SPOKEN_LANGUAGES as readonly string[]).includes(t);

/** Free/paid is a display badge only; payment is not connected. */
export function priceBadge(priceKrw: number): 'free' | 'paid' {
  return priceKrw > 0 ? 'paid' : 'free';
}

/** Help request -> small meetup: needs a date and a place. */
export function helpMeetupReady(input: {
  title: string; when: string; place: string;
}): boolean {
  return input.title.trim().length >= 2
    && !!input.when && input.place.trim().length >= 2;
}

/** Neighborhood-first ordering: same city first, then soonest. */
export function sortByNeighborhood<T extends {
  location?: string | null; city?: string | null; startsAt?: string;
}>(items: T[], myCity: string): T[] {
  const city = myCity.trim().toLowerCase();
  const rank = (item: T) => {
    if (!city) return 1;
    const hay = `${item.city ?? ''} ${item.location ?? ''}`.toLowerCase();
    return hay.includes(city) ? 0 : 1;
  };
  return [...items].sort((a, b) =>
    rank(a) - rank(b)
    || String(a.startsAt ?? '').localeCompare(String(b.startsAt ?? '')));
}

export type DirectionCounts = {
  lifeHelp: number; knowhow: number; helped: number;
  free: number; paid: number; eventNews: number;
};

/** Admin counts from rows the admin already reads; null stays null. */
export function directionCounts(input: {
  topics: (string[] | null)[] | null;
  prices: number[] | null;
  notificationTypes: string[] | null;
  helpedLikes: number | null;
}): Record<keyof DirectionCounts, number | null> {
  const topics = input.topics;
  return {
    lifeHelp: topics
      ? topics.filter((t) => t?.some(isLifeHelpTopic)).length : null,
    knowhow: topics
      ? topics.filter((t) => t?.some(isKnowhowTopic)).length : null,
    helped: input.helpedLikes,
    free: input.prices
      ? input.prices.filter((p) => priceBadge(p) === 'free').length : null,
    paid: input.prices
      ? input.prices.filter((p) => priceBadge(p) === 'paid').length : null,
    eventNews: input.notificationTypes
      ? input.notificationTypes.filter((t) => t === 'event_news').length
      : null,
  };
}
