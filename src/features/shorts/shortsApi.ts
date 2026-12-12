import type { getSupabaseClient } from '../../lib/supabase/client';
import { loadFeedPosts, type FeedPost } from '../feed/feedApi';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
type VideoMediaRow = { post_id: string };
type PublicPostRow = { id: string; user_id: string };
type PublicProfileRow = { id: string };
type FollowRow = { followed_id: string; status: 'active' | 'pending' };
export type ShortVideo = FeedPost & { follow_status: 'active' | 'pending' | null };

/** Loads short videos from visible posts while excluding non-public profile authors. */
export async function loadShorts(client: Client, viewerId: string, limit = 40): Promise<ShortVideo[]> {
  const pageSize = Math.max(1, Math.min(limit, 60));
  const { data: mediaRows, error: mediaError } = await client.from('post_media')
    .select('post_id').eq('media_type', 'video').order('created_at', { ascending: false }).limit(120);
  if (mediaError) throw mediaError;
  const videoPostIds = [...new Set(((mediaRows ?? []) as VideoMediaRow[]).map((row) => row.post_id))];
  if (!videoPostIds.length) return [];

  const { data: postRows, error: postsError } = await client.from('posts')
    .select('id,user_id').in('id', videoPostIds).eq('visibility', 'public')
    .order('created_at', { ascending: false }).limit(pageSize);
  if (postsError) throw postsError;
  const publicRows = (postRows ?? []) as PublicPostRow[];
  if (!publicRows.length) return [];

  const authorIds = [...new Set(publicRows.map((post) => post.user_id).filter((id) => id !== viewerId))];
  const profileResult = authorIds.length
    ? await client.from('profiles').select('id').in('id', authorIds).eq('visibility', 'public').limit(authorIds.length)
    : { data: [], error: null };
  if (profileResult.error) throw profileResult.error;
  const publicAuthorIds = new Set(((profileResult.data ?? []) as PublicProfileRow[]).map((profile) => profile.id));
  const allowedPostIds = publicRows.filter((post) => post.user_id !== viewerId && publicAuthorIds.has(post.user_id)).map((post) => post.id);
  if (!allowedPostIds.length) return [];

  const [feedPosts, followResult] = await Promise.all([
    loadFeedPosts(client, viewerId, { postIds: allowedPostIds }),
    client.from('follows').select('followed_id,status').eq('follower_id', viewerId).in('followed_id', [...publicAuthorIds]).limit(publicAuthorIds.size),
  ]);
  if (followResult.error) throw followResult.error;
  const followById = new Map(((followResult.data ?? []) as FollowRow[]).map((row) => [row.followed_id, row.status]));
  return feedPosts.filter((post) => Boolean(post.videoUrl)).slice(0, pageSize).map((post) => ({
    ...post,
    follow_status: followById.get(post.author.id) ?? null,
  }));
}
