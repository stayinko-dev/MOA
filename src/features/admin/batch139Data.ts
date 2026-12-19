import { getSupabaseClient } from '../../lib/supabase/client';
import type { B139Input } from '../batch/batch139Tools';
import { loadBatch138Data } from './batch138Data';

/** Batch unit 139 admin data: same counts as batch 138. */
export type Batch139Data = B139Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch139Data(
  supabase: Supabase,
): Promise<Batch139Data> {
  return loadBatch138Data(supabase);
}
