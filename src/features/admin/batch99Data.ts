import { getSupabaseClient } from '../../lib/supabase/client';
import type {
  B99AuditRow, B99ErrorRow, B99Probe, B99ReportRow, B99SanctionRow,
} from '../batch/batch99Tools';

/**
 * Batch unit 99 admin data: error records, audit log, report queue,
 * sanctions, blocks and per-table readability probes. Every source
 * fails soft to null so panels show "preparing" instead of a fake
 * zero when its migration is not applied yet.
 */

export type Batch99Data = {
  errors: B99ErrorRow[] | null;
  audit: B99AuditRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  blocks: number | null;
  probes: B99Probe[];
};

const PROBE_TABLES = [
  'profiles', 'posts', 'comments', 'reports', 'blocks', 'follows',
  'notifications', 'notification_preferences', 'communities',
  'community_posts', 'community_events', 'event_rsvps',
  'event_attendance', 'challenges', 'challenge_checkins',
  'conversations', 'messages', 'push_subscriptions', 'client_errors',
  'admin_audit_log', 'member_sanctions', 'payments',
];

type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

async function rows<T>(
  query: PromiseLike<{ data: any[] | null; error: unknown }>,
  map: (row: any) => T,
): Promise<T[] | null> {
  const { data, error } = await query;
  if (error) return null;
  return (data ?? []).map(map);
}

export async function loadBatch99Data(
  supabase: Supabase,
): Promise<Batch99Data> {
  const [errors, audit, reports, sanctions, blocks, probes] =
    await Promise.all([
      rows(supabase.from('client_errors')
        .select('id,kind,message,route,app_version,created_at')
        .order('created_at', { ascending: false }).limit(500),
      (r): B99ErrorRow => ({
        id: r.id, kind: r.kind ?? '', message: r.message ?? '',
        route: r.route ?? '', appVersion: r.app_version ?? '',
        createdAt: r.created_at,
      })),
      rows(supabase.from('admin_audit_log')
        .select('id,admin_id,action,target_type,target_id,created_at')
        .order('created_at', { ascending: false }).limit(500),
      (r): B99AuditRow => ({
        id: r.id, adminId: r.admin_id, action: r.action ?? '',
        targetType: r.target_type ?? '', targetId: r.target_id,
        createdAt: r.created_at,
      })),
      rows(supabase.from('reports')
        .select('id,target_type,target_id,reason,status,created_at')
        .order('created_at', { ascending: false }).limit(1000),
      (r): B99ReportRow => ({
        id: r.id, targetType: r.target_type ?? '',
        targetId: r.target_id, reason: r.reason ?? '',
        status: r.status ?? '', createdAt: r.created_at,
      })),
      rows(supabase.from('member_sanctions')
        .select('id,user_id,reason,created_at,suspended_until,revoked_at')
        .order('created_at', { ascending: false }).limit(500),
      (r): B99SanctionRow => ({
        id: r.id, userId: r.user_id, reason: r.reason ?? '',
        createdAt: r.created_at, suspendedUntil: r.suspended_until,
        revokedAt: r.revoked_at,
      })),
      (async () => {
        const { count, error } = await supabase.from('blocks')
          .select('blocker_id', { count: 'exact', head: true });
        return error ? null : count ?? null;
      })(),
      Promise.all(PROBE_TABLES.map(async (table): Promise<B99Probe> => {
        const { error } = await supabase.from(table)
          .select('*', { head: true, count: 'exact' }).limit(1);
        return { id: table, table, readable: !error };
      })),
    ]);
  return { errors, audit, reports, sanctions, blocks, probes };
}
