import { loadBatch101Data, type Batch101Data } from './batch101Data';
import type { getSupabaseClient } from '../../lib/supabase/client';

/** Batch unit 107 admin data: batch 101 rows cover all panels. */
export type Batch107Data = Batch101Data;

export async function loadBatch107Data(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch107Data> {
  return loadBatch101Data(supabase);
}
