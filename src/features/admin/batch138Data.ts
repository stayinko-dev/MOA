import { getSupabaseClient } from '../../lib/supabase/client';
import type { B138Input } from '../batch/batch138Tools';
import { loadBatch137Data } from './batch137Data';

/** Batch unit 138 admin data: same counts as batch 137. */
export type Batch138Data = B138Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch138Data(
  supabase: Supabase,
): Promise<Batch138Data> {
  return loadBatch137Data(supabase);
}
