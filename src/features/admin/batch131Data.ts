import { getSupabaseClient } from '../../lib/supabase/client';
import type { B131Input } from '../batch/batch131Tools';
import { loadBatch130Data } from './batch130Data';

/** Batch unit 131 admin data: same counts as batch 130. */
export type Batch131Data = B131Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch131Data(
  supabase: Supabase,
): Promise<Batch131Data> {
  return loadBatch130Data(supabase);
}
