import { getSupabaseClient } from '../../lib/supabase/client';

export type FeedPost = {
  id: string;
  displayName: string;
  username: string;
  body: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  topics: string[];
  imageUrl: string | null;
  sample: boolean;
};

export type FeedResult = { posts: FeedPost[]; sample: boolean };

const SAMPLE_POSTS: FeedPost[] = [
  {
    id: 'sample-1', displayName: 'Doyun', username: 'doyoon_roast',
    body: 'Found a quiet cafe in Yeonnam where the owner lets our book club stay for two hours. Saturday reading session, anyone?',
    createdAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
    likeCount: 24, commentCount: 6, topics: ['Books', 'Cafes'],
    imageUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1000&q=80',
    sample: true,
  },
  {
    id: 'sample-2', displayName: 'Mina', username: 'mina_runs',
    body: 'Han River 5K at sunrise done. We meet every Saturday at 7, all paces welcome.',
    createdAt: new Date(Date.now() - 5 * 3600_000).toISOString(),
    likeCount: 41, commentCount: 12, topics: ['Running'],
    imageUrl: 'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=1000&q=80',
    sample: true,
  },
  {
    id: 'sample-3', displayName: 'Jae', username: 'jae_cooks',
    body: 'Home cooking exchange this month: bring one recipe from your hometown. Last time we had six dishes and zero leftovers.',
    createdAt: new Date(Date.now() - 26 * 3600_000).toISOString(),
    likeCount: 18, commentCount: 4, topics: ['Cooking'],
    imageUrl: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=1000&q=80',
    sample: true,
  },
  {
    id: 'sample-4', displayName: 'Sora', username: 'sora_shoots',
    body: 'Film photography walk through Bukchon this Sunday. Bring any camera, phones count too.',
    createdAt: new Date(Date.now() - 49 * 3600_000).toISOString(),
    likeCount: 33, commentCount: 9, topics: ['Photography'],
    imageUrl: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1000&q=80',
    sample: true,
  },
];

/**
 * Read-only home feed. Mirrors the native query in native/lib/feedApi.ts and
 * adds topics/media. The MOA schema may not be applied to the live Supabase
 * project yet, so any query failure or empty result falls back to clearly
 * labeled sample posts instead of an empty or broken screen.
 */
export async function getHomeFeed(): Promise<FeedResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { posts: SAMPLE_POSTS, sample: true };
  try {
    const { data, error } = await supabase
      .from('posts')
      .select('id,user_id,body,created_at,profiles(username,display_name),likes(user_id),comments(id),post_topics(topic),post_media(storage_path,media_type,position)')
      .order('created_at', { ascending: false })
      .limit(30);
    if (error) throw error;
    if (!data || data.length === 0) return { posts: SAMPLE_POSTS, sample: true };

    const posts = await Promise.all(data.map(async (row: any): Promise<FeedPost> => {
      const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      const media = (Array.isArray(row.post_media) ? row.post_media : [])
        .filter((m: any) => m.media_type === 'image')
        .sort((a: any, b: any) => (a.position ?? 0) - (b.position ?? 0))[0];
      let imageUrl: string | null = null;
      if (media?.storage_path) {
        if (/^https?:\/\//.test(media.storage_path)) imageUrl = media.storage_path;
        else {
          // moa-media is a private bucket; a signed URL is the read path.
          const { data: signed } = await supabase.storage
            .from('moa-media').createSignedUrl(media.storage_path, 3600);
          imageUrl = signed?.signedUrl ?? null;
        }
      }
      return {
        id: row.id,
        displayName: profile?.display_name || profile?.username || 'MOA member',
        username: profile?.username || 'member',
        body: row.body ?? '',
        createdAt: row.created_at,
        likeCount: Array.isArray(row.likes) ? row.likes.length : 0,
        commentCount: Array.isArray(row.comments) ? row.comments.length : 0,
        topics: (Array.isArray(row.post_topics) ? row.post_topics : []).map((t: any) => t.topic).filter(Boolean),
        imageUrl,
        sample: false,
      };
    }));
    return { posts, sample: false };
  } catch {
    return { posts: SAMPLE_POSTS, sample: true };
  }
}
