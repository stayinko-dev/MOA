import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch122AdminMetrics, type Batch122AdminMetrics,
} from '../batch/batch122Tools';
import { loadBatch122Data } from './batch122Data';

/** Batch unit 122 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch122Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch122AdminMetrics> {
  const data = await loadBatch122Data(supabase);
  return summarizeBatch122AdminMetrics(data);
}
