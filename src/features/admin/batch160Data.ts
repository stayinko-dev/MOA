import { getSupabaseClient } from '../../lib/supabase/client';
import type { B160Input } from '../batch/batch160Tools';
import { loadBatch159Data } from './batch159Data';

/** Batch unit 160 admin data: same counts as batch 159. */
export type Batch160Data = B160Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch160Data(
  supabase: Supabase,
): Promise<Batch160Data> {
  return loadBatch159Data(supabase);
}
