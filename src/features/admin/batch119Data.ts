import { getSupabaseClient } from '../../lib/supabase/client';
import type { B119Input } from '../batch/batch119Tools';
import { loadBatch118Data } from './batch118Data';

/**
 * Batch unit 119 admin data: batch 118 rows plus member, post,
 * comment and like counts. Every extra source fails soft to null
 * so panels show "preparing" instead of a fake zero.
 */
export type Batch119Data = B119Input;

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

const since = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString();

export async function loadBatch119Data(
  supabase: Supabase,
): Promise<Batch119Data> {
  const [base, membersTotal, postsTotal, comments30d,
    likes30d] = await Promise.all([
    loadBatch118Data(supabase),
    countRows(supabase, 'profiles'),
    countRows(supabase, 'posts'),
    countRows(supabase, 'comments',
      (q) => q.gte('created_at', since(30))),
    // likes has no id column; count by post_id instead.
    countRows(supabase, 'likes',
      (q) => q.gte('created_at', since(30)), 'post_id'),
  ]);
  return {
    ...base, membersTotal, postsTotal, comments30d, likes30d,
  };
}
