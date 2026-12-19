import { getSupabaseClient } from '../../lib/supabase/client';
import type { B153Input } from '../batch/batch153Tools';
import { loadBatch152Data } from './batch152Data';

/** Batch unit 153 admin data: same counts as batch 152. */
export type Batch153Data = B153Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch153Data(
  supabase: Supabase,
): Promise<Batch153Data> {
  return loadBatch152Data(supabase);
}
