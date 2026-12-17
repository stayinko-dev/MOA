import { loadBatch101Data, type Batch101Data } from './batch101Data';
import type { getSupabaseClient } from '../../lib/supabase/client';

/** Batch unit 111 admin data: batch 101 rows cover all panels. */
export type Batch111Data = Batch101Data;

export async function loadBatch111Data(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch111Data> {
  return loadBatch101Data(supabase);
}
