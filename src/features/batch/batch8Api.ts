import { getSupabaseClient } from '../../lib/supabase/client';
import type { MyMediaPost } from './batch8Tools';

/**
 * Batch unit 8 data layer, no migration:
 * - My photo gallery and my Shorts list read my own posts that
 *   carry media (post_media is core schema). Signed URLs are the
 *   read path for the private moa-media bucket, same as the feed
 *   and Shorts screens. A row whose signing fails is skipped by
 *   the pure collectors instead of breaking the whole panel.
 * - Meetup review photos reuse the board rows the meetup detail
 *   already loaded, so there is no extra query here.
 */

type SupabaseLike = NonNullable<ReturnType<typeof getSupabaseClient>>;

async function signedUrl(
  supabase: SupabaseLike, path: string | null,
): Promise<string | null> {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  const { data } = await supabase.storage
    .from('moa-media').createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

/**
 * My newest posts that carry a photo or a video, with signed
 * media URLs. Null when signed out or the read fails, so the
 * panel can show an honest note instead of an empty gallery
 * that looks like I never posted media.
 */
export async function getMyMediaPosts(): Promise<MyMediaPost[] | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id;
  if (!myId) return null;
  const { data, error } = await supabase
    .from('posts')
    .select('id,body,created_at,likes(user_id),comments(id),post_media!inner(storage_path,media_type,position)')
    .eq('user_id', myId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error || !data) return null;
  return Promise.all((data as any[]).map(async (row): Promise<MyMediaPost> => {
    const mediaRows = (Array.isArray(row.post_media) ? row.post_media : [])
      .filter((item: any) => item.storage_path
        && (item.media_type === 'image' || item.media_type === 'video'));
    const media = await Promise.all(mediaRows.map(async (item: any) => ({
      mediaType: item.media_type as string,
      url: await signedUrl(supabase, item.storage_path),
      position: item.position ?? 0,
    })));
    return {
      id: row.id,
      body: row.body ?? '',
      createdAt: row.created_at,
      likeCount: Array.isArray(row.likes) ? row.likes.length : 0,
      commentCount: Array.isArray(row.comments) ? row.comments.length : 0,
      media,
    };
  }));
}
