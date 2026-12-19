import { getSupabaseClient } from '../../lib/supabase/client';
import type { B135Input } from '../batch/batch135Tools';
import { loadBatch134Data } from './batch134Data';

/** Batch unit 135 admin data: same counts as batch 134. */
export type Batch135Data = B135Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch135Data(
  supabase: Supabase,
): Promise<Batch135Data> {
  return loadBatch134Data(supabase);
}
