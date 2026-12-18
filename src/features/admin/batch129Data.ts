import { getSupabaseClient } from '../../lib/supabase/client';
import type { B129Input } from '../batch/batch129Tools';
import { loadBatch128Data } from './batch128Data';

/** Batch unit 129 admin data: batch 128 rows plus draft/scheduled
 *  post and trust attendance counts. Counts only; unreadable
 *  stays null. No bodies, ids or reasons are read. */
export type Batch129Data = B129Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

async function countRows(
  supabase: Supabase, table: string,
  filter?: (query: any) => any,
): Promise<number | null> {
  let query = supabase.from(table)
    .select('id', { count: 'exact', head: true });
  if (filter) query = filter(query);
  const { count, error } = await query;
  return error ? null : count ?? null;
}

export async function loadBatch129Data(
  supabase: Supabase,
): Promise<Batch129Data> {
  const [base, draftPosts, scheduledPosts, attendanceTotal,
    attendanceNoShow] = await Promise.all([
    loadBatch128Data(supabase),
    countRows(supabase, 'posts', (q) => q.eq('status', 'draft')),
    countRows(supabase, 'posts', (q) => q.eq('status', 'scheduled')),
    countRows(supabase, 'event_attendance'),
    countRows(supabase, 'event_attendance',
      (q) => q.eq('status', 'no_show')),
  ]);
  return { ...base, draftPosts, scheduledPosts, attendanceTotal,
    attendanceNoShow };
}
