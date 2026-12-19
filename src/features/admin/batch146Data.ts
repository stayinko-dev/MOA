import { getSupabaseClient } from '../../lib/supabase/client';
import type { B146Input } from '../batch/batch146Tools';
import { loadBatch145Data } from './batch145Data';

/** Batch unit 146 admin data: same counts as batch 145. */
export type Batch146Data = B146Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch146Data(
  supabase: Supabase,
): Promise<Batch146Data> {
  return loadBatch145Data(supabase);
}
