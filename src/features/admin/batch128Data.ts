import { getSupabaseClient } from '../../lib/supabase/client';
import type { B128Input } from '../batch/batch128Tools';
import { loadBatch127Data } from './batch127Data';

/** Batch unit 128 admin data: batch 127 rows only. Counts only;
 *  unreadable stays null. No passwords, tokens or keys are read. */
export type Batch128Data = B128Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch128Data(
  supabase: Supabase,
): Promise<Batch128Data> {
  return loadBatch127Data(supabase);
}
