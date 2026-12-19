import { getSupabaseClient } from '../../lib/supabase/client';
import type { B155Input } from '../batch/batch155Tools';
import { loadBatch154Data } from './batch154Data';

/** Batch unit 155 admin data: same counts as batch 154. */
export type Batch155Data = B155Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch155Data(
  supabase: Supabase,
): Promise<Batch155Data> {
  return loadBatch154Data(supabase);
}
