import { getSupabaseClient } from '../../lib/supabase/client';
import type { B142Input } from '../batch/batch142Tools';
import { loadBatch141Data } from './batch141Data';

/** Batch unit 142 admin data: same counts as batch 141. */
export type Batch142Data = B142Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch142Data(
  supabase: Supabase,
): Promise<Batch142Data> {
  return loadBatch141Data(supabase);
}
