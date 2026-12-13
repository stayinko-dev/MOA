import { getSupabaseClient } from '../../lib/supabase/client';
import { listBlockedIds } from '../safety/safetyApi';

export type FeedPost = {
  id: string;
  authorId: string;
  mine: boolean;
  displayName: string;
  username: string;
  body: string;
  createdAt: string;
  likeCount: number;
  likedByMe: boolean;
  commentCount: number;
  topics: string[];
  imageUrl: string | null;
  sample: boolean;
};

export type FeedResult = { posts: FeedPost[]; sample: boolean };

const SAMPLE_POSTS: FeedPost[] = [
  {
    id: 'sample-1', authorId: '', mine: false, displayName: 'Doyun', username: 'doyoon_roast',
    body: 'Found a quiet cafe in Yeonnam where the owner lets our book club stay for two hours. Saturday reading session, anyone?',
    createdAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
    likeCount: 24, likedByMe: false, commentCount: 6, topics: ['Books', 'Cafes'],
    imageUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1000&q=80',
    sample: true,
  },
  {
    id: 'sample-2', authorId: '', mine: false, displayName: 'Mina', username: 'mina_runs',
    body: 'Han River 5K at sunrise done. We meet every Saturday at 7, all paces welcome.',
    createdAt: new Date(Date.now() - 5 * 3600_000).toISOString(),
    likeCount: 41, likedByMe: false, commentCount: 12, topics: ['Running'],
    imageUrl: 'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=1000&q=80',
    sample: true,
  },
  {
    id: 'sample-3', authorId: '', mine: false, displayName: 'Jae', username: 'jae_cooks',
    body: 'Home cooking exchange this month: bring one recipe from your hometown. Last time we had six dishes and zero leftovers.',
    createdAt: new Date(Date.now() - 26 * 3600_000).toISOString(),
    likeCount: 18, likedByMe: false, commentCount: 4, topics: ['Cooking'],
    imageUrl: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=1000&q=80',
    sample: true,
  },
  {
    id: 'sample-4', authorId: '', mine: false, displayName: 'Sora', username: 'sora_shoots',
    body: 'Film photography walk through Bukchon this Sunday. Bring any camera, phones count too.',
    createdAt: new Date(Date.now() - 49 * 3600_000).toISOString(),
    likeCount: 33, likedByMe: false, commentCount: 9, topics: ['Photography'],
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
    const { data: sessionData } = await supabase.auth.getSession();
    const myId = sessionData.session?.user.id ?? null;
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
        authorId: row.user_id,
        mine: !!myId && row.user_id === myId,
        displayName: profile?.display_name || profile?.username || 'MOA member',
        username: profile?.username || 'member',
        body: row.body ?? '',
        createdAt: row.created_at,
        likeCount: Array.isArray(row.likes) ? row.likes.length : 0,
        likedByMe: !!myId && Array.isArray(row.likes) && row.likes.some((l: any) => l.user_id === myId),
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

export type PostVisibility = 'public' | 'followers';

/** Canonical topic values stored in post_topics, independent of UI locale. */
export const POST_TOPICS = [
  'Books', 'Cafes', 'Running', 'Cooking', 'Photography',
  'Movies', 'Music', 'Hiking', 'Language exchange',
] as const;

type SupabaseLike = NonNullable<ReturnType<typeof getSupabaseClient>>;

/**
 * posts/likes reference profiles(id). New signups get a profile row from the
 * on_auth_user_created_moa trigger (handle_new_moa_user). Accounts created
 * before that trigger may not have one, so check first and try to create it.
 * Note: the migration defines no profiles INSERT policy, so creation only
 * succeeds if the live project allows it; otherwise we surface a clear error
 * instead of a raw foreign-key failure on posts insert.
 */
async function ensureProfile(supabase: SupabaseLike, user: { id: string; user_metadata?: Record<string, unknown> }) {
  const { data: existing, error: selectError } = await supabase
    .from('profiles').select('id').eq('id', user.id).maybeSingle();
  if (selectError) throw selectError;
  if (existing) return;

  const meta = user.user_metadata ?? {};
  const rawUsername = typeof meta.username === 'string' ? meta.username : '';
  const cleaned = rawUsername.replace(/[^a-zA-Z0-9_.]/g, '').slice(0, 30);
  const username = cleaned.length >= 3 ? cleaned : `member_${user.id.slice(0, 8)}`;
  const displayName = typeof meta.display_name === 'string' ? meta.display_name : '';
  const { error: insertError } = await supabase
    .from('profiles').insert({ id: user.id, username, display_name: displayName });
  if (!insertError) return;

  // The signup trigger may have created it concurrently; re-check once.
  const { data: retry } = await supabase
    .from('profiles').select('id').eq('id', user.id).maybeSingle();
  if (retry) return;
  throw new Error('profile-missing');
}

async function requireUser(supabase: SupabaseLike) {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error('not-signed-in');
  await ensureProfile(supabase, user);
  return user;
}

/**
 * Publish a text post. Mirrors native publishPost (500 char limit,
 * public/followers visibility) and adds post_topics rows. If the topic
 * insert fails, the post is deleted so we never leave a half-tagged post.
 */
export async function publishPost(input: {
  body: string;
  topics: string[];
  visibility: PostVisibility;
  language: 'en' | 'ko';
}): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const body = input.body.trim();
  if (!body) throw new Error('empty-body');
  if (body.length > 500) throw new Error('body-too-long');

  const user = await requireUser(supabase);
  const { data, error } = await supabase
    .from('posts')
    .insert({ user_id: user.id, body, visibility: input.visibility, language: input.language })
    .select('id')
    .single();
  if (error) throw error;

  const topics = [...new Set(input.topics)].slice(0, 3);
  if (topics.length > 0) {
    const { error: topicError } = await supabase
      .from('post_topics')
      .insert(topics.map((topic) => ({ post_id: data.id, topic })));
    if (topicError) {
      await supabase.from('posts').delete().eq('id', data.id);
      throw topicError;
    }
  }
  return data.id as string;
}

/** Toggle my like on a real post. RLS: like/unlike as self. */
export async function toggleLike(postId: string, currentlyLiked: boolean): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const user = await requireUser(supabase);
  if (currentlyLiked) {
    const { error } = await supabase
      .from('likes').delete().eq('post_id', postId).eq('user_id', user.id);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from('likes').insert({ post_id: postId, user_id: user.id });
    // A duplicate like (double tap / stale state) is already the desired end state.
    if (error && error.code !== '23505') throw error;
  }
}

export type PostComment = {
  id: string;
  authorId: string;
  displayName: string;
  username: string;
  body: string;
  createdAt: string;
  mine: boolean;
};

/**
 * Comments for one post, oldest first. RLS: "comments visible" allows
 * selecting comments whose post is visible to the viewer.
 */
export async function getComments(postId: string): Promise<PostComment[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  const { data, error } = await supabase
    .from('comments')
    .select('id,user_id,body,created_at,profiles(username,display_name)')
    .eq('post_id', postId)
    .is('parent_id', null)
    .order('created_at', { ascending: true })
    .limit(200);
  if (error) throw error;
  // Posts are already hidden by RLS when a block exists either way;
  // comments are only gated by post visibility, so hide blocked authors here.
  const blockedIds = await listBlockedIds();
  return (data ?? []).filter((row: any) => !blockedIds.has(row.user_id)).map((row: any): PostComment => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: row.id,
      authorId: row.user_id,
      displayName: profile?.display_name || profile?.username || 'MOA member',
      username: profile?.username || 'member',
      body: row.body ?? '',
      createdAt: row.created_at,
      mine: !!myId && row.user_id === myId,
    };
  });
}

/** Add a top-level comment. RLS: "comment insert self" (auth.uid() = user_id). */
export async function addComment(postId: string, body: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const trimmed = body.trim();
  if (!trimmed) throw new Error('empty-body');
  if (trimmed.length > 1000) throw new Error('body-too-long');
  const user = await requireUser(supabase);
  const { error } = await supabase
    .from('comments')
    .insert({ post_id: postId, user_id: user.id, body: trimmed });
  if (error) throw error;
}

/** Delete my own comment. RLS: "comment owner delete" (auth.uid() = user_id). */
export async function deleteComment(commentId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  await requireUser(supabase);
  const { error } = await supabase.from('comments').delete().eq('id', commentId);
  if (error) throw error;
}
