import { getSupabaseClient } from '../../lib/supabase/client';
import type { B157Input } from '../batch/batch157Tools';
import { loadBatch156Data } from './batch156Data';

/** Batch unit 157 admin data: same counts as batch 156. */
export type Batch157Data = B157Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch157Data(
  supabase: Supabase,
): Promise<Batch157Data> {
  return loadBatch156Data(supabase);
}
