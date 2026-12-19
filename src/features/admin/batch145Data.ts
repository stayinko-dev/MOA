import { getSupabaseClient } from '../../lib/supabase/client';
import type { B145Input } from '../batch/batch145Tools';
import { loadBatch144Data } from './batch144Data';

/** Batch unit 145 admin data: same counts as batch 144. */
export type Batch145Data = B145Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch145Data(
  supabase: Supabase,
): Promise<Batch145Data> {
  return loadBatch144Data(supabase);
}
