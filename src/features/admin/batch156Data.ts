import { getSupabaseClient } from '../../lib/supabase/client';
import type { B156Input } from '../batch/batch156Tools';
import { loadBatch155Data } from './batch155Data';

/** Batch unit 156 admin data: same counts as batch 155. */
export type Batch156Data = B156Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch156Data(
  supabase: Supabase,
): Promise<Batch156Data> {
  return loadBatch155Data(supabase);
}
