import { getSupabaseClient } from '../../lib/supabase/client';
import type { B151Input } from '../batch/batch151Tools';
import { loadBatch150Data } from './batch150Data';

/** Batch unit 151 admin data: same counts as batch 150. */
export type Batch151Data = B151Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch151Data(
  supabase: Supabase,
): Promise<Batch151Data> {
  return loadBatch150Data(supabase);
}
