import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch102AdminMetrics, type Batch102AdminMetrics,
} from '../batch/batch102Tools';
import { loadBatch101Data } from './batch101Data';

/** Batch unit 102 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch102Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch102AdminMetrics> {
  const data = await loadBatch101Data(supabase);
  return summarizeBatch102AdminMetrics({
    errors: data.errors,
    reports: data.reports,
    sanctions: data.sanctions,
    audit: data.audit,
    blocks: data.blockRows,
  });
}
