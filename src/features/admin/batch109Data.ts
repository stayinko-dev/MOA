import { loadBatch101Data, type Batch101Data } from './batch101Data';
import type { getSupabaseClient } from '../../lib/supabase/client';

/** Batch unit 109 admin data: batch 101 rows cover all panels. */
export type Batch109Data = Batch101Data;

export async function loadBatch109Data(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch109Data> {
  return loadBatch101Data(supabase);
}
