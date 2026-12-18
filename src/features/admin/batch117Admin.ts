import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch117AdminMetrics, type Batch117AdminMetrics,
} from '../batch/batch117Tools';
import { loadBatch117Data } from './batch117Data';

/** Batch unit 117 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch117Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch117AdminMetrics> {
  const data = await loadBatch117Data(supabase);
  return summarizeBatch117AdminMetrics(data);
}
