import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch107AdminMetrics, type Batch107AdminMetrics,
} from '../batch/batch107Tools';
import { loadBatch107Data } from './batch107Data';

/** Batch unit 107 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch107Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch107AdminMetrics> {
  const data = await loadBatch107Data(supabase);
  return summarizeBatch107AdminMetrics({
    errors: data.errors, reports: data.reports,
    sanctions: data.sanctions, audit: data.audit,
    blocks: data.blockRows,
  });
}
