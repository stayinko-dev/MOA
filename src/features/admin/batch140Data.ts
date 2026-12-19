import { getSupabaseClient } from '../../lib/supabase/client';
import type { B140Input } from '../batch/batch140Tools';
import { loadBatch139Data } from './batch139Data';

/** Batch unit 140 admin data: same counts as batch 139. */
export type Batch140Data = B140Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch140Data(
  supabase: Supabase,
): Promise<Batch140Data> {
  return loadBatch139Data(supabase);
}
