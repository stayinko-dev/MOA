import { getSupabaseClient } from '../../lib/supabase/client';
import type { B133Input } from '../batch/batch133Tools';
import { loadBatch132Data } from './batch132Data';

/** Batch unit 133 admin data: same counts as batch 132. */
export type Batch133Data = B133Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch133Data(
  supabase: Supabase,
): Promise<Batch133Data> {
  return loadBatch132Data(supabase);
}
