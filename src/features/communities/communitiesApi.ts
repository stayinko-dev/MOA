import type { getSupabaseClient } from '../../lib/supabase/client';
import { compressImageForUpload } from '../../lib/imageCompression';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
export type CommunityJoinPolicy = 'open' | 'approval' | 'invite';
export type CommunityInviteRequest = { requestId: string; token: string };
type CommunityRow = {
  id: string; created_by: string; name: string; description: string; topic: string; cover_path: string | null;
  visibility: 'public' | 'private'; join_policy: CommunityJoinPolicy; created_at: string;
};
type MembershipRow = { community_id: string; role: 'host' | 'moderator' | 'member'; status: 'pending' | 'active' | 'rejected' };
type PendingRequestRow = { community_id: string; user_id: string; status: 'pending' };
type ProfileRow = { id: string; username: string; display_name: string };

export type Community = CommunityRow & {
  cover_url: string;
  creator_name: string;
  membership: MembershipRow | null;
  pending_requests: { user_id: string; name: string; username: string }[];
};

export type CommunityDraft = {
  name: string;
  description: string;
  topic: string;
  visibility: 'public' | 'private';
  join_policy: CommunityJoinPolicy;
  cover?: File | null;
};

const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic']);

export async function loadCommunities(client: Client, userId: string, term = '', selectedTopic = 'All'): Promise<Community[]> {
  const columns = 'id,created_by,name,description,topic,cover_path,visibility,join_policy,created_at';
  const search = term.trim().replace(/[\\%_]/g, '\\$&');
  const queryFor = (field?: 'name' | 'description' | 'topic') => {
    let query = client.from('communities').select(columns).eq('status', 'active');
    if (selectedTopic !== 'All') query = query.eq('topic', selectedTopic);
    if (search && field) query = query.ilike(field, `%${search}%`);
    return query.order('created_at', { ascending: false }).limit(100);
  };
  let rows: CommunityRow[];
  if (search) {
    const results = await Promise.all([queryFor('name'), queryFor('description'), queryFor('topic')]);
    const queryError = results.find((result) => result.error)?.error;
    if (queryError) throw queryError;
    rows = [...new Map(results.flatMap((result) => (result.data ?? []) as CommunityRow[]).map((row) => [row.id, row])).values()];
  } else {
    const { data, error } = await queryFor();
    if (error) throw error;
    rows = (data ?? []) as CommunityRow[];
  }
  if (!rows.length) return [];
  const ids = rows.map((row) => row.id);
  const creatorIds = [...new Set(rows.map((row) => row.created_by))];
  const [{ data: members, error: memberError }, { data: profiles, error: profileError }] = await Promise.all([
    client.from('community_members').select('community_id,role,status').eq('user_id', userId).in('community_id', ids),
    client.from('profiles').select('id,username,display_name').in('id', creatorIds),
  ]);
  if (memberError || profileError) throw memberError ?? profileError;
  const membershipRows = (members ?? []) as MembershipRow[];
  const managerCommunityIds = membershipRows.filter((row) => row.status === 'active' && ['host', 'moderator'].includes(row.role)).map((row) => row.community_id);
  const { data: requests, error: requestsError } = managerCommunityIds.length
    ? await client.from('community_members').select('community_id,user_id,status').eq('status', 'pending').in('community_id', managerCommunityIds)
    : { data: [], error: null };
  if (requestsError) throw requestsError;
  const requestRows = (requests ?? []) as PendingRequestRow[];
  const { data: requesterProfiles, error: requesterProfileError } = requestRows.length
    ? await client.from('profiles').select('id,username,display_name').in('id', [...new Set(requestRows.map((row) => row.user_id))])
    : { data: [], error: null };
  if (requesterProfileError) throw requesterProfileError;
  const membershipById = new Map(membershipRows.map((row) => [row.community_id, row]));
  const profileById = new Map([...((profiles ?? []) as ProfileRow[]), ...((requesterProfiles ?? []) as ProfileRow[])].map((row) => [row.id, row]));
  return Promise.all(rows.map(async (row) => {
    const { data: signed } = row.cover_path
      ? await client.storage.from('moa-media').createSignedUrl(row.cover_path, 3600)
      : { data: null };
    const profile = profileById.get(row.created_by);
    return {
      ...row,
      cover_url: signed?.signedUrl ?? '',
      creator_name: profile?.display_name || profile?.username || 'MOA member',
      membership: membershipById.get(row.id) ?? null,
      pending_requests: requestRows.filter((request) => request.community_id === row.id).map((request) => {
        const requester = profileById.get(request.user_id);
        return { user_id: request.user_id, name: requester?.display_name || requester?.username || 'MOA member', username: requester?.username || 'member' };
      }),
    };
  }));
}

export async function createCommunity(client: Client, userId: string, draft: CommunityDraft, requestId: string): Promise<string> {
  const name = draft.name.trim();
  const description = draft.description.trim();
  const topic = draft.topic.trim();
  if (name.length < 2 || name.length > 80) throw new Error('Community names must be between 2 and 80 characters.');
  if (description.length > 500) throw new Error('Community descriptions can be up to 500 characters.');
  if (!topic || topic.length > 60) throw new Error('Choose a valid community topic.');
  const cover = draft.cover ?? null;
  if (cover && !imageTypes.has(cover.type)) throw new Error('Choose a JPEG, PNG, WebP, or HEIC cover image.');
  if (cover && cover.size > 10 * 1024 * 1024) throw new Error('Community cover images must be 10 MB or smaller.');

  const uploadCover = cover ? await compressImageForUpload(cover) : null;
  const communityId = requestId;
  const extension = uploadCover?.type === 'image/jpeg' ? 'jpg' : uploadCover?.type.split('/')[1] ?? '';
  const coverPath = cover ? `${userId}/communities/${communityId}/cover.${extension}` : null;
  const values = {
    id: communityId, created_by: userId, name, description, topic, visibility: draft.visibility,
    join_policy: draft.visibility === 'private' ? 'invite' : draft.join_policy, cover_path: coverPath,
  };
  const { error } = await client.from('communities').insert(values).select('id').single();
  if (error?.code === '23505') {
    const { data: existing, error: lookupError } = await client.from('communities').select('id,created_by,name,description,topic,visibility,join_policy,cover_path').eq('id', communityId).eq('created_by', userId).maybeSingle();
    if (lookupError) throw lookupError;
    const matches = existing && Object.entries(values).every(([key, value]) => (existing as Record<string, unknown>)[key] === value);
    if (!matches) {
      throw Object.assign(new Error('This creation request conflicts with an existing community. Reload communities before starting a new request.'), { code: 'MOA_IDEMPOTENCY_CONFLICT' });
    }
  } else if (error) {
    throw error;
  }
  if (uploadCover) {
    const { error: uploadError } = await client.storage.from('moa-media').upload(coverPath!, uploadCover, { contentType: uploadCover.type, upsert: true });
    if (uploadError) {
      throw Object.assign(new Error('The community was saved, but its cover upload failed. Retry this form to finish uploading the cover.'), { code: 'MOA_COMMUNITY_COVER_UPLOAD' });
    }
  }
  return communityId;
}

export async function joinCommunity(client: Client, communityId: string, userId: string, joinPolicy: CommunityJoinPolicy): Promise<'active' | 'pending'> {
  if (joinPolicy === 'invite') throw new Error('This community is invite-only. Ask a host for an invitation.');
  const status: MembershipRow['status'] = joinPolicy === 'open' ? 'active' : 'pending';
  const { error } = await client.from('community_members').insert({ community_id: communityId, user_id: userId, role: 'member', status });
  if (error?.code === '23505') {
    const { data: existing, error: lookupError } = await client.from('community_members').select('status').eq('community_id', communityId).eq('user_id', userId).maybeSingle();
    if (lookupError) throw lookupError;
    if (existing?.status === 'active' || existing?.status === 'pending') return existing.status;
    if (existing?.status === 'rejected') {
      const { error: rejoinError } = await client.from('community_members').update({ status }).eq('community_id', communityId).eq('user_id', userId).eq('status', 'rejected');
      if (rejoinError) throw rejoinError;
      return status;
    }
  }
  if (error) throw error;
  return status;
}

export async function leaveCommunity(client: Client, communityId: string, userId: string, role: MembershipRow['role']): Promise<void> {
  if (role === 'host') throw new Error('Transfer host ownership before leaving this community.');
  const { error } = await client.from('community_members').delete().eq('community_id', communityId).eq('user_id', userId);
  if (error) throw error;
}

export async function resolveCommunityRequest(client: Client, communityId: string, userId: string, status: 'active' | 'rejected'): Promise<void> {
  const { error } = await client.from('community_members').update({ status }).eq('community_id', communityId).eq('user_id', userId).eq('status', 'pending');
  if (error) throw error;
}

export async function createCommunityInvite(client: Client, communityId: string, request: CommunityInviteRequest): Promise<string> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(request.requestId)) throw new Error('This invitation request is not valid. Please try again.');
  if (!/^[a-f0-9]{64}$/.test(request.token)) throw new Error('This invitation token is not valid. Please try again.');
  const { data, error } = await client.rpc('create_community_invite', {
    target_community: communityId,
    request_key: request.requestId,
    invite_token: request.token,
  });
  if (error) throw error;
  if (data !== request.token) throw new Error('The invitation service did not return the same invitation link.');
  return data;
}

export async function redeemCommunityInvite(client: Client, token: string): Promise<string> {
  if (!/^[a-f0-9]{64}$/.test(token)) throw new Error('This invitation link is not valid.');
  const { data, error } = await client.rpc('redeem_community_invite', { invite_token: token });
  if (error) throw error;
  if (typeof data !== 'string') throw new Error('The invitation could not be accepted.');
  return data;
}
