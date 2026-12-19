import { getSupabaseClient } from '../../lib/supabase/client';
import type { B148Input } from '../batch/batch148Tools';
import { loadBatch147Data } from './batch147Data';

/** Batch unit 148 admin data: same counts as batch 147. */
export type Batch148Data = B148Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch148Data(
  supabase: Supabase,
): Promise<Batch148Data> {
  return loadBatch147Data(supabase);
}
