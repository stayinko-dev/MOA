import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch111AdminMetrics, type Batch111AdminMetrics,
} from '../batch/batch111Tools';
import { loadBatch111Data } from './batch111Data';

/** Batch unit 111 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch111Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch111AdminMetrics> {
  const data = await loadBatch111Data(supabase);
  return summarizeBatch111AdminMetrics({
    errors: data.errors, reports: data.reports,
    sanctions: data.sanctions, audit: data.audit,
    blocks: data.blockRows,
  });
}
