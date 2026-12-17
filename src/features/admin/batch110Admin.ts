import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch110AdminMetrics, type Batch110AdminMetrics,
} from '../batch/batch110Tools';
import { loadBatch110Data } from './batch110Data';

/** Batch unit 110 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch110Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch110AdminMetrics> {
  const data = await loadBatch110Data(supabase);
  return summarizeBatch110AdminMetrics({
    errors: data.errors, reports: data.reports,
    sanctions: data.sanctions, audit: data.audit,
    blocks: data.blockRows,
  });
}
