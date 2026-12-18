import { getSupabaseClient } from '../../lib/supabase/client';
import type { B118Input } from '../batch/batch118Tools';
import { loadBatch117Data } from './batch117Data';

/**
 * Batch unit 118 admin data: batch 117 rows plus group, meetup,
 * challenge and support counts. Every extra source fails soft to
 * null so panels show "preparing" instead of a fake zero.
 */
export type Batch118Data = B118Input;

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

const since = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString();

export async function loadBatch118Data(
  supabase: Supabase,
): Promise<Batch118Data> {
  const [base, groupsTotal, meetups30d, challengesTotal,
    challenges30d, support30d] = await Promise.all([
    loadBatch117Data(supabase),
    countRows(supabase, 'communities'),
    countRows(supabase, 'community_events',
      (q) => q.gte('created_at', since(30))),
    countRows(supabase, 'challenges'),
    countRows(supabase, 'challenges',
      (q) => q.gte('created_at', since(30))),
    countRows(supabase, 'support_requests',
      (q) => q.gte('created_at', since(30))),
  ]);
  return {
    ...base, groupsTotal, meetups30d, challengesTotal,
    challenges30d, support30d,
  };
}
