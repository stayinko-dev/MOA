import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch121AdminMetrics, type Batch121AdminMetrics,
} from '../batch/batch121Tools';
import { loadBatch121Data } from './batch121Data';

/** Batch unit 121 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch121Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch121AdminMetrics> {
  const data = await loadBatch121Data(supabase);
  return summarizeBatch121AdminMetrics(data);
}
