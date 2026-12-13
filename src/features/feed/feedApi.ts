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
  imageUrls: string[];
  sample: boolean;
};

export type FeedResult = { posts: FeedPost[]; sample: boolean };

const SAMPLE_POSTS: FeedPost[] = [
  {
    id: 'sample-1', authorId: '', mine: false, displayName: 'Doyun', username: 'doyoon_roast',
    body: 'Found a quiet cafe in Yeonnam where the owner lets our book club stay for two hours. Saturday reading session, anyone?',
    createdAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
    likeCount: 24, likedByMe: false, commentCount: 6, topics: ['Books', 'Cafes'],
    imageUrls: ['https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1000&q=80'],
    sample: true,
  },
  {
    id: 'sample-2', authorId: '', mine: false, displayName: 'Mina', username: 'mina_runs',
    body: 'Han River 5K at sunrise done. We meet every Saturday at 7, all paces welcome.',
    createdAt: new Date(Date.now() - 5 * 3600_000).toISOString(),
    likeCount: 41, likedByMe: false, commentCount: 12, topics: ['Running'],
    imageUrls: ['https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=1000&q=80'],
    sample: true,
  },
  {
    id: 'sample-3', authorId: '', mine: false, displayName: 'Jae', username: 'jae_cooks',
    body: 'Home cooking exchange this month: bring one recipe from your hometown. Last time we had six dishes and zero leftovers.',
    createdAt: new Date(Date.now() - 26 * 3600_000).toISOString(),
    likeCount: 18, likedByMe: false, commentCount: 4, topics: ['Cooking'],
    imageUrls: ['https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=1000&q=80'],
    sample: true,
  },
  {
    id: 'sample-4', authorId: '', mine: false, displayName: 'Sora', username: 'sora_shoots',
    body: 'Film photography walk through Bukchon this Sunday. Bring any camera, phones count too.',
    createdAt: new Date(Date.now() - 49 * 3600_000).toISOString(),
    likeCount: 33, likedByMe: false, commentCount: 9, topics: ['Photography'],
    imageUrls: ['https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1000&q=80'],
    sample: true,
  },
];

/**
 * Read-only home feed. Mirrors the native query in native/lib/feedApi.ts and
 * adds topics/media. The MOA schema may not be applied to the live Supabase
 * project yet, so any query failure or empty result falls back to clearly
 * labeled sample posts instead of an empty or broken screen.
 */
export async function getHomeFeed(followingIds?: string[] | null): Promise<FeedResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { posts: SAMPLE_POSTS, sample: true };
  // Following scope: only members I actively follow, plus my own posts.
  // Unlike the all scope it never falls back to sample posts; an empty
  // result is a real empty state and failures surface as errors.
  const followingOnly = Array.isArray(followingIds);
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const myId = sessionData.session?.user.id ?? null;
    let query = supabase
      .from('posts')
      .select('id,user_id,body,created_at,profiles(username,display_name),likes(user_id),comments(id),post_topics(topic),post_media(storage_path,media_type,position)')
      .order('created_at', { ascending: false })
      .limit(30);
    if (followingOnly) {
      const authorIds = [...new Set([...(followingIds ?? []), ...(myId ? [myId] : [])])];
      if (authorIds.length === 0) return { posts: [], sample: false };
      query = query.in('user_id', authorIds);
    }
    const { data, error } = await query;
    if (error) throw error;
    if (!data || data.length === 0) {
      return followingOnly ? { posts: [], sample: false } : { posts: SAMPLE_POSTS, sample: true };
    }

    const posts = await Promise.all(data.map(async (row: any): Promise<FeedPost> => {
      const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      const media = (Array.isArray(row.post_media) ? row.post_media : [])
        .filter((m: any) => m.media_type === 'image' && m.storage_path)
        .sort((a: any, b: any) => (a.position ?? 0) - (b.position ?? 0))
        .slice(0, 4);
      // moa-media is a private bucket; signed URLs are the read path.
      const imageUrls = (await Promise.all(media.map(async (m: any) => {
        if (/^https?:\/\//.test(m.storage_path)) return m.storage_path as string;
        const { data: signed } = await supabase.storage
          .from('moa-media').createSignedUrl(m.storage_path, 3600);
        return signed?.signedUrl ?? null;
      }))).filter((url): url is string => !!url);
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
        imageUrls,
        sample: false,
      };
    }));
    return { posts, sample: false };
  } catch (error) {
    if (followingOnly) throw error;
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

export const MAX_POST_PHOTOS = 4;

/**
 * Publish a post with optional photos (already resized/compressed to JPEG
 * by the composer; canvas re-encoding strips EXIF, including location).
 * Photos upload first to the private moa-media bucket under the user's own
 * folder. Any later failure (post insert, post_media link, topic insert)
 * removes the uploaded objects and deletes the post if it was created, so
 * neither orphan files nor half-linked posts remain.
 * RLS: "post media owner insert" requires auth.uid() = user_id and a post
 * owned by the same user.
 */
export async function publishPost(input: {
  body: string;
  topics: string[];
  visibility: PostVisibility;
  language: 'en' | 'ko';
  photos?: Blob[];
  /** One optional Short video (mp4/webm/mov, validated by the composer). */
  video?: { blob: Blob; contentType: string; extension: string } | null;
  onUploadProgress?: (done: number, total: number) => void;
}): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const body = input.body.trim();
  if (!body) throw new Error('empty-body');
  if (body.length > 500) throw new Error('body-too-long');
  const photos = (input.photos ?? []).slice(0, MAX_POST_PHOTOS);
  const video = input.video ?? null;
  const totalUploads = photos.length + (video ? 1 : 0);

  const user = await requireUser(supabase);
  const uploadedPaths: string[] = [];
  let postId: string | null = null;
  try {
    const batch = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    for (let i = 0; i < photos.length; i += 1) {
      const path = `${user.id}/posts/${batch}-${i}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from('moa-media')
        .upload(path, photos[i], { contentType: 'image/jpeg', upsert: false });
      if (uploadError) throw uploadError;
      uploadedPaths.push(path);
      input.onUploadProgress?.(uploadedPaths.length, totalUploads);
    }

    let videoPath: string | null = null;
    if (video) {
      videoPath = `${user.id}/posts/${batch}-video.${video.extension}`;
      const { error: uploadError } = await supabase.storage
        .from('moa-media')
        .upload(videoPath, video.blob, { contentType: video.contentType, upsert: false });
      if (uploadError) throw uploadError;
      uploadedPaths.push(videoPath);
      input.onUploadProgress?.(uploadedPaths.length, totalUploads);
    }

    const { data, error } = await supabase
      .from('posts')
      .insert({ user_id: user.id, body, visibility: input.visibility, language: input.language })
      .select('id')
      .single();
    if (error) throw error;
    postId = data.id as string;

    const mediaRows = [
      ...uploadedPaths
        .filter((path) => path !== videoPath)
        .map((storage_path, position) => ({
          post_id: postId, user_id: user.id, storage_path, media_type: 'image', position,
        })),
      ...(videoPath ? [{
        post_id: postId, user_id: user.id, storage_path: videoPath,
        media_type: 'video', position: photos.length,
      }] : []),
    ];
    if (mediaRows.length > 0) {
      const { error: mediaError } = await supabase
        .from('post_media')
        .insert(mediaRows);
      if (mediaError) throw mediaError;
    }

    const topics = [...new Set(input.topics)].slice(0, 3);
    if (topics.length > 0) {
      const { error: topicError } = await supabase
        .from('post_topics')
        .insert(topics.map((topic) => ({ post_id: postId, topic })));
      if (topicError) throw topicError;
    }
    return postId;
  } catch (error) {
    if (postId) await supabase.from('posts').delete().eq('id', postId);
    if (uploadedPaths.length > 0) {
      await supabase.storage.from('moa-media').remove(uploadedPaths);
    }
    throw error;
  }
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
