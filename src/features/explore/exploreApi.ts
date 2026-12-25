import { getSupabaseClient } from '../../lib/supabase/client';
import {
  mapPostRow, POST_SELECT, POST_TOPICS, type FeedPost,
} from '../feed/feedApi';
import { getGroups, getMeetups, type Group, type Meetup } from '../meetups/meetupsApi';
import { listBlockedIds } from '../safety/safetyApi';
import { getChallenges, type Challenge } from '../challenges/challengesApi';
import { dedupeById, relevanceScore } from './searchQuality';

/**
 * Explore / search (Instagram Explore + Facebook search tabs pattern).
 *
 * Safety / admin link:
 * - Posts rely on the "posts visible" RLS policy, which already hides
 *   block relationships in both directions and followers/private posts.
 * - Members are additionally restricted client-side to visibility =
 *   'public' and blocked ids are removed, so private and followers-only
 *   profiles never appear in discovery even though "profiles read"
 *   would let a follower see them. Search is a discovery surface, not
 *   a profile lookup.
 * - Meetups reuse getMeetups(), whose RLS only exposes member meetups
 *   and public open communities (public-meetups migration), with block
 *   hiding inside those policies.
 * - No search log is written. If admin search analytics are wanted
 *   later (popular terms, zero-result rate), that needs its own table
 *   + retention/privacy decision; until then "popular" below is
 *   derived from real post_topics counts, never invented numbers.
 *
 * Challenges reuse getChallenges(), whose RLS hides blocked creators;
 * before the challenges migration is applied it returns an empty set.
 *
 * Out of scope: distance-based search (no coordinates in the schema)
 * and personalized recommendations (no signal model).
 */

export type ExploreSort = 'relevance' | 'latest' | 'popular';

export type ExploreMember = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  city: string;
  interests: string[];
  mine: boolean;
};

export type ExploreFilters = {
  query: string;
  /** Canonical POST_TOPICS value, or 'all'. */
  topic: string;
  /** Explore category id (see EXPLORE_CATEGORIES), or 'all'. */
  category?: string;
  /** Free-text region matched against profile city / meetup location. */
  region: string;
  sort: ExploreSort;
  /** Meetup-only filters. */
  when?: 'all' | 'today' | 'week';
  recruitingOnly?: boolean;
  price?: 'all' | 'free' | 'paid';
  joinPolicy?: 'all' | 'open' | 'approval';
};

/**
 * Category system from the community plan. Categories group the
 * canonical interest topics; a topic can sit in two categories
 * (Books is culture and self-development). Filtering by category
 * matches any of its topics, so no schema change is needed.
 */
export const EXPLORE_CATEGORIES = [
  { id: 'sports', topics: ['Running', 'Hiking', 'Fitness'] },
  { id: 'travel', topics: ['Travel', 'Photography', 'Hiking'] },
  { id: 'food', topics: ['Cafes', 'Cooking'] },
  { id: 'culture', topics: ['Books', 'Movies', 'Music', 'Art'] },
  { id: 'selfdev', topics: ['Language exchange', 'Books'] },
  { id: 'hobby', topics: ['Photography', 'Cooking', 'Art', 'Music'] },
  { id: 'pets', topics: ['Pets'] },
  { id: 'volunteer', topics: ['Volunteering'] },
] as const;

export type ExploreCategoryId = typeof EXPLORE_CATEGORIES[number]['id'];

/** Topics a filter selects: explicit topic wins, else the category. */
export function filterTopics(filters: ExploreFilters): string[] | null {
  if (filters.topic !== 'all') return [filters.topic];
  const category = EXPLORE_CATEGORIES.find((c) => c.id === filters.category);
  return category ? [...category.topics] : null;
}

/** Recent searches live only on this device; nothing is logged. */
export function addRecentSearch(list: string[], term: string, limit = 8): string[] {
  const clean = term.trim().slice(0, 80);
  if (!clean) return list;
  return [clean, ...list.filter((item) => item.toLowerCase() !== clean.toLowerCase())]
    .slice(0, limit);
}

export function parseRecentSearches(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string').slice(0, 8)
      : [];
  } catch {
    return [];
  }
}

/** Meetup date / recruiting / price / join-policy filters (pure). */
export function filterMeetups(meetups: Meetup[], filters: ExploreFilters, now = new Date()): Meetup[] {
  return meetups.filter((meetup) => {
    const starts = new Date(meetup.startsAt).getTime();
    if (filters.when === 'today') {
      const end = new Date(now); end.setHours(23, 59, 59, 999);
      if (starts < now.getTime() || starts > end.getTime()) return false;
    }
    if (filters.when === 'week' && (starts < now.getTime()
      || starts > now.getTime() + 7 * 24 * 3600_000)) return false;
    if (filters.recruitingOnly && (meetup.past
      || (meetup.capacity !== null && meetup.goingCount >= meetup.capacity))) return false;
    if (filters.price === 'free' && meetup.priceKrw > 0) return false;
    if (filters.price === 'paid' && meetup.priceKrw <= 0) return false;
    if (filters.joinPolicy === 'open' && meetup.joinPolicy !== 'open') return false;
    if (filters.joinPolicy === 'approval' && meetup.joinPolicy === 'open') return false;
    return true;
  });
}

/**
 * Make a user term safe for PostgREST `ilike` / `or(...)` filters:
 * strip the pattern wildcards and the or() delimiters so a search can
 * never widen itself into "match everything" or break the filter.
 */
export function sanitizeSearchTerm(raw: string): string {
  return raw.replace(/[%_\\,()*]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
}

export function sortPosts(posts: FeedPost[], sort: ExploreSort, query = ''): FeedPost[] {
  const copy = dedupeById(posts);
  if (sort === 'relevance' && query.trim()) {
    const score = (post: FeedPost) => relevanceScore(query, [
      { text: post.topics.join(' '), weight: 3 },
      { text: `${post.displayName} ${post.username}`, weight: 2 },
      { text: post.body, weight: 1 },
    ]) + Math.min(Math.log1p(post.likeCount + post.commentCount), 2);
    copy.sort((a, b) => score(b) - score(a)
      || b.createdAt.localeCompare(a.createdAt));
  } else if (sort === 'popular') {
    copy.sort((a, b) => (
      (b.likeCount + b.commentCount) - (a.likeCount + a.commentCount)
      || b.createdAt.localeCompare(a.createdAt)
    ));
  } else {
    copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  return copy;
}

export function sortMeetups(meetups: Meetup[], sort: ExploreSort, query = ''): Meetup[] {
  const copy = dedupeById(meetups);
  if (sort === 'relevance' && query.trim()) {
    const score = (meetup: Meetup) => relevanceScore(query, [
      { text: meetup.title, weight: 3 },
      { text: `${meetup.topic} ${meetup.communityName}`, weight: 2 },
      { text: `${meetup.description} ${meetup.location ?? ''}`, weight: 1 },
    ]) + Math.min(Math.log1p(meetup.goingCount), 2);
    copy.sort((a, b) => score(b) - score(a)
      || a.startsAt.localeCompare(b.startsAt));
  } else if (sort === 'popular') {
    copy.sort((a, b) => b.goingCount - a.goingCount
      || a.startsAt.localeCompare(b.startsAt));
  } else {
    // For upcoming meetups "latest" means soonest first, same as the
    // Meetups tab.
    copy.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }
  return copy;
}

/** Rank topics by real post_topics counts; ties keep POST_TOPICS order. */
export function rankTopics(counts: Map<string, number>, limit = 8): string[] {
  return [...POST_TOPICS]
    .filter((topic) => (counts.get(topic) ?? 0) > 0)
    .sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))
    .slice(0, limit);
}

export type PopularTopicsResult = { topics: string[]; fromData: boolean };

/**
 * Popular interests from actual post_topics rows (RLS: "post topics
 * visible" only counts topics of posts the viewer can see). When there
 * is no data yet, fall back to the canonical interest list and say so
 * via fromData=false so the UI labels it "suggested", not "popular".
 */
export async function getPopularTopics(): Promise<PopularTopicsResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { topics: [...POST_TOPICS], fromData: false };
  try {
    // Exact per-topic counts: post_topics has one row per post+topic,
    // so a head count is the real number of visible posts per topic.
    // (The old unordered limit(500) sample skewed the ranking once
    // the table grew past the cap.)
    const results = await Promise.all(POST_TOPICS.map(async (topic) => {
      const { count, error } = await supabase
        .from('post_topics')
        .select('*', { count: 'exact', head: true })
        .eq('topic', topic);
      if (error) throw error;
      return [topic, count ?? 0] as const;
    }));
    const counts = new Map<string, number>(results);
    const ranked = rankTopics(counts);
    if (ranked.length === 0) return { topics: [...POST_TOPICS], fromData: false };
    return { topics: ranked, fromData: true };
  } catch {
    return { topics: [...POST_TOPICS], fromData: false };
  }
}

async function postIdsForTopics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>, topics: string[],
): Promise<string[]> {
  const { data, error } = await supabase
    .from('post_topics')
    .select('post_id')
    .in('topic', topics)
    .limit(200);
  if (error) throw error;
  return (data ?? []).map((row: any) => row.post_id as string);
}

async function authorIdsForRegion(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>, region: string,
): Promise<string[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id')
    .eq('visibility', 'public')
    .ilike('city', `%${region}%`)
    .limit(200);
  if (error) throw error;
  return (data ?? []).map((row: any) => row.id as string);
}

/**
 * Post search. Empty query = explore browse (latest/popular public
 * posts). RLS ("posts visible") is the safety boundary; blocked and
 * non-visible posts never reach the client.
 */
export async function searchPosts(filters: ExploreFilters): Promise<FeedPost[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const query = sanitizeSearchTerm(filters.query);
  const region = sanitizeSearchTerm(filters.region);

  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;

  let restrictIds: string[] | null = null;
  const topics = filterTopics(filters);
  if (topics) {
    restrictIds = await postIdsForTopics(supabase, topics);
    if (restrictIds.length === 0) return [];
  }

  let authorIds: string[] | null = null;
  if (region) {
    authorIds = await authorIdsForRegion(supabase, region);
    if (authorIds.length === 0) return [];
  }

  let builder = supabase
    .from('posts')
    .select(POST_SELECT)
    .order('created_at', { ascending: false })
    .limit(50);
  if (query) builder = builder.ilike('body', `%${query}%`);
  if (restrictIds) builder = builder.in('id', restrictIds);
  if (authorIds) builder = builder.in('user_id', authorIds);

  const { data, error } = await builder;
  if (error) throw error;
  const posts = await Promise.all(
    (data ?? []).map((row: any) => mapPostRow(supabase, row, myId)),
  );
  // Belt and braces: RLS already hides blocks, but keep the client
  // rule explicit so a future policy change cannot leak them here.
  const blockedIds = await listBlockedIds();
  return sortPosts(posts.filter((post) => !blockedIds.has(post.authorId)), filters.sort, filters.query);
}

/**
 * Member search. Public profiles only: private and followers-only
 * members are excluded from discovery, and blocked members are removed
 * even if a policy change ever exposed them.
 */
export async function searchMembers(filters: ExploreFilters): Promise<ExploreMember[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const query = sanitizeSearchTerm(filters.query);
  const region = sanitizeSearchTerm(filters.region);

  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;

  let builder = supabase
    .from('profiles')
    .select('id,username,display_name,avatar_path,bio,city,interests,visibility')
    .eq('visibility', 'public')
    .order('created_at', { ascending: false })
    .limit(50);
  if (query) {
    builder = builder.or(
      `username.ilike.%${query}%,display_name.ilike.%${query}%,bio.ilike.%${query}%,city.ilike.%${query}%`,
    );
  }
  if (region) builder = builder.ilike('city', `%${region}%`);
  const topics = filterTopics(filters);
  if (topics) builder = builder.overlaps('interests', topics);

  const { data, error } = await builder;
  if (error) throw error;

  const blockedIds = await listBlockedIds();
  const rows = (data ?? []).filter((row: any) => !blockedIds.has(row.id));
  const members = await Promise.all(rows.map(async (row: any): Promise<ExploreMember> => {
    let avatarUrl: string | null = null;
    if (row.avatar_path) {
      if (/^https?:\/\//.test(row.avatar_path)) avatarUrl = row.avatar_path;
      else {
        const { data: signed } = await supabase.storage
          .from('moa-media').createSignedUrl(row.avatar_path, 3600);
        avatarUrl = signed?.signedUrl ?? null;
      }
    }
    return {
      id: row.id,
      username: row.username || 'member',
      displayName: row.display_name || row.username || 'MOAFANS member',
      avatarUrl,
      bio: row.bio ?? '',
      city: row.city ?? '',
      interests: Array.isArray(row.interests) ? row.interests : [],
      mine: !!myId && row.id === myId,
    };
  }));
  return sortMembers(members, filters.sort, filters.query);
}

export function sortMembers(
  members: ExploreMember[], sort: ExploreSort, query = '',
): ExploreMember[] {
  const copy = dedupeById(members);
  if (sort === 'relevance' && query.trim()) {
    const score = (member: ExploreMember) => relevanceScore(query, [
      { text: `${member.displayName} ${member.username}`, weight: 3 },
      { text: member.interests.join(' '), weight: 2 },
      { text: `${member.bio} ${member.city}`, weight: 1 },
    ]);
    copy.sort((a, b) => score(b) - score(a)
      || a.displayName.localeCompare(b.displayName));
  } else if (sort === 'popular') {
    // No follower counts on this surface; more declared interests
    // first is the honest, visible signal.
    copy.sort((a, b) => b.interests.length - a.interests.length
      || a.displayName.localeCompare(b.displayName));
  }
  return copy;
}

export type ExploreMeetupsResult = { meetups: Meetup[]; sample: boolean };

/**
 * Meetup search over the same RLS-scoped set as the Meetups tab
 * (member + public open meetups; sample fallback stays labeled).
 * Region matches the free-text location, since meetups have no
 * coordinates or city column.
 */
export async function searchMeetups(filters: ExploreFilters): Promise<ExploreMeetupsResult> {
  const query = sanitizeSearchTerm(filters.query).toLowerCase();
  const region = sanitizeSearchTerm(filters.region).toLowerCase();
  const { meetups, sample } = await getMeetups();
  const topics = filterTopics(filters);
  const visible = filterMeetups(meetups, filters).filter((meetup) => {
    if (topics && !topics.includes(meetup.topic)) return false;
    if (region && !(meetup.location ?? '').toLowerCase().includes(region)) return false;
    if (!query) return true;
    const haystack = [
      meetup.title, meetup.communityName, meetup.description, meetup.location ?? '',
    ].join(' ').toLowerCase();
    return haystack.includes(query);
  });
  // Block hiding for meetups is enforced by the public-meetups RLS
  // policies inside getMeetups(); rows carry no host id to filter on.
  return { meetups: sortMeetups(visible, filters.sort, filters.query), sample };
}

export function sortChallenges(
  challenges: Challenge[], sort: ExploreSort, query = '',
): Challenge[] {
  const copy = dedupeById(challenges);
  if (sort === 'relevance' && query.trim()) {
    const score = (challenge: Challenge) => relevanceScore(query, [
      { text: challenge.title, weight: 3 },
      { text: challenge.topic, weight: 2 },
      { text: `${challenge.description} ${challenge.dailyGoal}`, weight: 1 },
    ]) + Math.min(Math.log1p(challenge.participantCount), 2);
    copy.sort((a, b) => score(b) - score(a)
      || a.startsOn.localeCompare(b.startsOn));
  } else if (sort === 'popular') {
    copy.sort((a, b) => b.participantCount - a.participantCount
      || a.startsOn.localeCompare(b.startsOn));
  } else {
    copy.sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  }
  return copy;
}

/**
 * Challenge search over the same RLS-scoped set as the Challenges tab.
 * Region does not apply (challenges have no location), so it is ignored
 * rather than faked. Before the challenges migration this is empty.
 */
export async function searchChallenges(filters: ExploreFilters): Promise<Challenge[]> {
  const query = sanitizeSearchTerm(filters.query).toLowerCase();
  const { challenges } = await getChallenges();
  const topics = filterTopics(filters);
  const visible = challenges.filter((challenge) => {
    if (topics && !topics.includes(challenge.topic)) return false;
    if (!query) return true;
    const haystack = [
      challenge.title, challenge.description, challenge.dailyGoal, challenge.topic,
    ].join(' ').toLowerCase();
    return haystack.includes(query);
  });
  return sortChallenges(visible, filters.sort, filters.query);
}

export type ExploreHome = {
  meetups: Meetup[]; meetupsSample: boolean;
  challenges: Challenge[];
  groups: Group[]; groupsSample: boolean;
  /** Full upcoming sets behind the home slices, for the region /
   *  calendar / category browse views (explore unit 2). */
  allMeetups: Meetup[];
  allChallenges: Challenge[];
  allGroups: Group[];
};

/**
 * Explore home sections, all from the same RLS-scoped reads as the
 * tabs: upcoming meetups soonest first, popular challenges by
 * participants, newest groups by created_at. Sample fallbacks stay
 * labeled via the sample flags.
 */
export async function getExploreHome(): Promise<ExploreHome> {
  const [meetupResult, challengeResult, groupResult] = await Promise.all([
    getMeetups().catch(() => ({ meetups: [] as Meetup[], sample: false })),
    getChallenges().catch(() => ({ challenges: [] as Challenge[] })),
    getGroups().catch(() => ({ groups: [] as Group[], sample: false })),
  ]);
  const allMeetups = sortMeetups(
    meetupResult.meetups.filter((meetup) => !meetup.past), 'latest');
  const allChallenges = sortChallenges(challengeResult.challenges, 'popular');
  // Archived groups leave discovery (group tools unit), even for
  // their own members; they restore from the group detail.
  const allGroups = dedupeById(groupResult.groups.filter((g) => g.status !== 'archived'))
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
  return {
    meetups: allMeetups.slice(0, 3), meetupsSample: meetupResult.sample,
    challenges: allChallenges.slice(0, 3),
    groups: allGroups.slice(0, 3), groupsSample: groupResult.sample,
    allMeetups, allChallenges, allGroups,
  };
}

export type ExploreCategoryDetail = {
  meetups: Meetup[];
  groups: Group[];
  challenges: Challenge[];
  posts: FeedPost[];
};

/**
 * Category detail (explore unit 2): everything whose topic belongs to
 * the category, from the same RLS-scoped reads as the tabs. Posts use
 * the category filter in searchPosts; a failed post read degrades to
 * an empty section instead of breaking the whole detail.
 */
export async function getExploreCategory(
  categoryId: string, home: ExploreHome,
): Promise<ExploreCategoryDetail> {
  const category = EXPLORE_CATEGORIES.find((c) => c.id === categoryId);
  const topics: string[] = category ? [...category.topics] : [];
  const posts = await searchPosts({
    query: '', topic: 'all', category: categoryId, region: '', sort: 'latest',
  }).catch(() => [] as FeedPost[]);
  return {
    meetups: home.allMeetups.filter((m) => topics.includes(m.topic)).slice(0, 6),
    groups: home.allGroups.filter((g) => topics.includes(g.topic)).slice(0, 6),
    challenges: home.allChallenges.filter((c) => topics.includes(c.topic)).slice(0, 6),
    posts: posts.slice(0, 6),
  };
}
