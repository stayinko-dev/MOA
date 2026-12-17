import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch112AdminMetrics, type Batch112AdminMetrics,
} from '../batch/batch112Tools';
import { loadBatch112Data } from './batch112Data';

/** Batch unit 112 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch112Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch112AdminMetrics> {
  const data = await loadBatch112Data(supabase);
  return summarizeBatch112AdminMetrics({
    errors: data.errors, reports: data.reports,
    sanctions: data.sanctions, audit: data.audit,
    blocks: data.blockRows,
  });
}
