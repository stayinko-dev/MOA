import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch99AdminMetrics, type Batch99AdminMetrics,
} from '../batch/batch99Tools';
import { loadBatch99Data } from './batch99Data';

/** Batch unit 99 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. Error and sanction text is
 *  never reported to the dashboard cards. */
export async function getBatch99Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch99AdminMetrics> {
  return summarizeBatch99AdminMetrics(await loadBatch99Data(supabase));
}
