import { getSupabaseClient } from '../../lib/supabase/client';
import type { B101BlockRow } from '../batch/batch101Tools';
import { loadBatch99Data, type Batch99Data } from './batch99Data';

/**
 * Batch unit 101 admin data: the batch 99 rows plus readable block
 * rows for the security block status. Blocks fail soft to null so
 * the panel shows "preparing" instead of a fake zero; RLS decides
 * how much of the table an admin can actually read.
 */
export type Batch101Data = Batch99Data & {
  blockRows: B101BlockRow[] | null;
};

type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch101Data(
  supabase: Supabase,
): Promise<Batch101Data> {
  const [base, blockRows] = await Promise.all([
    loadBatch99Data(supabase),
    (async (): Promise<B101BlockRow[] | null> => {
      const { data, error } = await supabase.from('blocks')
        .select('blocker_id,blocked_id,created_at')
        .order('created_at', { ascending: false }).limit(1000);
      if (error) return null;
      return (data ?? []).map((row: any) => ({
        blockerId: row.blocker_id,
        blockedId: row.blocked_id,
        createdAt: row.created_at,
      }));
    })(),
  ]);
  return { ...base, blockRows };
}
