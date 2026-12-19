import { getSupabaseClient } from '../../lib/supabase/client';
import type { B158Input } from '../batch/batch158Tools';
import { loadBatch157Data } from './batch157Data';

/** Batch unit 158 admin data: same counts as batch 157. */
export type Batch158Data = B158Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch158Data(
  supabase: Supabase,
): Promise<Batch158Data> {
  return loadBatch157Data(supabase);
}
