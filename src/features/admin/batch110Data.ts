import { loadBatch101Data, type Batch101Data } from './batch101Data';
import type { getSupabaseClient } from '../../lib/supabase/client';

/** Batch unit 110 admin data: batch 101 rows cover all panels. */
export type Batch110Data = Batch101Data;

export async function loadBatch110Data(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch110Data> {
  return loadBatch101Data(supabase);
}
