import { getSupabaseClient } from '../../lib/supabase/client';
import type { B144Input } from '../batch/batch144Tools';
import { loadBatch143Data } from './batch143Data';

/** Batch unit 144 admin data: same counts as batch 143. */
export type Batch144Data = B144Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch144Data(
  supabase: Supabase,
): Promise<Batch144Data> {
  return loadBatch143Data(supabase);
}
