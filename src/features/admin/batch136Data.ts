import { getSupabaseClient } from '../../lib/supabase/client';
import type { B136Input } from '../batch/batch136Tools';
import { loadBatch135Data } from './batch135Data';

/** Batch unit 136 admin data: same counts as batch 135. */
export type Batch136Data = B136Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch136Data(
  supabase: Supabase,
): Promise<Batch136Data> {
  return loadBatch135Data(supabase);
}
