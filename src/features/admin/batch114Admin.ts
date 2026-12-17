import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch114AdminMetrics, type Batch114AdminMetrics,
} from '../batch/batch114Tools';
import { loadBatch114Data } from './batch114Data';

/** Batch unit 114 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch114Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch114AdminMetrics> {
  const data = await loadBatch114Data(supabase);
  return summarizeBatch114AdminMetrics(data);
}
