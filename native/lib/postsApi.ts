import { supabase } from './supabase';
import { buildPostPayload, type PostVisibility } from './postValidation';
export type { PostVisibility } from './postValidation';

export async function publishPost(body: string, visibility: PostVisibility = 'public', language: 'en' | 'ko' = 'en') {
  if (!supabase) throw new Error('Connect Supabase to publish posts.');
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error('Sign in to publish a post.');
  const payload = buildPostPayload(user.id, body, visibility, language);
  const { data, error } = await supabase.from('posts').insert(payload).select('id').single();
  if (error) throw error;
  return data.id as string;
}
