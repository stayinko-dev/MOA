import { supabase } from './supabase';
import { buildCommentPayload } from './commentValidation';

export async function getPostComments(postId: string) {
  if (!supabase) throw new Error('Connect Supabase to load comments.');
  const { data, error } = await supabase.from('comments').select('id,user_id,body,created_at,profiles(username,display_name)').eq('post_id', postId).order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row: any) => { const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles; return { id: row.id, userId: row.user_id, body: row.body, createdAt: row.created_at, displayName: profile?.display_name || profile?.username || 'MOAFANS member', username: profile?.username || 'member' }; });
}

export async function publishComment(postId: string, body: string) {
  if (!supabase) throw new Error('Connect Supabase to comment.');
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error('Sign in to comment.');
  const { error } = await supabase.from('comments').insert(buildCommentPayload(user.id, postId, body));
  if (error) throw error;
}
