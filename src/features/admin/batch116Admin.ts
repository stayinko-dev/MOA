import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch116AdminMetrics, type Batch116AdminMetrics,
} from '../batch/batch116Tools';
import { loadBatch116Data } from './batch116Data';

/** Batch unit 116 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch116Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch116AdminMetrics> {
  const data = await loadBatch116Data(supabase);
  return summarizeBatch116AdminMetrics(data);
}
