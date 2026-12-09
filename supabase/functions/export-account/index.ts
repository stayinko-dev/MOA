import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.119.2';

type AdminClient = SupabaseClient<any, 'public', any>;
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8',
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function hasRecentSignIn(token: string): boolean {
  try {
    const tokenPayload = token.split('.')[1];
    const base64Payload = tokenPayload.replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(atob(base64Payload.padEnd(Math.ceil(base64Payload.length / 4) * 4, '=')));
    const authTime = Number(claims.auth_time);
    const age = Math.floor(Date.now() / 1000) - authTime;
    return Number.isFinite(authTime) && age >= 0 && age <= 15 * 60;
  } catch { return false; }
}

async function allOwnedRows(admin: AdminClient, table: string, ownerColumn: string, userId: string, columns = '*'): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await (admin.from(table) as any).select(columns).eq(ownerColumn, userId).range(offset, offset + 499);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < 500) return rows;
  }
}

async function linkedRows(admin: AdminClient, table: string, columnA: string, columnB: string, userId: string): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await (admin.from(table) as any).select('*').or(`${columnA}.eq.${userId},${columnB}.eq.${userId}`).range(offset, offset + 499);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < 500) return rows;
  }
}

async function rowsForPosts(admin: AdminClient, table: string, postIds: string[]): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  for (let index = 0; index < postIds.length; index += 100) {
    const ids = postIds.slice(index, index + 100);
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await (admin.from(table) as any).select('*').in('post_id', ids).range(offset, offset + 499);
      if (error) throw error;
      rows.push(...(data ?? []));
      if ((data?.length ?? 0) < 500) break;
    }
  }
  return rows;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' });
  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceRoleKey) return json(503, { error: 'server_not_configured' });

  const accessToken = request.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) return json(401, { error: 'authentication_required' });
  const admin: AdminClient = createClient<any>(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.auth.getUser(accessToken);
  if (error || !data.user) return json(401, { error: 'authentication_required' });
  if (!hasRecentSignIn(accessToken)) return json(401, { error: 'recent_sign_in_required' });

  try {
    const userId = data.user.id;
    const [profileResult, posts, comments, likes, savedPosts, reposts, follows, blocks, communities, memberships, communityPosts, events, rsvps, notifications, reports, authoredMedia] = await Promise.all([
      admin.from('profiles').select('*').eq('id', userId).maybeSingle(),
      allOwnedRows(admin, 'posts', 'user_id', userId),
      allOwnedRows(admin, 'comments', 'user_id', userId),
      allOwnedRows(admin, 'likes', 'user_id', userId),
      allOwnedRows(admin, 'saved_posts', 'user_id', userId),
      allOwnedRows(admin, 'reposts', 'user_id', userId),
      linkedRows(admin, 'follows', 'follower_id', 'followed_id', userId),
      linkedRows(admin, 'blocks', 'blocker_id', 'blocked_id', userId),
      allOwnedRows(admin, 'communities', 'created_by', userId),
      allOwnedRows(admin, 'community_members', 'user_id', userId),
      allOwnedRows(admin, 'community_posts', 'user_id', userId),
      allOwnedRows(admin, 'community_events', 'created_by', userId),
      allOwnedRows(admin, 'event_rsvps', 'user_id', userId),
      allOwnedRows(admin, 'notifications', 'recipient_id', userId),
      allOwnedRows(admin, 'reports', 'reporter_id', userId, 'id,target_type,target_id,reason,status,created_at'),
      allOwnedRows(admin, 'post_media', 'user_id', userId),
    ]);
    if (profileResult.error) throw profileResult.error;
    const postIds = posts.map((post) => String(post.id));
    const postTopics = await rowsForPosts(admin, 'post_topics', postIds);
    const communitiesCreated = communities as Record<string, unknown>[];
    const paths = new Map<string, string>();
    for (const media of authoredMedia) if (typeof media.storage_path === 'string') paths.set(media.storage_path, String(media.media_type ?? 'file'));
    const avatarPath = profileResult.data?.avatar_path;
    if (typeof avatarPath === 'string') paths.set(avatarPath, 'image');
    for (const community of communitiesCreated) if (typeof community.cover_path === 'string') paths.set(community.cover_path, 'image');
    const mediaDownloads = await Promise.all([...paths].map(async ([storagePath, mediaType]) => {
      const { data: signed, error: signedError } = await admin.storage.from('moa-media').createSignedUrl(storagePath, 86400);
      if (signedError) throw signedError;
      return { storage_path: storagePath, media_type: mediaType, signed_url: signed.signedUrl };
    }));

    return json(200, {
      exported_at: new Date().toISOString(),
      user: { id: userId, email: data.user.email ?? null, created_at: data.user.created_at ?? null },
      account: {
        profile: profileResult.data,
        posts,
        post_topics: postTopics,
        post_media: authoredMedia,
        comments,
        likes,
        saved_posts: savedPosts,
        reposts,
        follows,
        blocks,
        communities,
        community_members: memberships,
        community_posts: communityPosts,
        community_events: events,
        event_rsvps: rsvps,
        notifications,
        reports,
      },
      media_downloads: mediaDownloads,
    });
  } catch (cause) {
    console.error('account_export_failed', data.user.id, cause);
    return json(500, { error: 'account_export_failed', message: 'Your account data could not be exported. Retry later or contact support.' });
  }
});
