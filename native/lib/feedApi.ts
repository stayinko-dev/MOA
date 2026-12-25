import { supabase } from './supabase';

export type FeedPost = { id: string; userId: string; displayName: string; username: string; body: string; createdAt: string; likeCount: number; commentCount: number; likedByMe: boolean };
export async function getHomeFeed(userId: string | null): Promise<FeedPost[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('posts').select('id,user_id,body,created_at,profiles(username,display_name),likes(user_id),comments(id)').order('created_at', { ascending: false }).limit(30);
  if (error) throw error;
  return (data ?? []).map((row: any) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    const likes = Array.isArray(row.likes) ? row.likes : [];
    const comments = Array.isArray(row.comments) ? row.comments : [];
    return { id: row.id, userId: row.user_id, displayName: profile?.display_name || profile?.username || 'MOAFANS member', username: profile?.username || 'member', body: row.body, createdAt: row.created_at, likeCount: likes.length, commentCount: comments.length, likedByMe: Boolean(userId && likes.some((like: { user_id: string }) => like.user_id === userId)) };
  });
}

export async function togglePostLike(postId: string, liked: boolean) {
  if (!supabase) throw new Error('Connect Supabase to like posts.');
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error('Sign in to like posts.');
  const result = liked
    ? await supabase.from('likes').delete().eq('post_id', postId).eq('user_id', user.id)
    : await supabase.from('likes').insert({ post_id: postId, user_id: user.id });
  if (result.error) throw result.error;
}
