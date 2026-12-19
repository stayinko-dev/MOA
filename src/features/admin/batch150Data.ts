import { getSupabaseClient } from '../../lib/supabase/client';
import type { B150Input } from '../batch/batch150Tools';
import { loadBatch149Data } from './batch149Data';

/** Batch unit 150 admin data: same counts as batch 149. */
export type Batch150Data = B150Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch150Data(
  supabase: Supabase,
): Promise<Batch150Data> {
  return loadBatch149Data(supabase);
}
