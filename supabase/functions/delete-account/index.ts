// MOAFANS account deletion (Supabase Edge Function).
//
// Deletes the account of whoever the caller's JWT belongs to. There is no
// user-id parameter, so one member can never delete another. Deploy with:
//
//   supabase functions deploy delete-account --project-ref <project-ref>
//
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected by the platform;
// no extra secrets are needed. Keep JWT verification on (the default) —
// the handler also resolves the token itself before doing anything.
//
// What deletion covers, and in which order:
//   1. Storage objects in the private `moa-media` bucket. These do NOT
//      cascade from the database, so they are removed first, while the
//      rows that reference them still exist. If this step fails the
//      account is left untouched and the member can retry.
//   2. Report snapshots about the member's content are emptied. Report
//      rows others filed are kept (reason/status only) for safety review;
//      they no longer contain the content or link to a profile. Reports
//      the member filed are deleted by cascade in step 4.
//   3. Notifications rows, if that table exists yet (PR #25). Ignored
//      when the table is absent; its FK cascade covers it either way.
//   4. The auth user. `profiles.id` references auth.users ON DELETE
//      CASCADE, and every member table references profiles ON DELETE
//      CASCADE (posts, post_media, post_topics, comments, likes,
//      saved_posts, reposts, follows, blocks, community_members,
//      community_posts, event_rsvps, reports as reporter), as do
//      communities and community_events the member created — deleting a
//      community creator deletes that community and its contents. So no
//      migration is needed for the database side.
//
// Every step is idempotent: removing missing storage objects, emptying
// already-empty snapshots, and deleting an already-deleted auth user all
// succeed, so a retry after a partial failure converges.

import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';

const BUCKET = 'moa-media';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function chunks<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) result.push(items.slice(i, i + size));
  return result;
}

/** All values of one column for rows owned by the user, paged past 1000. */
async function ownedValues(
  admin: SupabaseClient,
  table: string,
  column: string,
  ownerColumn: string,
  userId: string,
): Promise<string[]> {
  const values: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin
      .from(table)
      .select(column)
      .eq(ownerColumn, userId)
      .range(from, from + 999);
    if (error) throw new Error(`${table} lookup failed: ${error.message}`);
    for (const row of data ?? []) {
      const value = (row as Record<string, unknown>)[column];
      if (typeof value === 'string' && value) values.push(value);
    }
    if (!data || data.length < 1000) return values;
  }
}

/**
 * Every object under the user's storage folder (`<uid>/avatar-*`,
 * `<uid>/posts/*`), including orphans no row points at any more.
 */
async function listUserObjects(
  admin: SupabaseClient,
  prefix: string,
): Promise<string[]> {
  const paths: string[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await admin.storage
      .from(BUCKET)
      .list(prefix, { limit: 100, offset });
    if (error) throw new Error(`storage list failed: ${error.message}`);
    for (const entry of data ?? []) {
      const path = `${prefix}/${entry.name}`;
      // Folders come back with a null id; files have one.
      if (!entry.id) paths.push(...await listUserObjects(admin, path));
      else paths.push(path);
    }
    if (!data || data.length < 100) return paths;
  }
}

async function scrubReportSnapshots(
  admin: SupabaseClient,
  targetType: string,
  targetIds: string[],
): Promise<void> {
  for (const batch of chunks(targetIds, 200)) {
    const { error } = await admin
      .from('reports')
      .update({ content_snapshot: {} })
      .eq('target_type', targetType)
      .in('target_id', batch);
    if (error) throw new Error(`report scrub failed: ${error.message}`);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method-not-allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceRoleKey) return json({ error: 'server-not-configured' }, 500);

  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'unauthorized' }, 401);

  const body = await req.json().catch(() => null) as { confirm?: unknown } | null;
  if (body?.confirm !== 'DELETE') return json({ error: 'confirmation-required' }, 400);

  const admin = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // The JWT is the identity: only its owner can be deleted.
  const { data: { user }, error: userError } = await admin.auth.getUser(token);
  if (userError || !user) return json({ error: 'unauthorized' }, 401);
  const userId = user.id;

  try {
    // 1. Storage: DB-referenced paths plus everything under <uid>/.
    const [avatarPaths, mediaPaths, coverPaths, folderPaths, postIds, commentIds] =
      await Promise.all([
        ownedValues(admin, 'profiles', 'avatar_path', 'id', userId),
        ownedValues(admin, 'post_media', 'storage_path', 'user_id', userId),
        ownedValues(admin, 'communities', 'cover_path', 'created_by', userId),
        listUserObjects(admin, userId),
        ownedValues(admin, 'posts', 'id', 'user_id', userId),
        ownedValues(admin, 'comments', 'id', 'user_id', userId),
      ]);
    const objectPaths = [...new Set(
      [...avatarPaths, ...mediaPaths, ...coverPaths, ...folderPaths]
        .filter((path) => !/^https?:\/\//.test(path)),
    )];
    for (const batch of chunks(objectPaths, 100)) {
      const { error } = await admin.storage.from(BUCKET).remove(batch);
      if (error) return json({ error: 'storage-cleanup-failed' }, 500);
    }

    // 2. Empty snapshots in reports about this member or their content.
    await scrubReportSnapshots(admin, 'profile', [userId]);
    await scrubReportSnapshots(admin, 'post', postIds);
    await scrubReportSnapshots(admin, 'comment', commentIds);

    // 3. Notifications (table arrives with PR #25; absence is fine).
    for (const column of ['user_id', 'actor_id']) {
      const { error } = await admin.from('notifications').delete().eq(column, userId);
      if (error && error.code !== 'PGRST205' && error.code !== '42P01') {
        console.error(`notifications cleanup (${column}): ${error.message}`);
      }
    }

    // 4. Auth user; the database cascades from here.
    const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
    if (deleteError) {
      const alreadyGone = deleteError.status === 404
        || /not found/i.test(deleteError.message);
      if (!alreadyGone) {
        console.error(`deleteUser failed: ${deleteError.message}`);
        return json({ error: 'delete-failed' }, 500);
      }
    }

    return json({ deleted: true });
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return json({ error: 'delete-failed' }, 500);
  }
});
