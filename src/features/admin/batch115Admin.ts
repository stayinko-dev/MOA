import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch115AdminMetrics, type Batch115AdminMetrics,
} from '../batch/batch115Tools';
import { loadBatch115Data } from './batch115Data';

/** Batch unit 115 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch115Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch115AdminMetrics> {
  const data = await loadBatch115Data(supabase);
  return summarizeBatch115AdminMetrics(data);
}
