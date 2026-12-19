import { getSupabaseClient } from '../../lib/supabase/client';
import type { B154Input } from '../batch/batch154Tools';
import { loadBatch153Data } from './batch153Data';

/** Batch unit 154 admin data: same counts as batch 153. */
export type Batch154Data = B154Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch154Data(
  supabase: Supabase,
): Promise<Batch154Data> {
  return loadBatch153Data(supabase);
}
