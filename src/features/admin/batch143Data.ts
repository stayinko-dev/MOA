import { getSupabaseClient } from '../../lib/supabase/client';
import type { B143Input } from '../batch/batch143Tools';
import { loadBatch142Data } from './batch142Data';

/** Batch unit 143 admin data: same counts as batch 142. */
export type Batch143Data = B143Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch143Data(
  supabase: Supabase,
): Promise<Batch143Data> {
  return loadBatch142Data(supabase);
}
