import { getSupabaseClient } from '../../lib/supabase/client';
import type { B137Input } from '../batch/batch137Tools';
import { loadBatch136Data } from './batch136Data';

/** Batch unit 137 admin data: same counts as batch 136. */
export type Batch137Data = B137Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch137Data(
  supabase: Supabase,
): Promise<Batch137Data> {
  return loadBatch136Data(supabase);
}
