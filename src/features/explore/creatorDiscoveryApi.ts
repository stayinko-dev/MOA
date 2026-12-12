import type { getSupabaseClient } from '../../lib/supabase/client';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
type CreatorPostRow = { user_id: string; created_at: string };
type CreatorProfileRow = { id: string; username: string; display_name: string; bio: string; avatar_path: string | null; interests: string[] };
type FollowRow = { followed_id: string; status: 'active' | 'pending' };

export type CreatorCard = {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  interests: string[];
  avatar_url: string;
  recent_post_count: number;
  follow_status: 'active' | 'pending' | null;
};

/** Returns public profiles that have authored the most posts in the recent public-post window. */
export async function loadCreatorDiscovery(client: Client, viewerId: string, limit = 12): Promise<CreatorCard[]> {
  const { data: postRows, error: postsError } = await client.from('posts')
    .select('user_id,created_at')
    .eq('visibility', 'public')
    .order('created_at', { ascending: false })
    .limit(100);
  if (postsError) throw postsError;

  const activityByCreator = new Map<string, { count: number; latestPostAt: string }>();
  for (const row of (postRows ?? []) as CreatorPostRow[]) {
    if (row.user_id === viewerId) continue;
    const activity = activityByCreator.get(row.user_id);
    if (activity) activity.count += 1;
    else activityByCreator.set(row.user_id, { count: 1, latestPostAt: row.created_at });
  }
  const candidateIds = [...activityByCreator.keys()];
  if (!candidateIds.length) return [];

  const [profileResult, followResult] = await Promise.all([
    client.from('profiles').select('id,username,display_name,bio,avatar_path,interests')
      .in('id', candidateIds).eq('visibility', 'public').limit(candidateIds.length),
    client.from('follows').select('followed_id,status')
      .eq('follower_id', viewerId).in('followed_id', candidateIds).limit(candidateIds.length),
  ]);
  if (profileResult.error || followResult.error) throw profileResult.error ?? followResult.error;

  const followById = new Map(((followResult.data ?? []) as FollowRow[]).map((row) => [row.followed_id, row.status]));
  const profiles = (profileResult.data ?? []) as CreatorProfileRow[];
  const creators = await Promise.all(profiles.map(async (profile): Promise<CreatorCard> => {
    const activity = activityByCreator.get(profile.id)!;
    const { data: signed } = profile.avatar_path
      ? await client.storage.from('moa-media').createSignedUrl(profile.avatar_path, 3600)
      : { data: null };
    return {
      id: profile.id,
      username: profile.username,
      display_name: profile.display_name || profile.username,
      bio: profile.bio,
      interests: profile.interests ?? [],
      avatar_url: signed?.signedUrl ?? '',
      recent_post_count: activity.count,
      follow_status: followById.get(profile.id) ?? null,
    };
  }));

  return creators
    .sort((left, right) => right.recent_post_count - left.recent_post_count ||
      (activityByCreator.get(right.id)?.latestPostAt ?? '').localeCompare(activityByCreator.get(left.id)?.latestPostAt ?? ''))
    .slice(0, Math.max(1, Math.min(limit, 24)));
}
