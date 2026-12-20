import { getSupabaseClient } from '../../lib/supabase/client';
import { normalizePrimaryInterest } from './profileUnit';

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
  /** Featured interest (20261215_profile_unit.sql); null until the
   * migration is applied or the member picks one. */
  primaryInterest: string | null;
  visibility: ProfileVisibility;
  /** Onboarding timestamps (20261215_onboarding_unit.sql); null until
   * the migration is applied or onboarding is finished/skipped. */
  onboardingCompletedAt: string | null;
  onboardingSkippedAt: string | null;
};

export type MyPost = {
  id: string;
  body: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  topics: string[];
  imageUrls: string[];
  /** Feed unit pin; null before 20261215_feed_unit.sql / unpinned. */
  pinnedAt: string | null;
};

type SupabaseLike = NonNullable<ReturnType<typeof getSupabaseClient>>;

const PROFILE_COLUMNS =
  'id,username,display_name,avatar_path,bio,city,language,interests,visibility';
const PROFILE_COLUMNS_ONBOARDING =
  `${PROFILE_COLUMNS},onboarding_completed_at,onboarding_skipped_at`;
const PROFILE_COLUMNS_FULL =
  `${PROFILE_COLUMNS_ONBOARDING},primary_interest`;

function isMissingOnboardingColumn(error: unknown): boolean {
  const e = error as { code?: string; message?: string } | null;
  return e?.code === '42703' || e?.code === 'PGRST204'
    || /onboarding_(completed|skipped)_at/.test(e?.message ?? '');
}

function isMissingPrimaryInterestColumn(error: unknown): boolean {
  const e = error as { code?: string; message?: string } | null;
  return e?.code === '42703' || e?.code === 'PGRST204'
    || /primary_interest/.test(e?.message ?? '');
}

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
    primaryInterest: normalizePrimaryInterest(
      row.primary_interest ?? null,
      Array.isArray(row.interests) ? row.interests.filter(Boolean) : [],
    ),
    visibility: ['public', 'followers', 'private'].includes(row.visibility)
      ? row.visibility
      : 'public',
    onboardingCompletedAt: row.onboarding_completed_at ?? null,
    onboardingSkippedAt: row.onboarding_skipped_at ?? null,
  };
}

async function requireUser(supabase: SupabaseLike) {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (user) return user;
  // A transient network failure (Safari "Load failed") must not strand a
  // signed-in member: the local session still identifies the account and
  // RLS remains the real authorization check on every write.
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user) return session.user;
  if (error) throw error;
  throw new Error('not-signed-in');
}

export async function getMyProfile(): Promise<MyProfile> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const user = await requireUser(supabase);

  let { data, error } = await supabase
    .from('profiles').select(PROFILE_COLUMNS_FULL).eq('id', user.id).maybeSingle();
  if (error && isMissingPrimaryInterestColumn(error)) {
    // Profile migration not applied yet: featured interest reads null.
    ({ data, error } = await supabase
      .from('profiles').select(PROFILE_COLUMNS_ONBOARDING).eq('id', user.id).maybeSingle());
  }
  if (error && isMissingOnboardingColumn(error)) {
    // Onboarding migration not applied yet: read the base columns.
    ({ data, error } = await supabase
      .from('profiles').select(PROFILE_COLUMNS).eq('id', user.id).maybeSingle());
  }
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
  /** Featured interest (20261215_profile_unit.sql); null until the
   * migration is applied or the member picks one. */
  primaryInterest: string | null;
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

  const interests = [...new Set(input.interests)].slice(0, 10);
  const base = {
    username,
    display_name: input.displayName.trim(),
    bio: input.bio.trim(),
    city: input.city.trim() || null,
    language: input.language,
    interests,
    visibility: input.visibility,
    updated_at: new Date().toISOString(),
  };
  let { data, error } = await supabase
    .from('profiles')
    .update({
      ...base,
      primary_interest: normalizePrimaryInterest(
        input.primaryInterest ?? null, interests),
    })
    .eq('id', user.id)
    .select(PROFILE_COLUMNS_FULL)
    .single();
  if (error && isMissingPrimaryInterestColumn(error)) {
    // Profile migration not applied yet: every other field still
    // saves; the featured pick reads back null and the screen says
    // it opens after the database update.
    ({ data, error } = await supabase
      .from('profiles')
      .update(base)
      .eq('id', user.id)
      .select(PROFILE_COLUMNS)
      .single());
  }
  if (error) {
    if (error.code === '23505') throw new Error('username-taken');
    throw error;
  }
  if (!data) throw new Error('profile-missing');
  return mapProfile(data, await signedAvatarUrl(supabase, data.avatar_path));
}

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

/**
 * Avatar file gate, checked before any upload starts so a rejected
 * file never touches storage and the current photo stays in place.
 * Returns the error key the screen localizes, or null when acceptable.
 */
export function validateAvatarFile(
  file: { type: string; size: number },
): 'avatar-not-image' | 'avatar-too-large' | null {
  if (!file.type.startsWith('image/')) return 'avatar-not-image';
  if (file.size > MAX_AVATAR_BYTES) return 'avatar-too-large';
  return null;
}

/**
 * Upload a profile photo to the private moa-media bucket under the user's
 * own folder, then point profiles.avatar_path at it. If the profile update
 * fails, the uploaded object is removed so storage does not leak orphans.
 */
export async function uploadAvatar(file: File): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const invalid = validateAvatarFile(file);
  if (invalid) throw new Error(invalid);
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
  // pinned_at exists only after the feed unit migration; retry
  // without it so my posts keep loading before it is applied.
  const runQuery = (select: string) => supabase
    .from('posts')
    .select(select)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(30);
  const baseSelect = 'id,body,created_at,likes(user_id),comments(id),post_topics(topic),post_media(storage_path,media_type,position)';
  let { data, error } = await runQuery(`${baseSelect},pinned_at`);
  if (error) ({ data, error } = await runQuery(baseSelect));
  if (error) throw error;

  return Promise.all((data ?? []).map(async (row: any): Promise<MyPost> => {
    const media = (Array.isArray(row.post_media) ? row.post_media : [])
      .filter((m: any) => m.media_type === 'image' && m.storage_path)
      .sort((a: any, b: any) => (a.position ?? 0) - (b.position ?? 0))
      .slice(0, 4);
    const imageUrls = (await Promise.all(
      media.map((m: any) => signedAvatarUrl(supabase, m.storage_path)),
    )).filter((url): url is string => !!url);
    return {
      id: row.id,
      body: row.body ?? '',
      createdAt: row.created_at,
      likeCount: Array.isArray(row.likes) ? row.likes.length : 0,
      commentCount: Array.isArray(row.comments) ? row.comments.length : 0,
      topics: (Array.isArray(row.post_topics) ? row.post_topics : [])
        .map((t: any) => t.topic).filter(Boolean),
      imageUrls,
      pinnedAt: row.pinned_at ?? null,
    };
  }));
}

/**
 * Finish (or skip) first-login onboarding. Interests/city always save;
 * the onboarding timestamps save once 20261215_onboarding_unit.sql is
 * applied. Before that, a skipped empty profile would re-show onboarding
 * on the next login, so the caller also remembers the skip locally.
 */
export async function completeOnboarding(input: {
  interests: string[];
  city: string;
  skipped: boolean;
}): Promise<MyProfile> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const user = await requireUser(supabase);
  const now = new Date().toISOString();
  const base = {
    interests: [...new Set(input.interests.map((t) => t.trim()).filter(Boolean))].slice(0, 10),
    city: input.city.trim().slice(0, 100) || null,
    updated_at: now,
  };
  const stamped = input.skipped
    ? { ...base, onboarding_skipped_at: now }
    : { ...base, onboarding_completed_at: now, onboarding_skipped_at: null };

  async function updateProfile(): Promise<{ data: any; error: any }> {
    let result = await supabase!
      .from('profiles').update(stamped).eq('id', user.id)
      .select(PROFILE_COLUMNS_ONBOARDING).maybeSingle();
    if (result.error && isMissingOnboardingColumn(result.error)) {
      // Onboarding migration not applied yet: interests/city still save.
      result = await supabase!
        .from('profiles').update(base).eq('id', user.id)
        .select(PROFILE_COLUMNS).maybeSingle();
    }
    return result;
  }

  let { data, error } = await updateProfile();
  if (!error && !data) {
    // Zero rows updated: the profile row is missing (pre-trigger account)
    // or RLS hid it. Try to create the row the signup trigger would have
    // made, then save once more instead of failing with a generic error.
    const meta = user.user_metadata ?? {};
    const raw = typeof meta.username === 'string' ? meta.username : '';
    const cleaned = raw.replace(/[^a-zA-Z0-9_.]/g, '').slice(0, 30);
    const username = cleaned.length >= 3 ? cleaned : `member_${user.id.slice(0, 8)}`;
    const displayName = typeof meta.display_name === 'string' ? meta.display_name : '';
    await supabase.from('profiles')
      .insert({ id: user.id, username, display_name: displayName });
    ({ data, error } = await updateProfile());
  }
  if (error) throw error;
  if (!data) throw new Error('profile-not-found');
  // Avatar signing must never turn a successful save into a failure.
  let avatarUrl: string | null = null;
  try { avatarUrl = await signedAvatarUrl(supabase, data.avatar_path); } catch { /* keep null */ }
  const profile = mapProfile(data, avatarUrl);
  // Reflect the stamp locally even pre-migration so this session moves on.
  if (input.skipped) profile.onboardingSkippedAt = profile.onboardingSkippedAt ?? now;
  else profile.onboardingCompletedAt = profile.onboardingCompletedAt ?? now;
  return profile;
}

export type FirstActivityState = {
  joinedMeetup: boolean;
  joinedGroup: boolean;
  wrotePost: boolean;
  joinedChallenge: boolean;
};

/**
 * First-connection checklist facts from the member's own rows. Each
 * table fails soft (missing table pre-migration reads as not done yet),
 * never as a fake completion.
 */
export async function getFirstActivity(): Promise<FirstActivityState> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const user = await requireUser(supabase);
  async function exists(
    table: string, column: string, filter?: (q: any) => any,
  ): Promise<boolean> {
    let query = supabase!.from(table).select(column).eq(column, user.id);
    if (filter) query = filter(query);
    const { data, error } = await query.limit(1);
    return !error && (data?.length ?? 0) > 0;
  }
  const [joinedMeetup, joinedGroup, wrotePost, joinedChallenge] = await Promise.all([
    exists('event_rsvps', 'user_id', (q) => q.eq('status', 'going')),
    // Active membership only: a pending request is not a connection yet.
    exists('community_members', 'user_id', (q) => q.eq('status', 'active')),
    exists('posts', 'user_id'),
    exists('challenge_participants', 'user_id'),
  ]);
  return { joinedMeetup, joinedGroup, wrotePost, joinedChallenge };
}

/**
 * Resolve a shared profile link (?member=<username>) to a member
 * id. Case-insensitive because usernames are unique on
 * lower(username). Returns null when no visible profile matches
 * (unknown username, or private/blocked under profiles RLS).
 */
export async function findMemberIdByUsername(
  username: string,
): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id')
    .ilike('username', username)
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return (data as { id: string }).id;
}
