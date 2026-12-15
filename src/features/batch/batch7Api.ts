import { getSupabaseClient } from '../../lib/supabase/client';
import { listBlockedIds } from '../safety/safetyApi';
import {
  HASHTAG_WINDOW_DAYS, rankPopularHashtags,
  type DiscoveryProfile, type PopularHashtag,
} from './batch7Tools';

/**
 * Batch unit 7 data layer, no migration:
 * - Popular hashtags derive from bodies of recent posts RLS
 *   already lets me read; blocked authors are removed and any
 *   failure returns an empty ranking instead of invented tags.
 * - My discovery signals come from my own profile row only.
 */

export async function getPopularHashtags(): Promise<PopularHashtag[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const since = new Date(
    Date.now() - HASHTAG_WINDOW_DAYS * 24 * 3600_000,
  ).toISOString();
  const { data, error } = await supabase
    .from('posts')
    .select('body,created_at,user_id')
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(500);
  if (error || !data) return [];
  const blockedIds = await listBlockedIds().catch(() => new Set<string>());
  return rankPopularHashtags(
    (data as any[])
      .filter((row) => !blockedIds.has(row.user_id))
      .map((row) => ({
        body: row.body ?? '',
        createdAt: row.created_at,
        authorId: row.user_id ?? null,
      })),
  );
}

/** My interests/city for member discovery; null when signed out. */
export async function getMyDiscoveryProfile(): Promise<DiscoveryProfile | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id;
  if (!myId) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('interests,city')
    .eq('id', myId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    interests: Array.isArray((data as any).interests)
      ? (data as any).interests : [],
    city: (data as any).city ?? '',
  };
}
