import { getSupabaseClient } from '../../lib/supabase/client';
import type { B152Input } from '../batch/batch152Tools';
import { loadBatch151Data } from './batch151Data';

/** Batch unit 152 admin data: same counts as batch 151. */
export type Batch152Data = B152Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch152Data(
  supabase: Supabase,
): Promise<Batch152Data> {
  return loadBatch151Data(supabase);
}
