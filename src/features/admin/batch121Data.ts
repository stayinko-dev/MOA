import { getSupabaseClient } from '../../lib/supabase/client';
import type { B121Input } from '../batch/batch121Tools';
import { loadBatch120Data } from './batch120Data';

/**
 * Batch unit 121 admin data: batch 120 rows plus refunded/paid
 * payment counts, notification-preference rows and answered support
 * counts. Counts only; every extra source fails soft to null so
 * panels show "preparing" instead of a fake zero. Amounts, reasons
 * and member ids are never read.
 */
export type Batch121Data = B121Input;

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

export async function loadBatch121Data(
  supabase: Supabase,
): Promise<Batch121Data> {
  const [base, refundedPayments, paidPayments, notificationPrefs,
    supportAnswered] = await Promise.all([
    loadBatch120Data(supabase),
    countRows(supabase, 'payments',
      (q) => q.in('status', ['refunded', 'partially_refunded'])),
    countRows(supabase, 'payments', (q) => q.eq('status', 'paid')),
    // notification_preferences primary key is user_id, no id column.
    countRows(supabase, 'notification_preferences', undefined, 'user_id'),
    countRows(supabase, 'support_requests',
      (q) => q.in('status', ['answered', 'closed'])),
  ]);
  return {
    ...base, refundedPayments, paidPayments, notificationPrefs,
    supportAnswered,
  };
}
