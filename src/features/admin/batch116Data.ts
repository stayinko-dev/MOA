import { getSupabaseClient } from '../../lib/supabase/client';
import type { B116Input } from '../batch/batch116Tools';
import { loadBatch115Data } from './batch115Data';

/**
 * Batch unit 116 admin data: batch 115 rows plus referral, seed
 * and support counts. Every extra source fails soft to null so
 * panels show "preparing" instead of a fake zero before the
 * master SQL is applied.
 */
export type Batch116Data = B116Input;

type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

async function countRows(
  supabase: Supabase, table: string,
  filter?: (query: any) => any,
): Promise<number | null> {
  let query = supabase.from(table).select('id', { count: 'exact', head: true });
  if (filter) query = filter(query);
  const { count, error } = await query;
  return error ? null : count ?? null;
}

export async function loadBatch116Data(
  supabase: Supabase,
): Promise<Batch116Data> {
  const [base, referrals, seedGroups, seedMeetups, supportOpen, supportTotal] =
    await Promise.all([
      loadBatch115Data(supabase),
      countRows(supabase, 'referrals'),
      countRows(supabase, 'communities', (q) => q.eq('is_seed', true)),
      countRows(supabase, 'community_events', (q) => q.eq('is_seed', true)),
      countRows(supabase, 'support_requests', (q) => q.eq('status', 'open')),
      countRows(supabase, 'support_requests'),
    ]);
  return {
    ...base, referrals, seedGroups, seedMeetups, supportOpen, supportTotal,
  };
}
