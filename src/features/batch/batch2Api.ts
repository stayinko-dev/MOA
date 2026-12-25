import { getSupabaseClient } from '../../lib/supabase/client';
import { POST_SELECT, mapPostRow, type FeedPost } from '../feed/feedApi';
import { getMyFollowingIds } from '../follow/followApi';
import { listBlockedIds } from '../safety/safetyApi';
import {
  mergeActivity, parseRecent, parseSavedCollections, recordRecent,
  removeRecent,
  type ActivityItem, type CollectionAssignments, type CustomCollection,
  type RecentItem, type RecentKind,
} from './batch2Tools';

/**
 * Batch unit 2 data layer. Recently viewed and custom saved
 * collections are device copies keyed by member id (a shared device
 * never shows another member's list) and are never sent to the
 * server. Following activity reads existing rows about followed
 * members only. No migration.
 */

type SupabaseLike = NonNullable<ReturnType<typeof getSupabaseClient>>;

async function myIdOrNull(supabase: SupabaseLike): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

function recentKey(userId: string): string {
  return `moa-recently-viewed-${userId}`;
}

function collectionsKey(userId: string): string {
  return `moa-saved-collections-${userId}`;
}

function readLocal(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

function writeLocal(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* private mode */ }
}

/** Record a detail view on this device. Fire-and-forget. */
export async function recordRecentView(
  item: Omit<RecentItem, 'viewedAt'>,
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !item.id) return;
  const myId = await myIdOrNull(supabase);
  if (!myId) return;
  const key = recentKey(myId);
  const next = recordRecent(parseRecent(readLocal(key)), {
    ...item,
    viewedAt: new Date().toISOString(),
  });
  writeLocal(key, JSON.stringify(next));
}

export async function getRecentlyViewed(): Promise<RecentItem[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const myId = await myIdOrNull(supabase);
  if (!myId) return [];
  return parseRecent(readLocal(recentKey(myId)));
}

export async function removeRecentlyViewed(
  kind: RecentKind,
  id: string,
): Promise<RecentItem[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const myId = await myIdOrNull(supabase);
  if (!myId) return [];
  const key = recentKey(myId);
  const next = removeRecent(parseRecent(readLocal(key)), kind, id);
  writeLocal(key, JSON.stringify(next));
  return next;
}

export async function clearRecentlyViewed(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  const myId = await myIdOrNull(supabase);
  if (!myId) return;
  try { localStorage.removeItem(recentKey(myId)); } catch { /* ignore */ }
}

/** One readable post by id, for reopening from recent/saved/activity. */
export async function getPostById(postId: string): Promise<FeedPost | null> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await myIdOrNull(supabase);
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .eq('id', postId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return mapPostRow(supabase, data, myId);
}

// ----------------------------------------------------- saved collections

export async function getSavedCollectionsState(): Promise<{
  custom: CustomCollection[];
  assignments: CollectionAssignments;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) return { custom: [], assignments: {} };
  const myId = await myIdOrNull(supabase);
  if (!myId) return { custom: [], assignments: {} };
  return parseSavedCollections(readLocal(collectionsKey(myId)));
}

export async function saveSavedCollectionsState(state: {
  custom: CustomCollection[];
  assignments: CollectionAssignments;
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  const myId = await myIdOrNull(supabase);
  if (!myId) return;
  writeLocal(collectionsKey(myId), JSON.stringify(state));
}

// ---------------------------------------------------- following activity

export type FollowingActivityResult = {
  followingCount: number;
  items: ActivityItem[];
  /** Sources that failed to load; the rest still render. */
  failedSources: number;
};

/**
 * Recent activity by members I follow: their posts, meetups they
 * created, groups they joined, and challenges they joined. Each
 * source is an existing readable table; a failing source is
 * counted and skipped instead of blanking the whole feed.
 */
export async function getFollowingActivity(): Promise<FollowingActivityResult> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const [followingIds, blockedIds] = await Promise.all([
    getMyFollowingIds(),
    listBlockedIds().catch(() => [] as string[]),
  ]);
  const blocked = new Set(blockedIds);
  const ids = followingIds.filter((id) => !blocked.has(id));
  if (ids.length === 0) {
    return { followingCount: followingIds.length, items: [], failedSources: 0 };
  }

  const profilesQuery = supabase
    .from('profiles')
    .select('id,username,display_name')
    .in('id', ids)
    .limit(500);
  const postsQuery = supabase
    .from('posts')
    .select('id,body,created_at,user_id')
    .in('user_id', ids)
    .order('created_at', { ascending: false })
    .limit(30);
  const meetupsQuery = supabase
    .from('community_events')
    .select('id,title,created_at,created_by')
    .in('created_by', ids)
    .order('created_at', { ascending: false })
    .limit(20);
  const groupsQuery = supabase
    .from('community_members')
    .select('community_id,user_id,created_at,communities(name)')
    .in('user_id', ids)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(20);
  const challengesQuery = supabase
    .from('challenge_participants')
    .select('challenge_id,user_id,joined_at,challenges(title)')
    .in('user_id', ids)
    .order('joined_at', { ascending: false })
    .limit(20);

  const [profiles, posts, meetups, groups, challenges] = await Promise.all([
    profilesQuery, postsQuery, meetupsQuery, groupsQuery, challengesQuery,
  ]);

  const names = new Map<string, { name: string; username: string }>();
  for (const row of (profiles.data ?? []) as any[]) {
    names.set(row.id, {
      name: row.display_name || row.username || 'MOAFANS member',
      username: row.username ?? 'member',
    });
  }
  const actor = (userId: string) => ({
    actorId: userId,
    actorName: names.get(userId)?.name ?? 'MOAFANS member',
    actorUsername: names.get(userId)?.username ?? 'member',
  });
  const one = (value: any) => (Array.isArray(value) ? value[0] : value);

  const items: ActivityItem[] = [];
  let failedSources = 0;
  if (posts.error) failedSources += 1;
  else {
    for (const row of (posts.data ?? []) as any[]) {
      items.push({
        kind: 'post', id: row.id, ...actor(row.user_id),
        title: (row.body ?? '').slice(0, 120), at: row.created_at,
      });
    }
  }
  if (meetups.error) failedSources += 1;
  else {
    for (const row of (meetups.data ?? []) as any[]) {
      items.push({
        kind: 'meetup', id: row.id, ...actor(row.created_by),
        title: row.title ?? '', at: row.created_at,
      });
    }
  }
  if (groups.error) failedSources += 1;
  else {
    for (const row of (groups.data ?? []) as any[]) {
      items.push({
        kind: 'group', id: row.community_id, ...actor(row.user_id),
        title: one(row.communities)?.name ?? '', at: row.created_at,
      });
    }
  }
  if (challenges.error) failedSources += 1;
  else {
    for (const row of (challenges.data ?? []) as any[]) {
      items.push({
        kind: 'challenge', id: row.challenge_id, ...actor(row.user_id),
        title: one(row.challenges)?.title ?? '', at: row.joined_at,
      });
    }
  }
  return {
    followingCount: followingIds.length,
    items: mergeActivity(items),
    failedSources,
  };
}
