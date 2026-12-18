import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch118AdminMetrics, type Batch118AdminMetrics,
} from '../batch/batch118Tools';
import { loadBatch118Data } from './batch118Data';

/** Batch unit 118 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch118Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch118AdminMetrics> {
  const data = await loadBatch118Data(supabase);
  return summarizeBatch118AdminMetrics(data);
}
