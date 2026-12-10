import type { getSupabaseClient } from '../../lib/supabase/client';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
type RequestId = ReturnType<Crypto['randomUUID']>;
type ProfileRow = { id: string; username: string; display_name: string };
export type RoomPost = { id: string; user_id: string; body: string; created_at: string; author: string; username: string };
export type RoomMember = { user_id: string; role: 'host' | 'moderator' | 'member'; name: string; username: string };
export type RoomEvent = { id: string; title: string; starts_at: string; timezone: string; location: string | null; capacity: number | null; going: number; waitlisted: number; my_status: 'going' | 'cancelled' | 'waitlisted' | null };
export type CommunityRoomData = {
  community: { id: string; name: string; description: string; topic: string; created_by: string };
  role: RoomMember['role'];
  posts: RoomPost[];
  members: RoomMember[];
  events: RoomEvent[];
};

export async function loadCommunityRoom(client: Client, communityId: string, userId: string): Promise<CommunityRoomData> {
  const { data: community, error: communityError } = await client.from('communities')
    .select('id,name,description,topic,created_by').eq('id', communityId).maybeSingle();
  if (communityError) throw communityError;
  if (!community) throw new Error('This community is unavailable or you do not have access.');
  const { data: membership, error: membershipError } = await client.from('community_members')
    .select('role,status').eq('community_id', communityId).eq('user_id', userId).maybeSingle();
  if (membershipError) throw membershipError;
  if (membership?.status !== 'active') throw new Error('Join this community to open its room.');

  const [postResult, eventResult, memberResult] = await Promise.all([
    client.from('community_posts').select('id,user_id,body,created_at').eq('community_id', communityId).order('created_at', { ascending: false }).limit(50),
    client.from('community_events').select('id,title,starts_at,timezone,location,capacity').eq('community_id', communityId).order('starts_at', { ascending: true }).limit(50),
    client.from('community_members').select('user_id,role').eq('community_id', communityId).eq('status', 'active').order('created_at', { ascending: true }).limit(100),
  ]);
  if (postResult.error || eventResult.error || memberResult.error) throw postResult.error ?? eventResult.error ?? memberResult.error;
  const postRows = postResult.data ?? [];
  const memberRows = memberResult.data ?? [];
  const eventRows = eventResult.data ?? [];
  const [postProfiles, memberProfiles, rsvpResult] = await Promise.all([
    postRows.length ? client.from('profiles').select('id,username,display_name').in('id', [...new Set(postRows.map((post) => post.user_id))]) : Promise.resolve({ data: [], error: null }),
    memberRows.length ? client.from('profiles').select('id,username,display_name').in('id', memberRows.map((member) => member.user_id)) : Promise.resolve({ data: [], error: null }),
    eventRows.length ? client.from('event_rsvps').select('event_id,user_id,status').in('event_id', eventRows.map((event) => event.id)) : Promise.resolve({ data: [], error: null }),
  ]);
  if (postProfiles.error || memberProfiles.error || rsvpResult.error) throw postProfiles.error ?? memberProfiles.error ?? rsvpResult.error;
  const profiles = new Map([...(postProfiles.data ?? []), ...(memberProfiles.data ?? [])].map((profile) => [profile.id, profile as ProfileRow]));
  const rsvps = rsvpResult.data ?? [];
  return {
    community,
    role: membership.role,
    posts: postRows.map((post) => {
      const author = profiles.get(post.user_id);
      return { ...post, author: author?.display_name || author?.username || 'MOA member', username: author?.username || 'member' };
    }),
    members: memberRows.map((member) => {
      const profile = profiles.get(member.user_id);
      return { ...member, name: profile?.display_name || profile?.username || 'MOA member', username: profile?.username || 'member' } as RoomMember;
    }),
    events: eventRows.map((event) => {
      const rows = rsvps.filter((item) => item.event_id === event.id);
      return {
        ...event,
        going: rows.filter((item) => item.status === 'going').length,
        waitlisted: rows.filter((item) => item.status === 'waitlisted').length,
        my_status: (rows.find((item) => item.user_id === userId)?.status as RoomEvent['my_status']) ?? null,
      };
    }),
  };
}

export async function createCommunityPost(client: Client, communityId: string, userId: string, body: string, idempotencyId: RequestId = crypto.randomUUID()): Promise<string> {
  const text = body.trim();
  if (!text || text.length > 5000) throw new Error('Write a room post with up to 5,000 characters.');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyId)) throw new Error('This post request is not valid. Please try again.');
  const { error } = await client.from('community_posts').insert({ id: idempotencyId, community_id: communityId, user_id: userId, body: text });
  if (!error) return idempotencyId;
  if (error.code !== '23505') throw error;
  const { data, error: lookupError } = await client.from('community_posts').select('id,community_id,user_id,body')
    .eq('id', idempotencyId).eq('community_id', communityId).eq('user_id', userId).maybeSingle();
  if (lookupError) throw lookupError;
  if (data?.id === idempotencyId && data.body === text) return idempotencyId;
  throw new Error('This post request could not be verified. Start a new post if the original content has changed.');
}

export async function createCommunityEvent(client: Client, communityId: string, userId: string, draft: { title: string; startsAt: string; location: string; capacity: number | null }, idempotencyId: RequestId = crypto.randomUUID()): Promise<string> {
  const title = draft.title.trim();
  const startsAt = new Date(draft.startsAt);
  if (title.length < 2 || title.length > 100) throw new Error('Event titles must be between 2 and 100 characters.');
  if (!Number.isFinite(startsAt.getTime()) || startsAt.getTime() <= Date.now()) throw new Error('Choose a future start time.');
  if (draft.capacity !== null && (!Number.isInteger(draft.capacity) || draft.capacity < 1 || draft.capacity > 10000)) throw new Error('Capacity must be between 1 and 10,000.');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyId)) throw new Error('This event request is not valid. Please try again.');
  const event = {
    id: idempotencyId, community_id: communityId, created_by: userId, title, starts_at: startsAt.toISOString(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', location: draft.location.trim() || null, capacity: draft.capacity,
  };
  const { error } = await client.from('community_events').insert(event);
  if (!error) return idempotencyId;
  if (error.code !== '23505') throw error;
  const { data, error: lookupError } = await client.from('community_events').select('id,community_id,created_by,title,starts_at,timezone,location,capacity')
    .eq('id', idempotencyId).eq('community_id', communityId).eq('created_by', userId).maybeSingle();
  if (lookupError) throw lookupError;
  if (data?.id === event.id && data.title === event.title && data.starts_at === event.starts_at && data.timezone === event.timezone && data.location === event.location && data.capacity === event.capacity) return idempotencyId;
  throw new Error('This event request could not be verified. Start a new event if its details have changed.');
}

export async function setCommunityEventRsvp(client: Client, eventId: string): Promise<'going' | 'waitlisted'> {
  const { data, error } = await client.rpc('set_community_event_rsvp', { target_event: eventId });
  if (error) throw error;
  if (data !== 'going' && data !== 'waitlisted') throw new Error('The RSVP service returned an invalid status.');
  return data;
}

export async function cancelCommunityEventRsvp(client: Client, eventId: string): Promise<void> {
  const { error } = await client.rpc('cancel_community_event_rsvp', { target_event: eventId });
  if (error) throw error;
}
