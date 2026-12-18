import { getSupabaseClient } from '../../lib/supabase/client';
import type { B115Input } from '../batch/batch115Tools';
import { loadBatch114Data } from './batch114Data';

/** Batch unit 115 admin data: same real rows as batch 114. */
export type Batch115Data = B115Input;

type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch115Data(
  supabase: Supabase,
): Promise<Batch115Data> {
  return loadBatch114Data(supabase);
}
