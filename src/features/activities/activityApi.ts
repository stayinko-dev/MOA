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

export type JoinedCommunityActivity = {
  id: string;
  name: string;
  topic: string;
  role: 'host' | 'moderator' | 'member';
};

export type UpcomingEventActivity = {
  id: string;
  community_id: string;
  community_name: string;
  title: string;
  starts_at: string;
  timezone: string;
  location: string | null;
  rsvp_status: 'going' | 'waitlisted';
};

export async function loadJoinedCommunities(client: Client, userId: string): Promise<JoinedCommunityActivity[]> {
  const { data: memberships, error: membershipError } = await client.from('community_members')
    .select('community_id,role').eq('user_id', userId).eq('status', 'active')
    .order('created_at', { ascending: false }).limit(100);
  if (membershipError) throw membershipError;
  const rows = memberships ?? [];
  if (!rows.length) return [];

  const { data: communities, error } = await client.from('communities')
    .select('id,name,topic').in('id', rows.map((row) => row.community_id));
  if (error) throw error;
  const communityById = new Map((communities ?? []).map((community) => [community.id, community]));
  return rows.flatMap((membership) => {
    const community = communityById.get(membership.community_id);
    return community ? [{ ...community, role: membership.role as JoinedCommunityActivity['role'] }] : [];
  });
}

export async function loadUpcomingEvents(client: Client, userId: string): Promise<UpcomingEventActivity[]> {
  const { data: rsvps, error: rsvpError } = await client.from('event_rsvps')
    .select('event_id,status').eq('user_id', userId).in('status', ['going', 'waitlisted']).limit(100);
  if (rsvpError) throw rsvpError;
  const rsvpRows = rsvps ?? [];
  if (!rsvpRows.length) return [];

  const { data: events, error: eventError } = await client.from('community_events')
    .select('id,community_id,title,starts_at,timezone,location')
    .in('id', rsvpRows.map((rsvp) => rsvp.event_id)).gte('starts_at', new Date().toISOString())
    .order('starts_at', { ascending: true }).limit(100);
  if (eventError) throw eventError;
  const eventRows = events ?? [];
  if (!eventRows.length) return [];

  const { data: communities, error: communityError } = await client.from('communities')
    .select('id,name').in('id', [...new Set(eventRows.map((event) => event.community_id))]);
  if (communityError) throw communityError;
  const communityById = new Map((communities ?? []).map((community) => [community.id, community.name]));
  const statusByEventId = new Map(rsvpRows.map((rsvp) => [rsvp.event_id, rsvp.status as UpcomingEventActivity['rsvp_status']]));
  return eventRows.flatMap((event) => {
    const communityName = communityById.get(event.community_id);
    const rsvpStatus = statusByEventId.get(event.id);
    return communityName && rsvpStatus ? [{ ...event, community_name: communityName, rsvp_status: rsvpStatus }] : [];
  });
}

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
