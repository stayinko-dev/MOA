import { getSupabaseClient } from '../../lib/supabase/client';
import { listBlockedIds } from '../safety/safetyApi';
import { assertNoPersonalData, assertWithinRateLimit } from '../safety/contentGuard';
import type { FeedFeedback } from './feedTools';
import {
  normalizeLocationTag, type ComposeDraft,
} from './composeTools';
import {
  filterMyCommentMentions, type CommentMentionRow,
} from '../batch/batch38Tools';

export type { CommentMentionRow };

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
  visibility: PostVisibility;
  savedByMe: boolean;
  edited: boolean;
  /** Author pinned this post (posts.pinned_at, feed unit migration). */
  pinned: boolean;
  /** Compose unit: free-text place tag label (never coordinates).
   *  Null until 20261215_compose_unit.sql or when unset. */
  locationTag: string | null;
  /** Compose unit: set while a post waits for its scheduled time.
   *  Only the author ever reads these rows (RLS). */
  scheduledAt: string | null;
};

export type FeedResult = { posts: FeedPost[]; sample: boolean };

export const POST_SELECT =
  'id,user_id,body,visibility,created_at,updated_at,profiles(username,display_name),likes(user_id),comments(id),post_topics(topic),post_media(storage_path,media_type,position),saved_posts(user_id)';

// Feed unit: pinned_at only exists after 20261215_feed_unit.sql, so
// reads try the extended select first and fall back to POST_SELECT.
const POST_SELECT_PINNED = POST_SELECT.replace(
  'created_at,updated_at', 'created_at,updated_at,pinned_at');
// Compose unit: location_tag / scheduled_at / status only exist
// after 20261215_compose_unit.sql; reads try the fullest select
// first and step down, so the feed never breaks pre-migration.
const POST_SELECT_COMPOSE = POST_SELECT.replace(
  'created_at,updated_at',
  'created_at,updated_at,pinned_at,location_tag,scheduled_at,status');

type SupabaseClientLike = NonNullable<ReturnType<typeof getSupabaseClient>>;

/** Map one posts row (POST_SELECT shape) to a FeedPost, signing media URLs. */
export async function mapPostRow(
  supabase: SupabaseClientLike, row: any, myId: string | null,
): Promise<FeedPost> {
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
    displayName: profile?.display_name || profile?.username || 'MOAFANS member',
    username: profile?.username || 'member',
    body: row.body ?? '',
    createdAt: row.created_at,
    likeCount: Array.isArray(row.likes) ? row.likes.length : 0,
    likedByMe: !!myId && Array.isArray(row.likes) && row.likes.some((l: any) => l.user_id === myId),
    commentCount: Array.isArray(row.comments) ? row.comments.length : 0,
    topics: (Array.isArray(row.post_topics) ? row.post_topics : []).map((t: any) => t.topic).filter(Boolean),
    imageUrls,
    sample: false,
    visibility: row.visibility === 'followers' ? 'followers' : 'public',
    // "saved posts private" RLS only exposes my own saved rows.
    savedByMe: !!myId && Array.isArray(row.saved_posts)
      && row.saved_posts.some((s: any) => s.user_id === myId),
    edited: !!row.updated_at && !!row.created_at
      && new Date(row.updated_at).getTime() - new Date(row.created_at).getTime() > 60_000,
    pinned: !!row.pinned_at,
    locationTag: typeof row.location_tag === 'string' && row.location_tag
      ? row.location_tag : null,
    scheduledAt: row.status === 'scheduled' && row.scheduled_at
      ? row.scheduled_at : null,
  };
}

const SAMPLE_POSTS: FeedPost[] = [
  {
    id: 'sample-1', authorId: '', mine: false, displayName: 'Doyun', username: 'doyoon_roast',
    body: 'Found a quiet cafe in Yeonnam where the owner lets our book club stay for two hours. Saturday reading session, anyone?',
    createdAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
    likeCount: 24, likedByMe: false, commentCount: 6, topics: ['Books', 'Cafes'],
    imageUrls: ['https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1000&q=80'],
    sample: true, visibility: 'public', savedByMe: false, edited: false, pinned: false, locationTag: null, scheduledAt: null,
  },
  {
    id: 'sample-2', authorId: '', mine: false, displayName: 'Mina', username: 'mina_runs',
    body: 'Han River 5K at sunrise done. We meet every Saturday at 7, all paces welcome.',
    createdAt: new Date(Date.now() - 5 * 3600_000).toISOString(),
    likeCount: 41, likedByMe: false, commentCount: 12, topics: ['Running'],
    imageUrls: ['https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=1000&q=80'],
    sample: true, visibility: 'public', savedByMe: false, edited: false, pinned: false, locationTag: null, scheduledAt: null,
  },
  {
    id: 'sample-3', authorId: '', mine: false, displayName: 'Jae', username: 'jae_cooks',
    body: 'Home cooking exchange this month: bring one recipe from your hometown. Last time we had six dishes and zero leftovers.',
    createdAt: new Date(Date.now() - 26 * 3600_000).toISOString(),
    likeCount: 18, likedByMe: false, commentCount: 4, topics: ['Cooking'],
    imageUrls: ['https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=1000&q=80'],
    sample: true, visibility: 'public', savedByMe: false, edited: false, pinned: false, locationTag: null, scheduledAt: null,
  },
  {
    id: 'sample-4', authorId: '', mine: false, displayName: 'Sora', username: 'sora_shoots',
    body: 'Film photography walk through Bukchon this Sunday. Bring any camera, phones count too.',
    createdAt: new Date(Date.now() - 49 * 3600_000).toISOString(),
    likeCount: 33, likedByMe: false, commentCount: 9, topics: ['Photography'],
    imageUrls: ['https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1000&q=80'],
    sample: true, visibility: 'public', savedByMe: false, edited: false, pinned: false, locationTag: null, scheduledAt: null,
  },
];

/**
 * Read-only home feed. Mirrors the native query in native/lib/feedApi.ts and
 * adds topics/media. The MOAFANS schema may not be applied to the live Supabase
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
    const authorIds = followingOnly
      ? [...new Set([...(followingIds ?? []), ...(myId ? [myId] : [])])]
      : null;
    if (authorIds && authorIds.length === 0) return { posts: [], sample: false };
    const runQuery = (select: string) => {
      let query = supabase
        .from('posts')
        .select(select)
        .order('created_at', { ascending: false })
        .limit(30);
      if (authorIds) query = query.in('user_id', authorIds);
      return query;
    };
    let { data, error } = await runQuery(POST_SELECT_COMPOSE);
    if (error) ({ data, error } = await runQuery(POST_SELECT_PINNED));
    if (error) ({ data, error } = await runQuery(POST_SELECT));
    if (error) throw error;
    if (!data || data.length === 0) {
      return followingOnly ? { posts: [], sample: false } : { posts: SAMPLE_POSTS, sample: true };
    }

    const posts = await Promise.all(data.map((row: any) => mapPostRow(supabase, row, myId)));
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
  'Travel', 'Art', 'Fitness', 'Pets', 'Volunteering',
  // Batch 169: life help is a meetup topic, know-how is a post topic.
  'Language help', 'Hospital help', 'Public office', 'Documents',
  'Housing help', 'Know-how', 'Ballet', 'Yoga', 'Cooking know-how',
  'Language know-how', 'Life skills',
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
  /** Compose unit: free-text place tag label (no coordinates). */
  locationTag?: string;
  /** Compose unit: ISO time to go live; null/omitted = now. Needs
   *  20261215_compose_unit.sql; before it this throws
   *  'schedule-unavailable' and nothing is posted early. */
  scheduledAt?: string | null;
  onUploadProgress?: (done: number, total: number) => void;
}): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const body = input.body.trim();
  if (!body) throw new Error('empty-body');
  if (body.length > 500) throw new Error('body-too-long');
  assertNoPersonalData(body);
  assertWithinRateLimit('post');
  const locationTag = normalizeLocationTag(input.locationTag ?? '');
  if (locationTag) assertNoPersonalData(locationTag);
  const scheduledAt = input.scheduledAt ?? null;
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

    const baseRow = {
      user_id: user.id, body, visibility: input.visibility,
      language: input.language,
    };
    let inserted = await supabase
      .from('posts')
      .insert({
        ...baseRow,
        location_tag: locationTag || null,
        ...(scheduledAt
          ? { status: 'scheduled', scheduled_at: scheduledAt }
          : {}),
      })
      .select('id')
      .single();
    if (inserted.error && scheduledAt) {
      // Scheduling must never degrade into posting early.
      throw new Error('schedule-unavailable');
    }
    if (inserted.error && locationTag) {
      // Pre-migration the place tag cannot be stored yet; the post
      // itself still publishes (the tag returns after the update).
      inserted = await supabase
        .from('posts').insert(baseRow).select('id').single();
    }
    if (inserted.error) {
      // Columns may not exist yet even without a tag/schedule.
      inserted = await supabase
        .from('posts').insert(baseRow).select('id').single();
    }
    const { data, error } = inserted;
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
  parentId: string | null;
  replies: PostComment[];
};

/**
 * Comments for one post, oldest first, with one level of replies nested
 * under their parent (Instagram style; replying to a reply attaches to
 * the same top-level comment). RLS: "comments visible" allows selecting
 * comments whose post is visible to the viewer.
 */
export async function getComments(postId: string): Promise<PostComment[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  const { data, error } = await supabase
    .from('comments')
    .select('id,user_id,parent_id,body,created_at,profiles(username,display_name)')
    .eq('post_id', postId)
    .order('created_at', { ascending: true })
    .limit(400);
  if (error) throw error;
  // Posts are already hidden by RLS when a block exists either way;
  // comments are only gated by post visibility, so hide blocked authors here.
  const blockedIds = await listBlockedIds();
  const all = (data ?? []).filter((row: any) => !blockedIds.has(row.user_id))
    .map((row: any): PostComment => {
      const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      return {
        id: row.id,
        authorId: row.user_id,
        displayName: profile?.display_name || profile?.username || 'MOAFANS member',
        username: profile?.username || 'member',
        body: row.body ?? '',
        createdAt: row.created_at,
        mine: !!myId && row.user_id === myId,
        parentId: row.parent_id ?? null,
        replies: [],
      };
    });
  const byId = new Map(all.map((c) => [c.id, c]));
  const roots: PostComment[] = [];
  for (const comment of all) {
    const parent = comment.parentId ? byId.get(comment.parentId) : undefined;
    // Orphan replies (parent hidden by a block) surface as top-level so
    // the conversation does not silently lose them.
    if (parent && parent.parentId === null) parent.replies.push(comment);
    else if (parent) {
      const root = byId.get(parent.parentId as string);
      if (root) root.replies.push(comment);
      else roots.push(comment);
    } else roots.push(comment);
  }
  return roots;
}

/** Add a comment or reply. RLS: "comment insert self" (auth.uid() = user_id). */
export async function addComment(
  postId: string, body: string, parentId?: string | null,
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const trimmed = body.trim();
  if (!trimmed) throw new Error('empty-body');
  if (trimmed.length > 1000) throw new Error('body-too-long');
  assertNoPersonalData(trimmed);
  assertWithinRateLimit('comment');
  const user = await requireUser(supabase);
  const { error } = await supabase
    .from('comments')
    .insert({ post_id: postId, user_id: user.id, body: trimmed, parent_id: parentId ?? null });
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

/**
 * Edit my own post (body, topics, visibility). Photos are not editable,
 * matching Instagram. RLS: "post owner update" and "post topics owner
 * write" restrict both to the owner. Topics are replaced wholesale; if
 * the insert fails the previous topics are restored.
 * Admin link: reports keep their content_snapshot, so an edit never
 * rewrites what a reporter saw; the dashboard still shows the snapshot.
 */
export async function updatePost(
  postId: string,
  input: {
    body: string; topics: string[]; visibility: PostVisibility;
    locationTag?: string;
  },
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const body = input.body.trim();
  if (!body) throw new Error('empty-body');
  if (body.length > 500) throw new Error('body-too-long');
  assertNoPersonalData(body);
  const user = await requireUser(supabase);

  const { data: oldTopics, error: oldError } = await supabase
    .from('post_topics').select('topic').eq('post_id', postId);
  if (oldError) throw oldError;

  const locationTag = normalizeLocationTag(input.locationTag ?? '');
  if (locationTag) assertNoPersonalData(locationTag);
  const updateRow = {
    body, visibility: input.visibility,
    updated_at: new Date().toISOString(),
  };
  let updatedResult = await supabase
    .from('posts')
    .update({ ...updateRow, location_tag: locationTag || null })
    .eq('id', postId).eq('user_id', user.id)
    .select('id');
  if (updatedResult.error) {
    // Pre-migration: save the edit without the place tag.
    updatedResult = await supabase
      .from('posts').update(updateRow)
      .eq('id', postId).eq('user_id', user.id)
      .select('id');
  }
  const { data: updated, error: updateError } = updatedResult;
  if (updateError) throw updateError;
  if (!updated || updated.length === 0) throw new Error('post-not-found');

  const topics = [...new Set(input.topics)].slice(0, 3);
  const { error: deleteError } = await supabase
    .from('post_topics').delete().eq('post_id', postId);
  if (deleteError) throw deleteError;
  if (topics.length > 0) {
    const { error: insertError } = await supabase
      .from('post_topics')
      .insert(topics.map((topic) => ({ post_id: postId, topic })));
    if (insertError) {
      const previous = (oldTopics ?? []).map((t: any) => t.topic).filter(Boolean);
      if (previous.length > 0) {
        await supabase.from('post_topics')
          .insert(previous.map((topic: string) => ({ post_id: postId, topic })));
      }
      throw insertError;
    }
  }
}

/**
 * Delete my own post. The row delete cascades to post_media, post_topics,
 * comments (and their replies), likes, saved_posts and notifications, so
 * admin stats (live head counts) and other members' saved lists stay
 * consistent. Report rows are NOT cascaded (target_id has no FK): they
 * keep their content_snapshot for admin review after deletion, which is
 * the standard moderation flow. Storage objects are removed after the
 * row is gone; a storage failure does not resurrect the post.
 * RLS: "post owner delete" (auth.uid() = user_id).
 */
export async function deletePost(postId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const user = await requireUser(supabase);

  const { data: media, error: mediaError } = await supabase
    .from('post_media').select('storage_path').eq('post_id', postId);
  if (mediaError) throw mediaError;
  const paths = (media ?? [])
    .map((m: any) => m.storage_path as string)
    .filter((path: string) => path && !/^https?:\/\//.test(path)
      && path.startsWith(`${user.id}/`));

  const { data: deleted, error: deleteError } = await supabase
    .from('posts').delete().eq('id', postId).eq('user_id', user.id).select('id');
  if (deleteError) throw deleteError;
  if (!deleted || deleted.length === 0) throw new Error('post-not-found');

  if (paths.length > 0) {
    await supabase.storage.from('moa-media').remove(paths);
  }
}

/** Toggle saving a post. RLS: "saved posts private" (own rows only). */
export async function toggleSave(postId: string, currentlySaved: boolean): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const user = await requireUser(supabase);
  if (currentlySaved) {
    const { error } = await supabase
      .from('saved_posts').delete().eq('post_id', postId).eq('user_id', user.id);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from('saved_posts').insert({ post_id: postId, user_id: user.id });
    if (error && error.code !== '23505') throw error;
  }
}

/** My saved posts, most recently saved first. Deleted posts cascade away. */
export async function getSavedPosts(): Promise<FeedPost[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  if (!myId) return [];
  const { data, error } = await supabase
    .from('saved_posts')
    .select(`created_at,posts(${POST_SELECT})`)
    .eq('user_id', myId)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw error;
  const rows = (data ?? [])
    .map((row: any) => (Array.isArray(row.posts) ? row.posts[0] : row.posts))
    .filter(Boolean);
  return Promise.all(rows.map((row: any) => mapPostRow(supabase, row, myId)));
}

/**
 * Pin or unpin my own post (Instagram-style profile pin, max 3).
 * Needs posts.pinned_at from 20261215_feed_unit.sql; before it is
 * applied this throws 'pin-unavailable' so the screen can say the
 * feature opens after the database update instead of failing raw.
 * RLS: "post owner update" restricts writes to the owner; the guard
 * trigger in the migration enforces the cap against direct API use.
 */
export async function togglePin(postId: string, currentlyPinned: boolean): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const user = await requireUser(supabase);
  if (!currentlyPinned) {
    const { count, error: countError } = await supabase
      .from('posts')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .not('pinned_at', 'is', null);
    if (countError) throw new Error('pin-unavailable');
    if ((count ?? 0) >= 3) throw new Error('pin-limit');
  }
  const { data, error } = await supabase
    .from('posts')
    .update({ pinned_at: currentlyPinned ? null : new Date().toISOString() })
    .eq('id', postId).eq('user_id', user.id)
    .select('id');
  if (error) {
    if (error.message?.includes('pin-limit')) throw new Error('pin-limit');
    throw new Error('pin-unavailable');
  }
  if (!data || data.length === 0) throw new Error('post-not-found');
}

/**
 * Record hide / not-interested server-side (post_feedback, feed unit
 * migration). Best-effort: the device copy already applied the
 * change, so a missing table resolves false instead of throwing.
 * Admin connection: aggregate counts only, never per-member browsing.
 */
export async function recordFeedFeedback(
  post: Pick<FeedPost, 'id' | 'authorId' | 'topics'>,
  kind: 'hide' | 'not_interested',
): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;
  try {
    const user = await requireUser(supabase);
    const rows: {
      user_id: string; post_id: string; kind: string;
      topic: string; author_id: string | null;
    }[] = kind === 'hide'
      ? [{ user_id: user.id, post_id: post.id, kind, topic: '', author_id: null }]
      : [
          { user_id: user.id, post_id: post.id, kind, topic: '', author_id: post.authorId || null },
          ...post.topics.map((topic) => ({
            user_id: user.id, post_id: post.id, kind, topic, author_id: null,
          })),
        ];
    const { error } = await supabase
      .from('post_feedback')
      .upsert(rows, { onConflict: 'user_id,post_id,kind,topic', ignoreDuplicates: true });
    return !error;
  } catch {
    return false;
  }
}

/** Undo a hide server-side; best-effort like recordFeedFeedback. */
export async function clearFeedFeedback(postId: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;
  try {
    const user = await requireUser(supabase);
    const { error } = await supabase
      .from('post_feedback').delete()
      .eq('user_id', user.id).eq('post_id', postId);
    return !error;
  } catch {
    return false;
  }
}

/**
 * My server-side feedback, shaped like the device copy so the screen
 * can merge both. Returns null before the migration (table missing)
 * or when signed out; the device copy still applies on its own.
 */
export async function getServerFeedFeedback(): Promise<FeedFeedback | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  if (!myId) return null;
  const { data, error } = await supabase
    .from('post_feedback')
    .select('post_id,kind,topic,author_id')
    .eq('user_id', myId)
    .limit(500);
  if (error || !data) return null;
  const feedback: FeedFeedback = { hiddenPostIds: [], mutedTopics: {}, mutedAuthors: {} };
  for (const row of data as any[]) {
    if (row.post_id && !feedback.hiddenPostIds.includes(row.post_id)) {
      feedback.hiddenPostIds.push(row.post_id);
    }
    if (row.kind === 'not_interested' && row.topic) {
      feedback.mutedTopics[row.topic] = (feedback.mutedTopics[row.topic] ?? 0) + 1;
    }
    if (row.kind === 'not_interested' && !row.topic && row.author_id) {
      feedback.mutedAuthors[row.author_id] =
        (feedback.mutedAuthors[row.author_id] ?? 0) + 1;
    }
  }
  return feedback;
}

/**
 * Server copy of my compose draft (post_drafts, compose unit
 * migration). Text fields only — photos stay on the device until
 * publish. Returns null before the migration or when signed out;
 * the device draft still applies on its own. RLS: own rows only,
 * so admins never read draft bodies (counts only via RPC).
 */
export async function getServerComposeDraft(): Promise<ComposeDraft | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  if (!myId) return null;
  const { data, error } = await supabase
    .from('post_drafts')
    .select('body,topics,visibility,location_tag,scheduled_at,updated_at')
    .eq('user_id', myId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    body: data.body ?? '',
    topics: Array.isArray(data.topics) ? data.topics : [],
    visibility: data.visibility === 'followers' ? 'followers' : 'public',
    locationTag: data.location_tag ?? '',
    scheduledLocal: data.scheduled_at
      ? new Date(data.scheduled_at).toISOString().slice(0, 16) : '',
    savedAt: data.updated_at ?? '',
  };
}

/** Best-effort server draft sync; false before the migration. */
export async function saveServerComposeDraft(
  draft: ComposeDraft,
): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;
  try {
    const user = await requireUser(supabase);
    const { error } = await supabase.from('post_drafts').upsert({
      user_id: user.id,
      body: draft.body.slice(0, 500),
      topics: draft.topics.slice(0, 3),
      visibility: draft.visibility,
      location_tag: normalizeLocationTag(draft.locationTag) || null,
      scheduled_at: draft.scheduledLocal
        ? new Date(draft.scheduledLocal).toISOString() : null,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
    return !error;
  } catch {
    return false;
  }
}

/** Clear the server draft after publish/discard; best-effort. */
export async function clearServerComposeDraft(): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;
  try {
    const user = await requireUser(supabase);
    const { error } = await supabase
      .from('post_drafts').delete().eq('user_id', user.id);
    return !error;
  } catch {
    return false;
  }
}

/**
 * My scheduled posts, soonest first. Only the author can read
 * scheduled rows (RLS in the compose migration); before it is
 * applied this returns [] and the composer says scheduling is
 * preparing instead of pretending a schedule exists.
 */
export async function getMyScheduledPosts(): Promise<FeedPost[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  if (!myId) return [];
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT_COMPOSE)
    .eq('user_id', myId)
    .eq('status', 'scheduled')
    .order('scheduled_at', { ascending: true })
    .limit(30);
  if (error || !data) return [];
  return Promise.all(data.map((row: any) => mapPostRow(supabase, row, myId)));
}

/**
 * Batch unit 38: publish one of my scheduled posts right
 * now. Same flip the publisher job performs (status,
 * scheduled_at cleared, created_at moved to now so the
 * post lands at the top of the feed), scoped to my own
 * still-scheduled row so a live post is never touched.
 * Mention indexing/notifications fire from the existing
 * update trigger, exactly as at the scheduled time.
 */
export async function publishScheduledPostNow(
  postId: string,
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const user = await requireUser(supabase);
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('posts')
    .update({
      status: 'published', scheduled_at: null,
      created_at: now, updated_at: now,
    })
    .eq('id', postId).eq('user_id', user.id)
    .eq('status', 'scheduled')
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('post-not-found');
}

/**
 * Batch unit 38: move one of my scheduled posts to a new
 * future time (the panel computes +1h / +1d inside the
 * 75-day cap; the compose guard re-checks server-side).
 */
export async function rescheduleScheduledPost(
  postId: string, scheduledAt: string,
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const user = await requireUser(supabase);
  const { data, error } = await supabase
    .from('posts')
    .update({
      scheduled_at: scheduledAt,
      updated_at: new Date().toISOString(),
    })
    .eq('id', postId).eq('user_id', user.id)
    .eq('status', 'scheduled')
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('post-not-found');
}

/**
 * Batch unit 38: comments by other members that @mention
 * my username, newest first. Derived from visible
 * comments (comments-visible RLS + block filter) because
 * clients cannot insert notifications for other members
 * without a new migration; the inbox labels itself as
 * derived. The ilike pre-filter escapes LIKE wildcards in
 * the username and exact matching happens in
 * filterMyCommentMentions.
 */
export async function getMyCommentMentions(): Promise<CommentMentionRow[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  if (!myId) return [];
  const { data: profile, error: profileError } = await supabase
    .from('profiles').select('username').eq('id', myId).maybeSingle();
  const myUsername = profile?.username as string | undefined;
  if (profileError || !myUsername) return [];
  const escaped = myUsername.replace(/[\\%_]/g, (ch) => `\\${ch}`);
  const { data, error } = await supabase
    .from('comments')
    .select('id,post_id,user_id,body,created_at,profiles(username,display_name)')
    .ilike('body', `%@${escaped}%`)
    .neq('user_id', myId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  const blockedIds = await listBlockedIds();
  const rows = (data ?? []).map((row: any): CommentMentionRow => {
    const author = Array.isArray(row.profiles)
      ? row.profiles[0] : row.profiles;
    return {
      id: row.id,
      postId: row.post_id,
      authorId: row.user_id,
      displayName: author?.display_name || author?.username || 'MOAFANS member',
      username: author?.username || 'member',
      body: row.body ?? '',
      createdAt: row.created_at,
    };
  });
  return filterMyCommentMentions(rows, myUsername, myId, blockedIds);
}
