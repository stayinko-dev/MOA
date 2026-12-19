import { getSupabaseClient } from '../../lib/supabase/client';
import type { B141Input } from '../batch/batch141Tools';
import { loadBatch140Data } from './batch140Data';

/** Batch unit 141 admin data: same counts as batch 140. */
export type Batch141Data = B141Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch141Data(
  supabase: Supabase,
): Promise<Batch141Data> {
  return loadBatch140Data(supabase);
}
