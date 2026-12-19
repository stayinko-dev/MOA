import { getSupabaseClient } from '../../lib/supabase/client';
import type { B164Input } from '../batch/batch164Tools';
import { loadBatch163Data } from './batch163Data';

/** Batch unit 164 admin data: same counts as batch 163. */
export type Batch164Data = B164Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch164Data(
  supabase: Supabase,
): Promise<Batch164Data> {
  return loadBatch163Data(supabase);
}
