import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch123AdminMetrics, type Batch123AdminMetrics,
} from '../batch/batch123Tools';
import { loadBatch123Data } from './batch123Data';

/** Batch unit 123 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch123Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch123AdminMetrics> {
  const data = await loadBatch123Data(supabase);
  return summarizeBatch123AdminMetrics(data);
}
