import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch104AdminMetrics, type Batch104AdminMetrics,
} from '../batch/batch104Tools';
import { loadBatch104Data } from './batch104Data';

/** Batch unit 104 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch104Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch104AdminMetrics> {
  const data = await loadBatch104Data(supabase);
  return summarizeBatch104AdminMetrics({
    errors: data.errors,
    reports: data.reports,
    reporterRows: data.reporterRows,
    sanctions: data.sanctions,
    audit: data.audit,
    blocks: data.blockRows,
  });
}
