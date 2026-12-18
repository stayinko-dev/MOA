import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch120AdminMetrics, type Batch120AdminMetrics,
} from '../batch/batch120Tools';
import { loadBatch120Data } from './batch120Data';

/** Batch unit 120 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch120Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch120AdminMetrics> {
  const data = await loadBatch120Data(supabase);
  return summarizeBatch120AdminMetrics(data);
}
