import { getSupabaseClient } from '../../lib/supabase/client';
import type { B127Input } from '../batch/batch127Tools';
import { loadBatch126Data } from './batch126Data';

/** Batch unit 127 admin data: batch 126 rows plus 24-hour and
 *  7-day error counts. Counts only; unreadable stays null.
 *  No error messages or routes are read. */
export type Batch127Data = B127Input;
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

export async function loadBatch127Data(
  supabase: Supabase,
): Promise<Batch127Data> {
  const since24h = new Date(Date.now() - 86_400_000).toISOString();
  const since7d = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const [base, errors24h, errors7d] = await Promise.all([
    loadBatch126Data(supabase),
    countRows(supabase, 'client_errors',
      (q) => q.gte('created_at', since24h)),
    countRows(supabase, 'client_errors',
      (q) => q.gte('created_at', since7d)),
  ]);
  return { ...base, errors24h, errors7d };
}
