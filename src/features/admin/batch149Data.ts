import { getSupabaseClient } from '../../lib/supabase/client';
import type { B149Input } from '../batch/batch149Tools';
import { loadBatch148Data } from './batch148Data';

/** Batch unit 149 admin data: same counts as batch 148. */
export type Batch149Data = B149Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch149Data(
  supabase: Supabase,
): Promise<Batch149Data> {
  return loadBatch148Data(supabase);
}
