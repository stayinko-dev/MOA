import type { getSupabaseClient } from '../../lib/supabase/client';
import { loadFeedPosts, toggleFollow, type FeedPost } from '../feed/feedApi';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
export type MemberProfile = {
  id: string;
  username: string;
  display_name: string;
  avatar_path: string | null;
  bio: string;
  country_code: string | null;
  city: string | null;
  interests: string[];
};
export type MemberProfileData = { profile: MemberProfile; avatarUrl: string; followStatus: 'active' | 'pending' | null; posts: FeedPost[] };

export async function loadMemberProfile(client: Client, viewerId: string, memberId: string): Promise<MemberProfileData | null> {
  if (viewerId === memberId) return null;
  const { data: row, error } = await client.from('profiles')
    .select('id,username,display_name,avatar_path,bio,country_code,city,interests,visibility')
    .eq('id', memberId).maybeSingle();
  if (error) throw error;
  if (!row) return null;

  const { data: relationship, error: relationshipError } = await client.from('follows')
    .select('status').eq('follower_id', viewerId).eq('followed_id', memberId).maybeSingle();
  if (relationshipError) throw relationshipError;
  const followStatus = (relationship?.status as 'active' | 'pending' | undefined) ?? null;
  if (row.visibility === 'private' || (row.visibility === 'followers' && followStatus !== 'active')) return null;

  const [posts, avatarResult] = await Promise.all([
    loadFeedPosts(client, viewerId, { authorId: memberId }),
    row.avatar_path ? client.storage.from('moa-media').createSignedUrl(row.avatar_path, 3600) : Promise.resolve({ data: null, error: null }),
  ]);
  if (avatarResult.error) throw avatarResult.error;
  const { visibility: _visibility, ...profile } = row;
  return { profile: profile as MemberProfile, avatarUrl: avatarResult.data?.signedUrl ?? '', followStatus, posts };
}

export function setMemberFollow(client: Client, viewerId: string, memberId: string, enabled: boolean) {
  return toggleFollow(client, viewerId, memberId, enabled);
}

export async function setMemberBlocked(client: Client, viewerId: string, memberId: string, enabled: boolean): Promise<void> {
  if (viewerId === memberId) throw new Error('You cannot block your own account.');
  if (enabled) {
    const { error } = await client.from('blocks').insert({ blocker_id: viewerId, blocked_id: memberId });
    if (error && error.code !== '23505') throw error;
    return;
  }
  const { error } = await client.from('blocks').delete().eq('blocker_id', viewerId).eq('blocked_id', memberId);
  if (error) throw error;
}
