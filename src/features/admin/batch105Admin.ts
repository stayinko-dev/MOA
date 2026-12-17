import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch105AdminMetrics, type Batch105AdminMetrics,
} from '../batch/batch105Tools';
import { loadBatch105Data } from './batch105Data';

/** Batch unit 105 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch105Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch105AdminMetrics> {
  const data = await loadBatch105Data(supabase);
  return summarizeBatch105AdminMetrics({
    errors: data.errors,
    reports: data.reports,
    sanctions: data.sanctions,
    audit: data.audit,
    blocks: data.blockRows,
  });
}
