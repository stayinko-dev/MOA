import { loadBatch101Data, type Batch101Data } from './batch101Data';
import type { getSupabaseClient } from '../../lib/supabase/client';

/** Batch unit 113 admin data: batch 101 rows cover all panels. */
export type Batch113Data = Batch101Data;

export async function loadBatch113Data(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch113Data> {
  return loadBatch101Data(supabase);
}
