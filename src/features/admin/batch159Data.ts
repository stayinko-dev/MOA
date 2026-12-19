import { getSupabaseClient } from '../../lib/supabase/client';
import type { B159Input } from '../batch/batch159Tools';
import { loadBatch158Data } from './batch158Data';

/** Batch unit 159 admin data: same counts as batch 158. */
export type Batch159Data = B159Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch159Data(
  supabase: Supabase,
): Promise<Batch159Data> {
  return loadBatch158Data(supabase);
}
