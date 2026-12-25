import { getSupabaseClient } from '../../lib/supabase/client';
import { getMyFollowingIds } from '../follow/followApi';
import { listBlockedIds } from '../safety/safetyApi';
import { getMeetups } from '../meetups/meetupsApi';
import { getChallenges } from '../challenges/challengesApi';
import {
  buildMySchedule, recommendMembers,
  type MemberRecommendation, type MyCommentRow, type ScheduleItem,
} from './batchTools';

/**
 * Batch unit 1 data reads. Existing schema only: my comments from
 * `comments` (own rows), member suggestions from readable
 * `profiles` + recent `posts` activity, my schedule from the
 * meetup/challenge lists the app already loads.
 */

async function requireMyId(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const myId = data.session?.user.id;
  if (!myId) throw new Error('not-signed-in');
  return myId;
}

/** My comments across posts, newest first. */
export async function getMyComments(): Promise<MyCommentRow[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await requireMyId(supabase);
  const { data, error } = await supabase
    .from('comments')
    .select('id,post_id,parent_id,body,created_at,posts(body)')
    .eq('user_id', myId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []).map((row: any): MyCommentRow => {
    const post = Array.isArray(row.posts) ? row.posts[0] : row.posts;
    return {
      id: row.id,
      postId: row.post_id,
      parentId: row.parent_id ?? null,
      body: row.body ?? '',
      createdAt: row.created_at,
      postBody: post?.body ?? '',
    };
  });
}

/**
 * Members to follow, from profiles RLS lets me read. Activity is a
 * real recent-post count from the last 30 days (capped window);
 * ranking and reasons live in recommendMembers.
 */
export async function getMemberRecommendations(): Promise<MemberRecommendation[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await requireMyId(supabase);
  const [mine, profiles, followingIds, blockedIds] = await Promise.all([
    supabase.from('profiles').select('interests,city').eq('id', myId).maybeSingle(),
    supabase.from('profiles')
      .select('id,username,display_name,city,interests,visibility')
      .neq('id', myId)
      .limit(200),
    getMyFollowingIds().catch(() => [] as string[]),
    listBlockedIds(),
  ]);
  if (profiles.error) throw profiles.error;
  const candidates = (profiles.data ?? []).map((row: any) => ({
    id: row.id as string,
    username: row.username ?? 'member',
    displayName: row.display_name || row.username || 'MOAFANS member',
    city: row.city ?? '',
    interests: Array.isArray(row.interests) ? row.interests.filter(Boolean) : [],
    visibility: (row.visibility ?? 'public') as 'public' | 'followers' | 'private',
    recentPosts: 0,
  }));
  if (candidates.length > 0) {
    const since = new Date(Date.now() - 30 * 24 * 3600_000).toISOString();
    const { data: posts } = await supabase
      .from('posts')
      .select('user_id')
      .in('user_id', candidates.map((c) => c.id))
      .gte('created_at', since)
      .limit(1000);
    const counts = new Map<string, number>();
    for (const row of posts ?? []) {
      counts.set(row.user_id, (counts.get(row.user_id) ?? 0) + 1);
    }
    for (const candidate of candidates) {
      candidate.recentPosts = counts.get(candidate.id) ?? 0;
    }
  }
  return recommendMembers(
    candidates,
    {
      id: myId,
      interests: Array.isArray(mine.data?.interests)
        ? mine.data.interests.filter(Boolean) : [],
      city: mine.data?.city ?? '',
    },
    new Set([...followingIds, ...blockedIds]),
  );
}

/** My upcoming meetups + joined challenges as one schedule. */
export async function getMySchedule(): Promise<ScheduleItem[]> {
  const [meetups, challenges] = await Promise.all([
    getMeetups(),
    getChallenges(),
  ]);
  return buildMySchedule(meetups.meetups, challenges.challenges);
}
