/**
 * Batch unit 7 pure helpers, three units in one PR, no migration:
 * 1. Popular hashtags: ranked from hashtags in recent post bodies
 *    the viewer can already read (post_hashtags may not be applied
 *    yet, so bodies are the honest source; counts are per post).
 * 2. Member discovery: public members ranked/filtered by shared
 *    interests and same city against my own profile signals.
 * 3. Meetup attendee greeting: who may start a direct message
 *    from the attendee list (fellow participants only).
 * Admin aggregates derive from existing posts / profiles /
 * community_events / event_rsvps rows only; unreadable input
 * stays null (preparing), never a fake 0. No tag, city, or member
 * identity leaves the admin summarizer.
 */
import { extractHashtags } from '../feed/composeTools';
import type { ExploreMember } from '../explore/exploreApi';

// -------------------------------------------------- popular hashtags

export const HASHTAG_WINDOW_DAYS = 30;
export const MAX_POPULAR_HASHTAGS = 10;

export type HashtagPostRow = {
  body: string;
  createdAt: string;
  authorId: string | null;
};

export type PopularHashtag = {
  /** Display form, first-seen casing, without '#'. */
  tag: string;
  /** Posts in the window carrying the tag (once per post). */
  postCount: number;
  /** Distinct authors in the window. */
  authorCount: number;
  latestAt: string;
};

const DAY_MS = 24 * 3600_000;

/**
 * Rank hashtags by post count in the window; ties go to more
 * distinct authors, then the most recent post. Case variants of
 * one tag merge. Future-dated and stale posts never count. Pure.
 */
export function rankPopularHashtags(
  rows: HashtagPostRow[],
  now: Date = new Date(),
  limit: number = MAX_POPULAR_HASHTAGS,
): PopularHashtag[] {
  const since = now.getTime() - HASHTAG_WINDOW_DAYS * DAY_MS;
  const byKey = new Map<string, {
    tag: string; posts: number; authors: Set<string>; latestAt: string;
  }>();
  for (const row of rows) {
    const at = Date.parse(row.createdAt);
    if (Number.isNaN(at) || at < since || at > now.getTime()) continue;
    for (const tag of extractHashtags(row.body ?? '')) {
      const key = tag.toLowerCase();
      const entry = byKey.get(key) ?? {
        tag, posts: 0, authors: new Set<string>(), latestAt: row.createdAt,
      };
      entry.posts += 1;
      if (row.authorId) entry.authors.add(row.authorId);
      if (row.createdAt > entry.latestAt) entry.latestAt = row.createdAt;
      byKey.set(key, entry);
    }
  }
  return [...byKey.values()]
    .map((entry) => ({
      tag: entry.tag,
      postCount: entry.posts,
      authorCount: entry.authors.size,
      latestAt: entry.latestAt,
    }))
    .sort((a, b) => b.postCount - a.postCount
      || b.authorCount - a.authorCount
      || b.latestAt.localeCompare(a.latestAt)
      || a.tag.localeCompare(b.tag))
    .slice(0, Math.max(0, limit));
}

// -------------------------------------------------- member discovery

export type DiscoveryProfile = {
  interests: string[];
  city: string;
};

export type MemberDiscoveryOptions = {
  /** Keep only members sharing at least one interest with me. */
  sharedInterestsOnly: boolean;
  /** Keep only members whose city matches mine. */
  sameCityOnly: boolean;
};

export type DiscoveredMember = {
  member: ExploreMember;
  sharedInterests: string[];
  sameCity: boolean;
  /** Shared interests weigh 2, same city 3; ordering only. */
  score: number;
};

function normalizeCity(city: string): string {
  return city.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Annotate and rank members by real overlap with my profile.
 * Members with no overlap stay listed (score 0) unless a filter
 * asks to narrow; my own row never appears in discovery. When I
 * have no city, same-city is false for everyone rather than
 * matching other blank cities. Pure.
 */
export function discoverMembers(
  members: ExploreMember[],
  mine: DiscoveryProfile | null,
  options: MemberDiscoveryOptions,
): DiscoveredMember[] {
  const myInterests = new Set(mine?.interests ?? []);
  const myCity = normalizeCity(mine?.city ?? '');
  return members
    .filter((member) => !member.mine)
    .map((member) => {
      const sharedInterests = member.interests
        .filter((interest) => myInterests.has(interest));
      const sameCity = myCity !== ''
        && normalizeCity(member.city) === myCity;
      return {
        member,
        sharedInterests,
        sameCity,
        score: sharedInterests.length * 2 + (sameCity ? 3 : 0),
      };
    })
    .filter((entry) => (
      (!options.sharedInterestsOnly || entry.sharedInterests.length > 0)
      && (!options.sameCityOnly || entry.sameCity)
    ))
    .sort((a, b) => b.score - a.score
      || b.member.interests.length - a.member.interests.length
      || a.member.displayName.localeCompare(b.member.displayName));
}

/** Whether the discovery filters can do anything for me yet. */
export function discoveryReady(mine: DiscoveryProfile | null): {
  interests: boolean;
  city: boolean;
} {
  return {
    interests: (mine?.interests.length ?? 0) > 0,
    city: normalizeCity(mine?.city ?? '') !== '',
  };
}

// --------------------------------------------- attendee greeting

export type AttendeeGroupKey =
  | 'host' | 'moderator' | 'going' | 'waitlisted';

/**
 * A greeting (direct message) may start from the attendee list
 * only between fellow participants of a real meetup: I must be
 * going, hosting, or an active member, the other person must be
 * going/hosting/moderating (never waitlisted), and never myself.
 * Sample/seed meetups have no real people to greet. Pure.
 */
export function canGreetAttendee(input: {
  sample?: boolean;
  seed?: boolean;
  iAmParticipant: boolean;
  group: AttendeeGroupKey;
  personUserId: string;
  myUserId: string | null;
}): boolean {
  if (input.sample || input.seed) return false;
  if (!input.iAmParticipant) return false;
  if (input.group === 'waitlisted') return false;
  if (!input.personUserId) return false;
  if (input.myUserId && input.personUserId === input.myUserId) {
    return false;
  }
  return true;
}

// ------------------------------------------------------- admin metrics

export type Batch7ProfileRow = {
  visibility: string | null;
  interests: string[];
  city: string | null;
};
export type Batch7EventRow = {
  id: string;
  startsAt: string;
};
export type Batch7RsvpRow = {
  eventId: string;
  userId: string;
  status: string;
};

export type Batch7AdminMetrics = {
  /** Posts carrying a hashtag in the last 30 days. */
  hashtagPosts30d: number | null;
  /** Distinct hashtags in the last 30 days. */
  distinctHashtags30d: number | null;
  /** Posts behind the single most-used hashtag (30 days). */
  topHashtagPosts30d: number | null;
  /** Public profiles members can discover. */
  discoverableMembers: number | null;
  /** Public profiles declaring at least one interest. */
  discoverableWithInterests: number | null;
  /** Public profiles declaring a city. */
  discoverableWithCity: number | null;
  /** Distinct cities among public profiles. */
  discoverableCities: number | null;
  /** Upcoming meetups with 2+ going, where greetings can happen. */
  greetableMeetupsUpcoming: number | null;
  /** Distinct members going to an upcoming meetup. */
  goingMembersUpcoming: number | null;
};

export const BATCH7_ADMIN_UNAVAILABLE: Batch7AdminMetrics = {
  hashtagPosts30d: null,
  distinctHashtags30d: null,
  topHashtagPosts30d: null,
  discoverableMembers: null,
  discoverableWithInterests: null,
  discoverableWithCity: null,
  discoverableCities: null,
  greetableMeetupsUpcoming: null,
  goingMembersUpcoming: null,
};

/**
 * Admin aggregates for the three units. Counts only: no hashtag
 * text, city name, or member id leaves this function. A null
 * input (table unreadable) keeps its metrics null instead of a
 * fake 0; the top-hashtag count is null when no hashtag exists
 * yet. Pure.
 */
export function summarizeBatch7AdminMetrics(input: {
  posts: HashtagPostRow[] | null;
  profiles: Batch7ProfileRow[] | null;
  events: Batch7EventRow[] | null;
  rsvps: Batch7RsvpRow[] | null;
  now?: Date;
}): Batch7AdminMetrics {
  const now = input.now ?? new Date();

  let hashtagPosts: number | null = null;
  let distinctHashtags: number | null = null;
  let topHashtagPosts: number | null = null;
  if (input.posts) {
    const since = now.getTime() - HASHTAG_WINDOW_DAYS * DAY_MS;
    const recent = input.posts.filter((row) => {
      const at = Date.parse(row.createdAt);
      return !Number.isNaN(at) && at >= since && at <= now.getTime();
    });
    hashtagPosts = recent
      .filter((row) => extractHashtags(row.body ?? '').length > 0).length;
    const ranked = rankPopularHashtags(recent, now, Number.MAX_SAFE_INTEGER);
    distinctHashtags = ranked.length;
    topHashtagPosts = ranked.length > 0 ? ranked[0].postCount : null;
  }

  const publicProfiles = input.profiles
    ?.filter((row) => row.visibility === 'public');

  let greetable: number | null = null;
  let goingMembers: number | null = null;
  if (input.events && input.rsvps) {
    const upcomingIds = new Set(input.events
      .filter((row) => {
        const at = Date.parse(row.startsAt);
        return !Number.isNaN(at) && at >= now.getTime();
      })
      .map((row) => row.id));
    const goingByEvent = new Map<string, Set<string>>();
    for (const rsvp of input.rsvps) {
      if (rsvp.status !== 'going' || !upcomingIds.has(rsvp.eventId)) {
        continue;
      }
      const set = goingByEvent.get(rsvp.eventId) ?? new Set<string>();
      set.add(rsvp.userId);
      goingByEvent.set(rsvp.eventId, set);
    }
    greetable = [...goingByEvent.values()]
      .filter((set) => set.size >= 2).length;
    goingMembers = new Set(
      [...goingByEvent.values()].flatMap((set) => [...set]),
    ).size;
  }

  return {
    hashtagPosts30d: hashtagPosts,
    distinctHashtags30d: distinctHashtags,
    topHashtagPosts30d: topHashtagPosts,
    discoverableMembers: publicProfiles ? publicProfiles.length : null,
    discoverableWithInterests: publicProfiles
      ? publicProfiles.filter((row) => row.interests.length > 0).length
      : null,
    discoverableWithCity: publicProfiles
      ? publicProfiles
        .filter((row) => normalizeCity(row.city ?? '') !== '').length
      : null,
    discoverableCities: publicProfiles
      ? new Set(publicProfiles
        .map((row) => normalizeCity(row.city ?? ''))
        .filter(Boolean)).size
      : null,
    greetableMeetupsUpcoming: greetable,
    goingMembersUpcoming: goingMembers,
  };
}
