import { getSupabaseClient } from '../../lib/supabase/client';
import type { B120Input } from '../batch/batch120Tools';
import { loadBatch119Data } from './batch119Data';

/**
 * Batch unit 120 admin data: batch 119 rows plus monetization
 * ledger counts (premium plans, subscriptions, payments, priced
 * meetups, sponsored posts, brand challenges). Counts only; every
 * extra source fails soft to null so panels show "preparing"
 * instead of a fake zero. No payment is implemented here.
 */
export type Batch120Data = B120Input;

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

export async function loadBatch120Data(
  supabase: Supabase,
): Promise<Batch120Data> {
  const [base, premiumPlans, subscriptions, payments, paidMeetups,
    sponsoredPosts, brandChallenges] = await Promise.all([
    loadBatch119Data(supabase),
    countRows(supabase, 'premium_plans'),
    countRows(supabase, 'subscriptions'),
    countRows(supabase, 'payments'),
    countRows(supabase, 'community_events',
      (q) => q.gt('price_krw', 0)),
    countRows(supabase, 'sponsored_posts'),
    // brand_challenges primary key is challenge_id, no id column.
    countRows(supabase, 'brand_challenges', undefined, 'challenge_id'),
  ]);
  return {
    ...base, premiumPlans, subscriptions, payments, paidMeetups,
    sponsoredPosts, brandChallenges,
  };
}
