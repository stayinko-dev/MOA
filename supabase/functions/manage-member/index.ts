import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.119.2';

type AdminClient = SupabaseClient<any, 'public', any>;
const perPage = 50;
const banDuration = '876000h';
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8',
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function isSuspended(bannedUntil: string | null | undefined) {
  return !!bannedUntil && Date.parse(bannedUntil) > Date.now();
}

function remainingBanDuration(bannedUntil: string | null | undefined): string {
  if (!isSuspended(bannedUntil)) return 'none';
  const hours = Math.max(1, Math.ceil((Date.parse(bannedUntil!) - Date.now()) / 3_600_000));
  return `${hours}h`;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  const url = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceRoleKey) return json(503, { error: 'server_not_configured' });
  const accessToken = request.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) return json(401, { error: 'authentication_required' });

  let body: { operation?: string; page?: number; memberId?: string; status?: string };
  try { body = await request.json(); }
  catch { return json(400, { error: 'invalid_request' }); }
  const admin: AdminClient = createClient<any>(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: actorResult, error: actorError } = await admin.auth.getUser(accessToken);
  const actor = actorResult.user;
  if (actorError || !actor) return json(401, { error: 'authentication_required' });
  if (actor.app_metadata?.role !== 'admin') return json(403, { error: 'administrator_required' });

  if (body.operation === 'overview') {
    const [members, posts, openReports, hiddenPosts] = await Promise.all([
      admin.from('profiles').select('id', { count: 'exact', head: true }),
      admin.from('posts').select('id', { count: 'exact', head: true }),
      admin.from('reports').select('id', { count: 'exact', head: true }).in('status', ['open', 'reviewing']),
      admin.from('posts').select('id', { count: 'exact', head: true }).eq('moderation_status', 'hidden'),
    ]);
    const error = members.error ?? posts.error ?? openReports.error ?? hiddenPosts.error;
    if (error) {
      console.error('admin_overview_query_failed', { actorId: actor.id, code: error.code });
      return json(502, { error: 'admin_overview_failed' });
    }
    return json(200, { members: members.count ?? 0, posts: posts.count ?? 0, openReports: openReports.count ?? 0, hiddenPosts: hiddenPosts.count ?? 0, updatedAt: new Date().toISOString() });
  }

  if (body.operation === 'list') {
    const page = Number.isInteger(body.page) ? Math.max(1, Math.min(body.page!, 100_000)) : 1;
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) return json(502, { error: 'member_list_failed' });
    const users = (data.users ?? []).filter((user) => user.app_metadata?.role !== 'admin');
    const ids = users.map((user) => user.id);
    const { data: profiles, error: profilesError } = ids.length
      ? await admin.from('profiles').select('id,username,display_name,avatar_path,bio,created_at,visibility').in('id', ids)
      : { data: [], error: null };
    if (profilesError) return json(502, { error: 'member_profiles_failed' });
    const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
    return json(200, {
      members: users.map((user) => {
        const profile = profileById.get(user.id);
        return {
          id: user.id,
          email: user.email ?? '',
          username: profile?.username ?? user.user_metadata?.username ?? '',
          displayName: profile?.display_name ?? user.user_metadata?.display_name ?? user.email?.split('@')[0] ?? 'MOA member',
          bio: profile?.bio ?? '',
          avatarPath: profile?.avatar_path ?? null,
          visibility: profile?.visibility ?? 'public',
          createdAt: user.created_at,
          lastSignInAt: user.last_sign_in_at ?? null,
          status: isSuspended(user.banned_until) ? 'suspended' : 'active',
        };
      }),
      page,
      hasMore: data.nextPage !== null && data.nextPage !== undefined,
    });
  }

  if (body.operation !== 'set_status' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.memberId ?? '') || !['active', 'suspended'].includes(body.status ?? '')) {
    return json(400, { error: 'invalid_request' });
  }
  if (body.memberId === actor.id) return json(403, { error: 'cannot_suspend_self' });

  const { data: targetResult, error: targetError } = await admin.auth.admin.getUserById(body.memberId!);
  const target = targetResult.user;
  if (targetError || !target) return json(404, { error: 'member_not_found' });
  if (target.app_metadata?.role === 'admin') return json(403, { error: 'administrator_accounts_are_protected' });
  const previous = isSuspended(target.banned_until) ? 'suspended' : 'active';
  const next = body.status as 'active' | 'suspended';
  if (previous === next) return json(200, { memberId: target.id, status: next, unchanged: true });

  const { error: updateError } = await admin.auth.admin.updateUserById(target.id, {
    ban_duration: next === 'suspended' ? banDuration : 'none',
  });
  if (updateError) {
    console.error('admin_member_ban_failed', { actorId: actor.id, targetId: target.id, error: updateError.message });
    return json(502, { error: 'member_status_update_failed' });
  }

  const { error: auditError } = await admin.from('admin_audit_logs').insert({
    actor_id: actor.id,
    action: 'member_status_updated',
    subject_type: 'member',
    subject_id: target.id,
    previous_status: previous,
    new_status: next,
  });
  if (auditError) {
    const { error: rollbackError } = await admin.auth.admin.updateUserById(target.id, { ban_duration: remainingBanDuration(target.banned_until) });
    console.error('admin_member_audit_failed', { actorId: actor.id, targetId: target.id, rollbackFailed: !!rollbackError });
    return json(502, { error: rollbackError ? 'member_status_and_audit_failed' : 'member_status_audit_failed_rolled_back' });
  }
  return json(200, { memberId: target.id, status: next });
});

