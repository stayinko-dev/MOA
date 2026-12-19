import { getSupabaseClient } from '../../lib/supabase/client';
import type { B147Input } from '../batch/batch147Tools';
import { loadBatch146Data } from './batch146Data';

/** Batch unit 147 admin data: same counts as batch 146. */
export type Batch147Data = B147Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch147Data(
  supabase: Supabase,
): Promise<Batch147Data> {
  return loadBatch146Data(supabase);
}
