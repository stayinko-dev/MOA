import { getSupabaseClient } from '../../lib/supabase/client';
import type { B132Input } from '../batch/batch132Tools';
import { loadBatch131Data } from './batch131Data';

/** Batch unit 132 admin data: same counts as batch 131. */
export type Batch132Data = B132Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch132Data(
  supabase: Supabase,
): Promise<Batch132Data> {
  return loadBatch131Data(supabase);
}
