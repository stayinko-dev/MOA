import { getSupabaseClient } from '../../lib/supabase/client';
import type { B125Input } from '../batch/batch125Tools';
import { loadBatch124Data } from './batch124Data';

/** Batch unit 125 admin data: batch 124 rows plus audit/error/
 *  report/sanction/message/media totals and 90-day-old counts and
 *  archived groups. Counts only; unreadable stays null. */
export type Batch125Data = B125Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

async function countRows(
  supabase: Supabase, table: string,
  filter?: (query: any) => any,
  column = 'id',
): Promise<number | null> {
  let query = supabase.from(table)
    .select(column, { count: 'exact', head: true });
  if (filter) query = filter(query);
  const { count, error } = await query;
  return error ? null : count ?? null;
}

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString();

export async function loadBatch125Data(
  supabase: Supabase,
): Promise<Batch125Data> {
  const old90 = (q: any) => q.lt('created_at', daysAgo(90));
  const [base, auditTotal, auditOld90, errorsTotal, errorsOld90,
    reportsOld90, sanctionsTotal, sanctionsOld90, messagesOld90,
    mediaTotal, mediaOld90, archivedGroups] = await Promise.all([
    loadBatch124Data(supabase),
    countRows(supabase, 'admin_audit_log'),
    countRows(supabase, 'admin_audit_log', old90),
    countRows(supabase, 'client_errors'),
    countRows(supabase, 'client_errors', old90),
    countRows(supabase, 'reports', old90),
    countRows(supabase, 'member_sanctions'),
    countRows(supabase, 'member_sanctions', old90),
    countRows(supabase, 'messages', old90),
    countRows(supabase, 'post_media'),
    countRows(supabase, 'post_media', old90),
    countRows(supabase, 'communities',
      (q) => q.eq('status', 'archived')),
  ]);
  return {
    ...base, auditTotal, auditOld90, errorsTotal, errorsOld90,
    reportsOld90, sanctionsTotal, sanctionsOld90, messagesOld90,
    mediaTotal, mediaOld90, archivedGroups,
  };
}
