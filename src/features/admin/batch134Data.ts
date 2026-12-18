import { getSupabaseClient } from '../../lib/supabase/client';
import type { B134Input } from '../batch/batch134Tools';
import { loadBatch133Data } from './batch133Data';

/** Batch unit 134 admin data: same counts as batch 133. */
export type Batch134Data = B134Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch134Data(
  supabase: Supabase,
): Promise<Batch134Data> {
  return loadBatch133Data(supabase);
}
