import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch106AdminMetrics, type Batch106AdminMetrics,
} from '../batch/batch106Tools';
import { loadBatch106Data } from './batch106Data';

/** Batch unit 106 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch106Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch106AdminMetrics> {
  const data = await loadBatch106Data(supabase);
  return summarizeBatch106AdminMetrics({
    errors: data.errors,
    reports: data.reports,
    sanctions: data.sanctions,
    audit: data.audit,
    blocks: data.blockRows,
  });
}
