import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.119.2';
import { collectReportedMediaPaths } from '../_shared/accountDeletion.ts';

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

async function listUserObjects(admin: AdminClient, prefix: string, depth = 0): Promise<string[]> {
  if (depth > 20) throw new Error('Storage folder nesting is too deep.');
  const paths: string[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await admin.storage.from('moa-media').list(prefix, { limit: 100, offset, sortBy: { column: 'name', order: 'asc' } });
    if (error) throw error;
    for (const item of data ?? []) {
      const child = `${prefix}/${item.name}`;
      if (item.id === null && item.metadata === null) paths.push(...await listUserObjects(admin, child, depth + 1));
      else paths.push(child);
    }
    if ((data?.length ?? 0) < 100) break;
  }
  return paths;
}

async function loadReportedEvidence(admin: AdminClient, userPrefix: string): Promise<Set<string>> {
  const snapshots: unknown[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await admin.from('reports').select('content_snapshot').range(offset, offset + 499);
    if (error) throw error;
    for (const report of data ?? []) snapshots.push(report.content_snapshot);
    if ((data?.length ?? 0) < 500) break;
  }
  return collectReportedMediaPaths(snapshots, userPrefix);
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceRoleKey) return json(503, { error: 'server_not_configured' });

  const authorization = request.headers.get('Authorization');
  const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) return json(401, { error: 'authentication_required' });

  let body: { confirmation?: string };
  try { body = await request.json(); }
  catch { return json(400, { error: 'invalid_request' }); }
  if (body.confirmation !== 'DELETE') return json(400, { error: 'confirmation_required' });

  const admin: AdminClient = createClient<any>(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: userResult, error: userError } = await admin.auth.getUser(accessToken);
  const user = userResult.user;
  if (userError || !user) return json(401, { error: 'authentication_required' });
  if (user.app_metadata?.role === 'admin') return json(403, { error: 'administrator_account_requires_admin_review' });

  try {
    const tokenPayload = accessToken.split('.')[1];
    const base64Payload = tokenPayload.replace(/-/g, '+').replace(/_/g, '/');
    const paddedPayload = base64Payload.padEnd(Math.ceil(base64Payload.length / 4) * 4, '=');
    const claims = JSON.parse(atob(paddedPayload));
    const authTime = Number(claims.auth_time);
    const age = Math.floor(Date.now() / 1000) - authTime;
    if (!Number.isFinite(authTime) || age < 0 || age > 15 * 60) return json(401, { error: 'recent_sign_in_required' });
  } catch {
    return json(401, { error: 'recent_sign_in_required' });
  }

  const { data: deletionReady, error: readinessError } = await admin.rpc('moa_account_deletion_ready');
  if (readinessError || deletionReady !== true) return json(503, { error: 'development_migrations_required' });

  try {
    const evidencePaths = await loadReportedEvidence(admin, user.id);
    const accountPaths = await listUserObjects(admin, user.id);
    const pathsToRemove = accountPaths.filter((path) => !evidencePaths.has(path));
    for (let index = 0; index < pathsToRemove.length; index += 100) {
      const { error } = await admin.storage.from('moa-media').remove(pathsToRemove.slice(index, index + 100));
      if (error) throw error;
    }
  } catch (error) {
    console.error('account_delete_storage_cleanup_failed', user.id, error);
    return json(502, { error: 'storage_cleanup_failed', message: 'Some account media could not be removed. Your account is still active; retry deletion later.' });
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) {
    console.error('account_delete_auth_failed', user.id, deleteError);
    return json(500, { error: 'account_delete_failed', message: 'Your account could not be deleted. Retry later or contact support.' });
  }

  return json(200, { deleted: true, preservedEvidenceMedia: true });
});
