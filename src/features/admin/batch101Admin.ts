import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch101AdminMetrics, type Batch101AdminMetrics,
} from '../batch/batch101Tools';
import { loadBatch101Data } from './batch101Data';

/** Batch unit 101 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch101Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch101AdminMetrics> {
  const data = await loadBatch101Data(supabase);
  return summarizeBatch101AdminMetrics({
    errors: data.errors,
    reports: data.reports,
    sanctions: data.sanctions,
    audit: data.audit,
    blocks: data.blockRows,
  });
}
