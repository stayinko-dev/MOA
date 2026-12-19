import { getSupabaseClient } from '../../lib/supabase/client';
import type { B163Input } from '../batch/batch163Tools';
import { loadBatch160Data } from './batch160Data';

/** Batch unit 163 admin data: same counts as batch 160. */
export type Batch163Data = B163Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch163Data(
  supabase: Supabase,
): Promise<Batch163Data> {
  return loadBatch160Data(supabase);
}
