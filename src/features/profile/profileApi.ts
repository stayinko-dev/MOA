import { getSupabaseClient } from '../../lib/supabase/client';

/**
 * My-profile read/write against public.profiles.
 *
 * Schema (supabase/migrations/20261208_moa_mvp_core.sql):
 *   id, username (3-30, [a-zA-Z0-9_.], unique lower(username)),
 *   display_name, avatar_path, bio, country_code, city,
 *   language ('en'|'ko'), interests text[] (<=10),
 *   visibility ('public'|'followers'|'private'), created_at, updated_at.
 *
 * RLS: "profiles read" (self always; public/followers per visibility),
 * "profile owner update" (auth.uid() = id). There is no INSERT policy;
 * rows come from the on_auth_user_created_moa signup trigger. Accounts
 * created before the trigger may lack a row, so we attempt creation and
 * surface 'profile-missing' if the live project rejects it.
 */

export type ProfileVisibility = 'public' | 'followers' | 'private';

export type MyProfile = {
  id: string;
  username: string;
  displayName: string;
  avatarPath: string | null;
  avatarUrl: string | null;
  bio: string;
  city: string;
  language: 'en' | 'ko';
  interests: string[];
  visibility: ProfileVisibility;
};

export type MyPost = {
  id: string;
  body: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  topics: string[];
  imageUrl: string | null;
};

type SupabaseLike = NonNullable<ReturnType<typeof getSupabaseClient>>;

const PROFILE_COLUMNS =
  'id,username,display_name,avatar_path,bio,city,language,interests,visibility';

async function signedAvatarUrl(supabase: SupabaseLike, path: string | null): Promise<string | null> {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  // moa-media is a private bucket; a signed URL is the read path.
  const { data } = await supabase.storage.from('moa-media').createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

function mapProfile(row: any, avatarUrl: string | null): MyProfile {
  return {
    id: row.id,
    username: row.username ?? '',
    displayName: row.display_name ?? '',
    avatarPath: row.avatar_path ?? null,
    avatarUrl,
    bio: row.bio ?? '',
    city: row.city ?? '',
    language: row.language === 'ko' ? 'ko' : 'en',
    interests: Array.isArray(row.interests) ? row.interests.filter(Boolean) : [],
    visibility: ['public', 'followers', 'private'].includes(row.visibility)
      ? row.visibility
      : 'public',
  };
}

async function requireUser(supabase: SupabaseLike) {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error('not-signed-in');
  return user;
}

export async function getMyProfile(): Promise<MyProfile> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const user = await requireUser(supabase);

  const { data, error } = await supabase
    .from('profiles').select(PROFILE_COLUMNS).eq('id', user.id).maybeSingle();
  if (error) throw error;
  if (data) return mapProfile(data, await signedAvatarUrl(supabase, data.avatar_path));

  // Pre-trigger account: try to create the row the trigger would have made.
  const meta = user.user_metadata ?? {};
  const raw = typeof meta.username === 'string' ? meta.username : '';
  const cleaned = raw.replace(/[^a-zA-Z0-9_.]/g, '').slice(0, 30);
  const username = cleaned.length >= 3 ? cleaned : `member_${user.id.slice(0, 8)}`;
  const displayName = typeof meta.display_name === 'string' ? meta.display_name : '';
  const { data: created, error: insertError } = await supabase
    .from('profiles')
    .insert({ id: user.id, username, display_name: displayName })
    .select(PROFILE_COLUMNS)
    .single();
  if (!insertError && created) return mapProfile(created, null);

  const { data: retry } = await supabase
    .from('profiles').select(PROFILE_COLUMNS).eq('id', user.id).maybeSingle();
  if (retry) return mapProfile(retry, await signedAvatarUrl(supabase, retry.avatar_path));
  throw new Error('profile-missing');
}

/**
 * Best-effort availability check. "profiles read" hides private profiles,
 * so a taken private username can look free here; the unique index on
 * lower(username) is the real guard and updateProfile maps its 23505.
 */
export async function isUsernameTaken(username: string, myId: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('profiles').select('id').ilike('username', username).neq('id', myId).limit(1);
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}

export async function updateMyProfile(input: {
  username: string;
  displayName: string;
  bio: string;
  city: string;
  language: 'en' | 'ko';
  interests: string[];
  visibility: ProfileVisibility;
}): Promise<MyProfile> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const user = await requireUser(supabase);

  const username = input.username.trim();
  if (!/^[a-zA-Z0-9_.]{3,30}$/.test(username)) throw new Error('username-invalid');
  if (await isUsernameTaken(username, user.id)) {
    throw new Error('username-taken');
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({
      username,
      display_name: input.displayName.trim(),
      bio: input.bio.trim(),
      city: input.city.trim() || null,
      language: input.language,
      interests: [...new Set(input.interests)].slice(0, 10),
      visibility: input.visibility,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id)
    .select(PROFILE_COLUMNS)
    .single();
  if (error) {
    if (error.code === '23505') throw new Error('username-taken');
    throw error;
  }
  return mapProfile(data, await signedAvatarUrl(supabase, data.avatar_path));
}

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

/**
 * Upload a profile photo to the private moa-media bucket under the user's
 * own folder, then point profiles.avatar_path at it. If the profile update
 * fails, the uploaded object is removed so storage does not leak orphans.
 */
export async function uploadAvatar(file: File): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  if (!file.type.startsWith('image/')) throw new Error('avatar-not-image');
  if (file.size > MAX_AVATAR_BYTES) throw new Error('avatar-too-large');
  const user = await requireUser(supabase);

  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const path = `${user.id}/avatar-${Date.now()}.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from('moa-media')
    .upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) throw uploadError;

  const { error: updateError } = await supabase
    .from('profiles')
    .update({ avatar_path: path, updated_at: new Date().toISOString() })
    .eq('id', user.id);
  if (updateError) {
    await supabase.storage.from('moa-media').remove([path]);
    throw updateError;
  }
  return signedAvatarUrl(supabase, path);
}

export async function getMyPosts(): Promise<MyPost[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const user = await requireUser(supabase);
  const { data, error } = await supabase
    .from('posts')
    .select('id,body,created_at,likes(user_id),comments(id),post_topics(topic),post_media(storage_path,media_type,position)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw error;

  return Promise.all((data ?? []).map(async (row: any): Promise<MyPost> => {
    const media = (Array.isArray(row.post_media) ? row.post_media : [])
      .filter((m: any) => m.media_type === 'image')
      .sort((a: any, b: any) => (a.position ?? 0) - (b.position ?? 0))[0];
    let imageUrl: string | null = null;
    if (media?.storage_path) {
      imageUrl = /^https?:\/\//.test(media.storage_path)
        ? media.storage_path
        : await signedAvatarUrl(supabase, media.storage_path);
    }
    return {
      id: row.id,
      body: row.body ?? '',
      createdAt: row.created_at,
      likeCount: Array.isArray(row.likes) ? row.likes.length : 0,
      commentCount: Array.isArray(row.comments) ? row.comments.length : 0,
      topics: (Array.isArray(row.post_topics) ? row.post_topics : [])
        .map((t: any) => t.topic).filter(Boolean),
      imageUrl,
    };
  }));
}
