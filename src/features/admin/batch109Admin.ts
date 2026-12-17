import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch109AdminMetrics, type Batch109AdminMetrics,
} from '../batch/batch109Tools';
import { loadBatch109Data } from './batch109Data';

/** Batch unit 109 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch109Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch109AdminMetrics> {
  const data = await loadBatch109Data(supabase);
  return summarizeBatch109AdminMetrics({
    errors: data.errors, reports: data.reports,
    sanctions: data.sanctions, audit: data.audit,
    blocks: data.blockRows,
  });
}
