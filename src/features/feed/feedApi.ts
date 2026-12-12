import { compressImageForUpload } from '../../lib/imageCompression';
import type { getSupabaseClient } from '../../lib/supabase/client';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
type PostRow = { id: string; user_id: string; body: string; created_at: string };
type ProfileRow = { id: string; username: string | null; display_name: string | null };
type MediaRow = { post_id: string; storage_path: string; media_type: 'image' | 'video'; position: number };
type TopicRow = { post_id: string; topic: string };
type LikeRow = { post_id: string; user_id: string };
type CommentRow = { id: string; post_id: string; user_id: string; body: string; created_at: string };
type SavedRow = { post_id: string };

export type FeedPost = {
  id: string;
  author: { id: string; name: string; handle: string; avatarBg: string; tags: string[] };
  category: string;
  title: string;
  note: string;
  imageUrl: string;
  videoUrl: string;
  mediaUrl: string;
  fallbackGradient: string;
  linkText: string;
  linkUrl: string;
  createdAt: string;
  likes: number;
  isLiked: boolean;
  isSaved: boolean;
  isMine: boolean;
  comments: { id: string; authorId: string; author: string; text: string; time: string }[];
  _supabase: true;
};

export type FeedPostDraft = { title: string; body: string; topic: string; file?: File | null; requestId?: string };
export type FeedPostProgressStage = 'optimizing' | 'creating' | 'uploading' | 'publishing';
export type FeedCursor = { createdAt: string; id: string };
export type FeedPage = { posts: FeedPost[]; nextCursor: FeedCursor | null };

const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic']);
const videoTypes = new Set(['video/mp4', 'video/quicktime', 'video/webm']);

export async function createFeedPost(client: Client, userId: string, draft: FeedPostDraft, onProgress?: (stage: FeedPostProgressStage) => void): Promise<FeedPost> {
  const title = draft.title.trim();
  const body = draft.body.trim();
  const topic = draft.topic.trim();
  if (!title || title.length > 100) throw new Error('Add a title with up to 100 characters.');
  if (!body || body.length > 4800) throw new Error('Add post text with up to 4,800 characters.');
  if (!topic || topic.length > 60) throw new Error('Choose a valid topic.');
  let file = draft.file ?? null;
  const mediaType = file ? (imageTypes.has(file.type) ? 'image' : videoTypes.has(file.type) ? 'video' : null) : null;
  if (file && !mediaType) throw new Error('Choose a JPEG, PNG, WebP, HEIC, MP4, MOV, or WebM file.');
  if (file && file.size > (mediaType === 'video' ? 50 : 10) * 1024 * 1024) throw new Error(`This ${mediaType} is larger than the ${mediaType === 'video' ? '50 MB' : '10 MB'} limit.`);
  if (file && mediaType === 'image' && file.type !== 'image/heic') {
    onProgress?.('optimizing');
    file = await compressImageForUpload(file);
  }

  const postId = draft.requestId || crypto.randomUUID();
  const postBody = `${title}\n${body}`;
  onProgress?.('creating');
  const { data: created, error: insertError } = await client.from('posts')
    .insert({ id: postId, user_id: userId, body: postBody, visibility: 'public' })
    .select('id,user_id,body,created_at')
    .single();
  let post = created as PostRow | null;
  if (insertError?.code === '23505') {
    const { data: existing, error: lookupError } = await client.from('posts').select('id,user_id,body,created_at').eq('id', postId).eq('user_id', userId).maybeSingle();
    if (lookupError) throw lookupError;
    if (!existing || existing.body !== postBody) throw idempotencyConflict('This post request conflicts with an existing post. Reload the feed before creating another.');
    post = existing as PostRow;
  } else if (insertError) {
    throw insertError;
  }
  if (!post) throw new Error('The post could not be confirmed. Retry this same draft.');

  const { error: topicError } = await client.from('post_topics').insert({ post_id: postId, topic });
  if (topicError?.code === '23505') {
    const { data: existingTopic, error: topicLookupError } = await client.from('post_topics').select('post_id,topic').eq('post_id', postId).eq('topic', topic).maybeSingle();
    if (topicLookupError) throw topicLookupError;
    if (!existingTopic) throw topicError;
  } else if (topicError) throw topicError;

  if (file && mediaType) {
    const extension = file.type === 'image/jpeg' ? 'jpg' : file.type === 'video/quicktime' ? 'mov' : file.type.split('/')[1];
    const uploadedPath = `${userId}/posts/${postId}/media.${extension}`;
    onProgress?.('uploading');
    const { error: uploadError } = await client.storage.from('moa-media').upload(uploadedPath, file, { contentType: file.type, upsert: true });
    if (uploadError) throw Object.assign(new Error('Your post was saved, but the media upload did not finish. Retry this same draft to complete it.'), { code: 'MOA_POST_MEDIA_UPLOAD' });
    onProgress?.('publishing');
    const { error: mediaError } = await client.from('post_media').insert({ post_id: postId, user_id: userId, storage_path: uploadedPath, media_type: mediaType, position: 0 });
    if (mediaError?.code === '23505') {
      const { data: existingMedia, error: mediaLookupError } = await client.from('post_media').select('post_id,user_id,storage_path,media_type,position').eq('post_id', postId).eq('position', 0).maybeSingle();
      if (mediaLookupError) throw mediaLookupError;
      if (!existingMedia || existingMedia.user_id !== userId || existingMedia.storage_path !== uploadedPath || existingMedia.media_type !== mediaType) throw idempotencyConflict('This post request conflicts with existing media. Reload the feed before creating another.');
    } else if (mediaError) throw mediaError;
  } else onProgress?.('publishing');

  const [{ data: profile, error: profileError }, { data: mediaRows, error: mediaError }, { data: topicRows, error: topicsError }] = await Promise.all([
    client.from('profiles').select('id,username,display_name').eq('id', userId).maybeSingle(),
    client.from('post_media').select('post_id,storage_path,media_type,position').eq('post_id', postId),
    client.from('post_topics').select('post_id,topic').eq('post_id', postId),
  ]);
  if (profileError || mediaError || topicsError) throw profileError ?? mediaError ?? topicsError;
  const profileRow = profile as ProfileRow | null;
  return formatFeedPost(
    client, post, userId, profileRow ?? undefined, (mediaRows ?? []) as MediaRow[],
    (topicRows ?? []) as TopicRow[], [], [], [], new Map(profileRow ? [[profileRow.id, profileRow]] : []),
  );
}

export async function setPostLike(client: Client, postId: string, userId: string, enabled: boolean): Promise<number> {
  if (enabled) {
    const { error } = await client.from('likes').insert({ post_id: postId, user_id: userId });
    if (error && error.code !== '23505') throw error;
  } else {
    const { error } = await client.from('likes').delete().eq('post_id', postId).eq('user_id', userId);
    if (error) throw error;
  }
  const { count, error } = await client.from('likes').select('post_id', { count: 'exact', head: true }).eq('post_id', postId);
  if (error) throw error;
  return count ?? 0;
}

export async function setPostSaved(client: Client, postId: string, userId: string, enabled: boolean): Promise<void> {
  if (enabled) {
    const { error } = await client.from('saved_posts').insert({ post_id: postId, user_id: userId });
    if (error && error.code !== '23505') throw error;
    return;
  }
  const { error } = await client.from('saved_posts').delete().eq('post_id', postId).eq('user_id', userId);
  if (error) throw error;
}

export async function addPostComment(client: Client, postId: string, userId: string, body: string, requestId: string = crypto.randomUUID()) {
  const text = body.trim();
  if (!text || text.length > 2000) throw new Error('Write a comment with up to 2,000 characters.');
  const { data: created, error } = await client.from('comments').insert({ id: requestId, post_id: postId, user_id: userId, body: text }).select('id,post_id,user_id,body,created_at').single();
  let comment = created as CommentRow | null;
  if (error?.code === '23505') {
    const { data: existing, error: lookupError } = await client.from('comments').select('id,post_id,user_id,body,created_at').eq('id', requestId).eq('post_id', postId).eq('user_id', userId).maybeSingle();
    if (lookupError) throw lookupError;
    if (!existing || existing.body !== text) throw idempotencyConflict('This comment request conflicts with an existing comment. Reload before submitting another.');
    comment = existing as CommentRow;
  } else if (error) throw error;
  if (!comment) throw new Error('The comment could not be confirmed. Retry the same comment.');
  const { data: profile, error: profileError } = await client.from('profiles').select('id,username,display_name').eq('id', userId).maybeSingle();
  const profileRow = profile as ProfileRow | null;
  return {
    id: comment.id,
    authorId: comment.user_id,
    // The comment is already persisted. A secondary profile read must not turn a
    // successful write into a retryable failure that can create a duplicate.
    author: !profileError && (profileRow?.display_name || profileRow?.username) || 'MOA member',
    text: comment.body,
    time: relativeTime(comment.created_at),
  };
}

function idempotencyConflict(message: string) {
  return Object.assign(new Error(message), { code: 'MOA_IDEMPOTENCY_CONFLICT' });
}

export async function toggleFollow(client: Client, followerId: string, followedId: string, enabled: boolean): Promise<'active' | 'pending' | null> {
  if (followerId === followedId) throw new Error('You cannot follow your own account.');
  const { data: existing, error: lookupError } = await client.from('follows')
    .select('status')
    .eq('follower_id', followerId)
    .eq('followed_id', followedId)
    .maybeSingle();
  if (lookupError) throw lookupError;
  const current = existing?.status === 'active' || existing?.status === 'pending' ? existing.status as 'active' | 'pending' : null;
  if (!enabled) {
    if (!current) return null;
    const { error } = await client.from('follows').delete().eq('follower_id', followerId).eq('followed_id', followedId);
    if (error) throw error;
    return null;
  }
  if (current) return current;
  const activeInsert = await client.from('follows').insert({ follower_id: followerId, followed_id: followedId, status: 'active' });
  if (!activeInsert.error) return 'active';
  if (activeInsert.error.code === '23505') {
    const { data, error } = await client.from('follows').select('status').eq('follower_id', followerId).eq('followed_id', followedId).maybeSingle();
    if (error) throw error;
    if (data?.status === 'active' || data?.status === 'pending') return data.status;
  }
  if (activeInsert.error.code !== '42501') throw activeInsert.error;
  const pendingInsert = await client.from('follows').insert({ follower_id: followerId, followed_id: followedId, status: 'pending' });
  if (pendingInsert.error?.code === '23505') {
    const { data, error } = await client.from('follows').select('status').eq('follower_id', followerId).eq('followed_id', followedId).maybeSingle();
    if (error) throw error;
    if (data?.status === 'active' || data?.status === 'pending') return data.status;
  }
  if (pendingInsert.error) throw pendingInsert.error;
  return 'pending';
}

function relativeTime(value: string): string {
  const elapsedSeconds = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 60 * 60 * 24 * 365], ['month', 60 * 60 * 24 * 30],
    ['week', 60 * 60 * 24 * 7], ['day', 60 * 60 * 24],
    ['hour', 60 * 60], ['minute', 60], ['second', 1],
  ];
  const formatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  for (const [unit, seconds] of units) {
    if (elapsedSeconds >= seconds || unit === 'second') return formatter.format(-Math.floor(elapsedSeconds / seconds), unit);
  }
  return 'Just now';
}

export async function formatFeedPost(
  client: Client,
  row: PostRow,
  currentUserId: string,
  profile: ProfileRow | undefined,
  mediaRows: MediaRow[],
  topicRows: TopicRow[],
  likeRows: LikeRow[],
  commentRows: CommentRow[],
  savedRows: SavedRow[],
  profileById: Map<string, ProfileRow>,
): Promise<FeedPost> {
  const media = await Promise.all(mediaRows
    .filter((item) => item.post_id === row.id)
    .sort((a, b) => a.position - b.position)
    .map(async (item) => {
      const { data } = await client.storage.from('moa-media').createSignedUrl(item.storage_path, 3600);
      return { ...item, url: data?.signedUrl ?? '' };
    }));
  const bodyParts = (row.body ?? '').split('\n');
  return {
    id: row.id,
    author: {
      id: row.user_id,
      name: profile?.display_name || profile?.username || 'MOA member',
      handle: `@${profile?.username || 'member'}`,
      avatarBg: 'bg-rose-100 text-rose-800',
      tags: [],
    },
    category: topicRows.find((item) => item.post_id === row.id)?.topic ?? 'All',
    title: bodyParts[0]?.slice(0, 100) || (media[0]?.media_type === 'video' ? 'MOA Short' : 'MOA post'),
    note: bodyParts.slice(1).join('\n') || row.body,
    imageUrl: media.find((item) => item.media_type === 'image')?.url ?? '',
    videoUrl: media.find((item) => item.media_type === 'video')?.url ?? '',
    mediaUrl: media[0]?.url ?? '',
    fallbackGradient: 'from-stone-700 to-neutral-800',
    linkText: '',
    linkUrl: '#',
    createdAt: relativeTime(row.created_at),
    likes: likeRows.filter((item) => item.post_id === row.id).length,
    isLiked: likeRows.some((item) => item.post_id === row.id && item.user_id === currentUserId),
    isSaved: savedRows.some((item) => item.post_id === row.id),
    isMine: row.user_id === currentUserId,
    comments: commentRows.filter((item) => item.post_id === row.id).map((item) => ({
      id: item.id,
      authorId: item.user_id,
      author: profileById.get(item.user_id)?.display_name || profileById.get(item.user_id)?.username || 'MOA member',
      text: item.body,
      time: relativeTime(item.created_at),
    })),
    _supabase: true,
  };
}

export async function loadFeedPosts(client: Client, currentUserId: string, options: { authorId?: string; savedOnly?: boolean; postIds?: string[] } = {}): Promise<FeedPost[]> {
  if (options.postIds && !options.postIds.length) return [];
  let savedPostIds: string[] | null = null;
  if (options.savedOnly) {
    const { data: savedRows, error: savedLookupError } = await client.from('saved_posts').select('post_id').eq('user_id', currentUserId);
    if (savedLookupError) throw savedLookupError;
    savedPostIds = (savedRows ?? []).map((item) => item.post_id);
    if (!savedPostIds.length) return [];
  }
  let postQuery = client.from('posts')
    .select('id,user_id,body,created_at')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(50);
  if (options.authorId) postQuery = postQuery.eq('user_id', options.authorId);
  if (savedPostIds) postQuery = postQuery.in('id', savedPostIds);
  if (options.postIds) postQuery = postQuery.in('id', options.postIds);
  const { data: rows, error } = await postQuery;
  if (error) throw error;

  const postRows = (rows ?? []) as PostRow[];
  const postIds = postRows.map((row) => row.id);
  if (!postIds.length) return [];

  const [{ data: media, error: mediaError }, { data: topics, error: topicError }, { data: likes, error: likesError }, { data: comments, error: commentsError }, { data: saved, error: savedError }] = await Promise.all([
    client.from('post_media').select('post_id,storage_path,media_type,position').in('post_id', postIds),
    client.from('post_topics').select('post_id,topic').in('post_id', postIds),
    client.from('likes').select('post_id,user_id').in('post_id', postIds),
    client.from('comments').select('id,post_id,user_id,body,created_at').in('post_id', postIds).order('created_at', { ascending: true }),
    client.from('saved_posts').select('post_id').eq('user_id', currentUserId).in('post_id', postIds),
  ]);
  const queryError = mediaError ?? topicError ?? likesError ?? commentsError ?? savedError;
  if (queryError) throw queryError;

  const mediaRows = (media ?? []) as MediaRow[];
  const topicRows = (topics ?? []) as TopicRow[];
  const likeRows = (likes ?? []) as LikeRow[];
  const commentRows = (comments ?? []) as CommentRow[];
  const savedRows = (saved ?? []) as SavedRow[];
  const userIds = [...new Set([...postRows.map((row) => row.user_id), ...commentRows.map((item) => item.user_id)])];
  const { data: profiles, error: profileError } = await client.from('profiles')
    .select('id,username,display_name')
    .in('id', userIds);
  if (profileError) throw profileError;
  const profileRows = (profiles ?? []) as ProfileRow[];
  const profileById = new Map(profileRows.map((profile) => [profile.id, profile]));

  return Promise.all(postRows.map((row) => formatFeedPost(
    client, row, currentUserId, profileById.get(row.user_id), mediaRows, topicRows,
    likeRows, commentRows, savedRows, profileById,
  )));
}

export async function loadFeedPage(client: Client, currentUserId: string, options: { cursor?: FeedCursor | null; authorId?: string; pageSize?: number } = {}): Promise<FeedPage> {
  const pageSize = Math.min(50, Math.max(1, Math.floor(options.pageSize ?? 20)));
  let query = client.from('posts').select('id,created_at').order('created_at', { ascending: false }).order('id', { ascending: false });
  if (options.authorId) query = query.eq('user_id', options.authorId);
  if (options.cursor) query = query.or(`created_at.lt.${options.cursor.createdAt},and(created_at.eq.${options.cursor.createdAt},id.lt.${options.cursor.id})`);
  const { data, error } = await query.limit(pageSize + 1);
  if (error) throw error;
  const rows = data ?? [];
  const pageRows = rows.slice(0, pageSize);
  const posts = pageRows.length ? await loadFeedPosts(client, currentUserId, { postIds: pageRows.map((row) => row.id) }) : [];
  const last = rows.length > pageSize ? pageRows[pageRows.length - 1] : null;
  return { posts, nextCursor: last ? { createdAt: last.created_at, id: last.id } : null };
}

const pendingPostMediaPrefix = 'moa:pending-post-media-cleanup:';

function pendingPostMediaKey(userId: string, postId: string) {
  return `${pendingPostMediaPrefix}${userId}:${postId}`;
}

function readPendingPostMediaPaths(userId: string, postId: string): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(pendingPostMediaKey(userId, postId)) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((path): path is string => typeof path === 'string' && path.startsWith(`${userId}/posts/`)) : [];
  } catch { return []; }
}

function persistPendingPostMediaPaths(userId: string, postId: string, paths: string[]) {
  try { window.localStorage.setItem(pendingPostMediaKey(userId, postId), JSON.stringify(paths)); }
  catch { throw new Error('Your browser could not save the media cleanup retry. Keep this page open and try again.'); }
}

function clearPendingPostMediaPaths(userId: string, postId: string) {
  try { window.localStorage.removeItem(pendingPostMediaKey(userId, postId)); } catch { /* A stale retry record is safe; all paths are owner-scoped. */ }
}

export async function deleteFeedPost(client: Client, postId: string, userId: string): Promise<{ mediaCleanupPending: boolean; cleanupRetryable: boolean }> {
  const { data: mediaRows, error: mediaError } = await client.from('post_media').select('storage_path').eq('post_id', postId).eq('user_id', userId);
  if (mediaError) throw mediaError;
  const paths = [...new Set([
    ...(mediaRows ?? []).map((row) => row.storage_path),
    ...readPendingPostMediaPaths(userId, postId),
  ].filter((path): path is string => typeof path === 'string' && path.startsWith(`${userId}/posts/`)))];
  if (paths.length) persistPendingPostMediaPaths(userId, postId, paths);
  const { error: deleteError } = await client.from('posts').delete().eq('id', postId).eq('user_id', userId).select('id').maybeSingle();
  if (deleteError) throw deleteError;
  // Retain media paths locally before deleting the row: a lost response or a
  // Storage outage must not discard the only retry handle after cascade delete.
  if (!paths.length) return { mediaCleanupPending: false, cleanupRetryable: false };
  const { data: removed, error: cleanupError } = await client.storage.from('moa-media').remove(paths);
  if (cleanupError) return { mediaCleanupPending: true, cleanupRetryable: true };
  const removedPaths = new Set((removed ?? []).map((file) => file.name));
  clearPendingPostMediaPaths(userId, postId);
  return { mediaCleanupPending: paths.some((path) => !removedPaths.has(path)), cleanupRetryable: false };
}

export async function loadFeedProfile(client: Client, userId: string): Promise<ProfileRow | null> {
  const { data, error } = await client.from('profiles').select('id,username,display_name').eq('id', userId).maybeSingle();
  if (error) throw error;
  return (data as ProfileRow | null) ?? null;
}


