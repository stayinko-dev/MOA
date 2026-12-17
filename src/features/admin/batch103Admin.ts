import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch103AdminMetrics, type Batch103AdminMetrics,
} from '../batch/batch103Tools';
import { loadBatch101Data } from './batch101Data';

/** Batch unit 103 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch103Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch103AdminMetrics> {
  const data = await loadBatch101Data(supabase);
  return summarizeBatch103AdminMetrics({
    errors: data.errors,
    reports: data.reports,
    sanctions: data.sanctions,
    audit: data.audit,
    blocks: data.blockRows,
  });
}
