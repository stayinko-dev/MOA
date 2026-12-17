import { loadBatch101Data, type Batch101Data } from './batch101Data';
import type { getSupabaseClient } from '../../lib/supabase/client';

/** Batch unit 106 admin data: the batch 101 rows (errors, reports,
 *  sanctions, audit, blocks) already cover all six panels. */
export type Batch106Data = Batch101Data;

export async function loadBatch106Data(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch106Data> {
  return loadBatch101Data(supabase);
}
