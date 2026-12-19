import { getSupabaseClient } from '../../lib/supabase/client';
import type { B165Input } from '../batch/batch165Tools';
import { loadBatch164Data } from './batch164Data';

/** Batch unit 165 admin data: same counts as batch 164. */
export type Batch165Data = B165Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch165Data(
  supabase: Supabase,
): Promise<Batch165Data> {
  return loadBatch164Data(supabase);
}
