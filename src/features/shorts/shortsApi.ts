import { getSupabaseClient } from '../../lib/supabase/client';

/**
 * Shorts: vertical video posts. A Short is an ordinary post whose
 * post_media row has media_type = 'video' (the core schema already allows
 * 'image' | 'video'), so likes/comments/visibility/blocking RLS all apply
 * unchanged. Videos live in the private moa-media bucket next to photos;
 * signed URLs are the read path.
 */

export type ShortPost = {
  id: string;
  authorId: string;
  displayName: string;
  username: string;
  body: string;
  createdAt: string;
  likeCount: number;
  likedByMe: boolean;
  commentCount: number;
  topics: string[];
  /** Signed video URL. Null for sample entries, which show a poster only. */
  videoUrl: string | null;
  /** Poster image for sample entries (never presented as a real video). */
  posterUrl: string | null;
  sample: boolean;
};

export type ShortsResult = { shorts: ShortPost[]; sample: boolean };

export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const MAX_VIDEO_SECONDS = 60;
export const VIDEO_TYPES: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

/** Returns an error code ('video-type' | 'video-too-large') or null. */
export function validateVideoFile(file: { type: string; size: number }): string | null {
  if (!(file.type in VIDEO_TYPES)) return 'video-type';
  if (file.size > MAX_VIDEO_BYTES) return 'video-too-large';
  return null;
}

/**
 * Sample entries have no video file on purpose: the poster image plus the
 * Sample badge make it clear these are placeholders until real Shorts exist.
 */
const SAMPLE_SHORTS: ShortPost[] = [
  {
    id: 'sample-short-1', authorId: '', displayName: 'Mina', username: 'mina_runs',
    body: 'Sunrise 5K along the Han River — Saturday crew, all paces welcome.',
    createdAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
    likeCount: 41, likedByMe: false, commentCount: 12, topics: ['Running'],
    videoUrl: null,
    posterUrl: 'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=900&q=80',
    sample: true,
  },
  {
    id: 'sample-short-2', authorId: '', displayName: 'Sora', username: 'sora_shoots',
    body: 'Film walk through Bukchon this Sunday. Phones count as cameras.',
    createdAt: new Date(Date.now() - 8 * 3600_000).toISOString(),
    likeCount: 33, likedByMe: false, commentCount: 9, topics: ['Photography'],
    videoUrl: null,
    posterUrl: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=900&q=80',
    sample: true,
  },
  {
    id: 'sample-short-3', authorId: '', displayName: 'Jae', username: 'jae_cooks',
    body: 'Sixty seconds of this month’s home cooking exchange.',
    createdAt: new Date(Date.now() - 30 * 3600_000).toISOString(),
    likeCount: 18, likedByMe: false, commentCount: 4, topics: ['Cooking'],
    videoUrl: null,
    posterUrl: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=900&q=80',
    sample: true,
  },
];

/**
 * Newest posts that carry a video. Throws on a real query failure so the
 * screen can show an error state; an empty result (or no Supabase config)
 * falls back to clearly labeled samples.
 */
export async function getShorts(): Promise<ShortsResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { shorts: SAMPLE_SHORTS, sample: true };

  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  const { data, error } = await supabase
    .from('posts')
    .select('id,user_id,body,created_at,profiles(username,display_name),likes(user_id),comments(id),post_topics(topic),post_media!inner(storage_path,media_type,position)')
    .eq('post_media.media_type', 'video')
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw error;
  if (!data || data.length === 0) return { shorts: SAMPLE_SHORTS, sample: true };

  const shorts = (await Promise.all(data.map(async (row: any): Promise<ShortPost | null> => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    const video = (Array.isArray(row.post_media) ? row.post_media : [])
      .filter((m: any) => m.media_type === 'video' && m.storage_path)
      .sort((a: any, b: any) => (a.position ?? 0) - (b.position ?? 0))[0];
    if (!video) return null;
    let videoUrl: string | null = null;
    if (/^https?:\/\//.test(video.storage_path)) {
      videoUrl = video.storage_path as string;
    } else {
      const { data: signed } = await supabase.storage
        .from('moa-media').createSignedUrl(video.storage_path, 3600);
      videoUrl = signed?.signedUrl ?? null;
    }
    if (!videoUrl) return null;
    return {
      id: row.id,
      authorId: row.user_id,
      displayName: profile?.display_name || profile?.username || 'MOA member',
      username: profile?.username || 'member',
      body: row.body ?? '',
      createdAt: row.created_at,
      likeCount: Array.isArray(row.likes) ? row.likes.length : 0,
      likedByMe: !!myId && Array.isArray(row.likes) && row.likes.some((l: any) => l.user_id === myId),
      commentCount: Array.isArray(row.comments) ? row.comments.length : 0,
      topics: (Array.isArray(row.post_topics) ? row.post_topics : []).map((t: any) => t.topic).filter(Boolean),
      videoUrl,
      posterUrl: null,
      sample: false,
    };
  }))).filter((s): s is ShortPost => s !== null);

  if (shorts.length === 0) return { shorts: SAMPLE_SHORTS, sample: true };
  return { shorts, sample: false };
}
