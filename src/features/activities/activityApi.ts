import type { getSupabaseClient } from '../../lib/supabase/client';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
export type ActivityType = 'follow' | 'follow_request' | 'follow_accepted' | 'post_like' | 'post_comment' | 'community_join_request' | 'community_join_approved' | 'community_join_declined' | 'event_rsvp';
export type ActivityItem = {
  id: string;
  actor_id: string | null;
  actor_name: string;
  actor_username: string;
  notification_type: ActivityType;
  target_type: 'profile' | 'post' | 'community' | 'event';
  target_id: string;
  created_at: string;
  read_at: string | null;
};

export async function loadActivities(client: Client, userId: string): Promise<ActivityItem[]> {
  const { data: rows, error } = await client.from('notifications')
    .select('id,actor_id,notification_type,target_type,target_id,created_at,read_at')
    .eq('recipient_id', userId)
    .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(100);
  if (error) throw error;
  const actorIds = [...new Set((rows ?? []).map((row) => row.actor_id).filter((id): id is string => !!id))];
  const { data: profiles, error: profilesError } = actorIds.length
    ? await client.from('profiles').select('id,username,display_name').in('id', actorIds)
    : { data: [], error: null };
  if (profilesError) throw profilesError;
  const profileById = new Map((profiles ?? []).map((row) => [row.id, row]));
  return (rows ?? []).map((row) => {
    const profile = row.actor_id ? profileById.get(row.actor_id) : null;
    return {
      ...row,
      notification_type: row.notification_type as ActivityType,
      target_type: row.target_type as ActivityItem['target_type'],
      actor_name: profile?.display_name || profile?.username || 'A MOA member',
      actor_username: profile?.username || 'member',
    };
  });
}

export async function markActivityRead(client: Client, activityId: string, userId: string): Promise<void> {
  const { error } = await client.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', activityId).eq('recipient_id', userId).is('read_at', null);
  if (error) throw error;
}

export async function markAllActivitiesRead(client: Client, userId: string): Promise<void> {
  const { error } = await client.from('notifications').update({ read_at: new Date().toISOString() }).eq('recipient_id', userId).is('read_at', null);
  if (error) throw error;
}

export async function loadUnreadActivityCount(client: Client, userId: string): Promise<number> {
  const { count, error } = await client.from('notifications').select('id', { count: 'exact', head: true }).eq('recipient_id', userId).is('read_at', null);
  if (error) throw error;
  return count ?? 0;
}
