import { supabase } from './supabase';
import { buildFollowPayload } from './followValidation';

export async function getMember(userId: string) {
  if (!supabase) throw new Error('Connect Supabase to view member profiles.');
  const { data, error } = await supabase.from('profiles').select('id,username,display_name,avatar_url,bio,region,language,interests').eq('id', userId).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('This member profile is not available.');
  const [{ count: followers, error: followersError }, { count: following, error: followingError }] = await Promise.all([
    supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('followed_id', userId),
    supabase.from('follows').select('followed_id', { count: 'exact', head: true }).eq('follower_id', userId),
  ]);
  if (followersError) throw followersError;
  if (followingError) throw followingError;
  const { data: { user } } = await supabase.auth.getUser();
  let isFollowing = false;
  if (user && user.id !== userId) {
    const { data: follow, error: followError } = await supabase.from('follows').select('follower_id').eq('follower_id', user.id).eq('followed_id', userId).maybeSingle();
    if (followError) throw followError;
    isFollowing = Boolean(follow);
  }
  const { data: posts, error: postsError } = await supabase.from('posts').select('id,body,created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(30);
  if (postsError) throw postsError;
  return { ...data, followers: followers ?? 0, following: following ?? 0, isFollowing, posts: posts ?? [] };
}

export async function toggleFollow(targetUserId: string, currentlyFollowing: boolean) {
  if (!supabase) throw new Error('Connect Supabase to follow members.');
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error('Sign in to follow members.');
  const payload = buildFollowPayload(user.id, targetUserId);
  const result = currentlyFollowing
    ? await supabase.from('follows').delete().eq('follower_id', payload.follower_id).eq('followed_id', payload.followed_id)
    : await supabase.from('follows').insert(payload);
  if (result.error) throw result.error;
}
