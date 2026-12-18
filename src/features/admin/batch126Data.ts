import { getSupabaseClient } from '../../lib/supabase/client';
import type { B126Input } from '../batch/batch126Tools';
import { loadBatch125Data } from './batch125Data';

/** Batch unit 126 admin data: batch 125 rows plus 30-day media
 *  and image-media counts. Counts only; unreadable stays null.
 *  No bytes or storage paths are read. */
export type Batch126Data = B126Input;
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

export async function loadBatch126Data(
  supabase: Supabase,
): Promise<Batch126Data> {
  const since30d = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [base, media30d, mediaImages] = await Promise.all([
    loadBatch125Data(supabase),
    countRows(supabase, 'post_media',
      (q) => q.gte('created_at', since30d)),
    countRows(supabase, 'post_media',
      (q) => q.eq('media_type', 'image')),
  ]);
  return { ...base, media30d, mediaImages };
}
