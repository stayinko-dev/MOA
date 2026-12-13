import { getSupabaseClient } from '../../lib/supabase/client';
import type { MyPost, ProfileVisibility } from '../profile/profileApi';

/**
 * Member profiles and following against public.profiles / public.follows.
 *
 * Schema (supabase/migrations/20261208_moa_mvp_core.sql):
 *   follows(follower_id, followed_id, status 'pending'|'active', created_at),
 *   primary key (follower_id, followed_id), follower_id <> followed_id.
 *
 * RLS:
 * - "profiles read": self always; 'public' profiles when no block exists in
 *   either direction; 'followers' profiles only for active followers.
 *   A null profile here therefore means private, followers-only (and I do
 *   not follow them yet), or a block in either direction. The client cannot
 *   tell which, so the UI shows one neutral unavailable state.
 * - "follows read": only rows where auth.uid() is the follower or the
 *   followed member. My own follower/following counts are exact, but
 *   another member's counts only ever include my own relation row (0 or 1)
 *   until that policy is relaxed. The count queries below are written so
 *   they become exact if the policy changes; see the PR notes.
 * - "follow as self": insert with auth.uid() = follower_id and status
 *   'active' for non-private profiles, 'pending' for private ones. The
 *   policy does not check blocks, so followMember checks my blocks first
 *   (a member who blocked me is already unreachable: "profiles read" hides
 *   their profile, so no follow button is ever shown for them).
 * - "unfollow as self": delete only where auth.uid() = follower_id.
 */

export type FollowStatus = 'none' | 'pending' | 'active';

export type MemberProfile = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  city: string;
  interests: string[];
  visibility: ProfileVisibility;
};

export type MemberProfileResult = {
  /** Null when RLS hides the profile (private / followers-only / blocked). */
  profile: MemberProfile | null;
  isMe: boolean;
  followStatus: FollowStatus;
  blockedByMe: boolean;
  followerCount: number;
  followingCount: number;
  posts: MyPost[];
  postsFailed: boolean;
};

type SupabaseLike = NonNullable<ReturnType<typeof getSupabaseClient>>;

const PROFILE_COLUMNS =
  'id,username,display_name,avatar_path,bio,city,interests,visibility';

async function signedUrl(supabase: SupabaseLike, path: string | null): Promise<string | null> {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  // moa-media is a private bucket; a signed URL is the read path.
  const { data } = await supabase.storage.from('moa-media').createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

async function requireUserId(supabase: SupabaseLike): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error('not-signed-in');
  return user.id;
}

/**
 * Active follower/following counts for one member. Exact for my own
 * profile; for other members "follows read" limits the visible rows to my
 * own relation, so the numbers undercount until the policy changes.
 */
export async function getFollowCounts(
  userId: string,
): Promise<{ followerCount: number; followingCount: number }> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const [followers, following] = await Promise.all([
    supabase.from('follows')
      .select('follower_id', { count: 'exact', head: true })
      .eq('followed_id', userId).eq('status', 'active'),
    supabase.from('follows')
      .select('followed_id', { count: 'exact', head: true })
      .eq('follower_id', userId).eq('status', 'active'),
  ]);
  if (followers.error) throw followers.error;
  if (following.error) throw following.error;
  return {
    followerCount: followers.count ?? 0,
    followingCount: following.count ?? 0,
  };
}

/** Ids I actively follow, for the following feed filter. */
export async function getMyFollowingIds(): Promise<string[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await requireUserId(supabase);
  const { data, error } = await supabase
    .from('follows')
    .select('followed_id')
    .eq('follower_id', myId)
    .eq('status', 'active');
  if (error) throw error;
  return (data ?? []).map((row: any) => row.followed_id as string);
}

async function getMemberPosts(supabase: SupabaseLike, userId: string): Promise<MyPost[]> {
  const { data, error } = await supabase
    .from('posts')
    .select('id,body,created_at,likes(user_id),comments(id),post_topics(topic),post_media(storage_path,media_type,position)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw error;
  return Promise.all((data ?? []).map(async (row: any): Promise<MyPost> => {
    const media = (Array.isArray(row.post_media) ? row.post_media : [])
      .filter((m: any) => m.media_type === 'image' && m.storage_path)
      .sort((a: any, b: any) => (a.position ?? 0) - (b.position ?? 0))
      .slice(0, 4);
    const imageUrls = (await Promise.all(
      media.map((m: any) => signedUrl(supabase, m.storage_path)),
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
    };
  }));
}

/**
 * Everything the member profile screen needs. Profile, my follow row, my
 * block state, and counts load together; posts load only when the profile
 * is visible, and a posts failure is reported separately so the profile
 * itself still renders.
 */
export async function getMemberProfile(userId: string): Promise<MemberProfileResult> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await requireUserId(supabase);
  const isMe = myId === userId;

  const [profileRes, followRes, blockRes, counts] = await Promise.all([
    supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle(),
    isMe
      ? Promise.resolve({ data: null, error: null })
      : supabase.from('follows').select('status')
        .eq('follower_id', myId).eq('followed_id', userId).maybeSingle(),
    isMe
      ? Promise.resolve({ data: null, error: null })
      : supabase.from('blocks').select('blocked_id')
        .eq('blocker_id', myId).eq('blocked_id', userId).maybeSingle(),
    getFollowCounts(userId),
  ]);
  if (profileRes.error) throw profileRes.error;
  if (followRes.error) throw followRes.error;
  if (blockRes.error) throw blockRes.error;

  const row: any = profileRes.data;
  const profile: MemberProfile | null = row
    ? {
      id: row.id,
      username: row.username ?? '',
      displayName: row.display_name ?? '',
      avatarUrl: await signedUrl(supabase, row.avatar_path ?? null),
      bio: row.bio ?? '',
      city: row.city ?? '',
      interests: Array.isArray(row.interests) ? row.interests.filter(Boolean) : [],
      visibility: ['public', 'followers', 'private'].includes(row.visibility)
        ? row.visibility
        : 'public',
    }
    : null;

  let posts: MyPost[] = [];
  let postsFailed = false;
  if (profile) {
    try {
      posts = await getMemberPosts(supabase, userId);
    } catch {
      postsFailed = true;
    }
  }

  const status = (followRes.data as any)?.status;
  return {
    profile,
    isMe,
    followStatus: status === 'active' || status === 'pending' ? status : 'none',
    blockedByMe: !!blockRes.data,
    followerCount: counts.followerCount,
    followingCount: counts.followingCount,
    posts,
    postsFailed,
  };
}

/**
 * Follow a member. Status follows the "follow as self" policy: 'pending'
 * for private profiles (a follow request), 'active' otherwise. Blocked
 * members cannot be followed: the policy does not check blocks, so the
 * client checks my blocks table first and throws 'blocked'.
 */
export async function followMember(
  userId: string,
  visibility: ProfileVisibility,
): Promise<FollowStatus> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await requireUserId(supabase);
  if (myId === userId) throw new Error('cannot-follow-self');

  const { data: block, error: blockError } = await supabase
    .from('blocks').select('blocked_id')
    .eq('blocker_id', myId).eq('blocked_id', userId).maybeSingle();
  if (blockError) throw blockError;
  if (block) throw new Error('blocked');

  const status: FollowStatus = visibility === 'private' ? 'pending' : 'active';
  const { error } = await supabase
    .from('follows')
    .insert({ follower_id: myId, followed_id: userId, status });
  // Already following (double tap / stale state) is the desired end state.
  if (error && error.code !== '23505') throw error;
  return status;
}

/** Unfollow, or cancel a pending follow request. RLS: "unfollow as self". */
export async function unfollowMember(userId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await requireUserId(supabase);
  const { error } = await supabase
    .from('follows')
    .delete()
    .eq('follower_id', myId)
    .eq('followed_id', userId);
  if (error) throw error;
}
