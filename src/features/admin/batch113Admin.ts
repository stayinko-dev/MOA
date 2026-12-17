import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch113AdminMetrics, type Batch113AdminMetrics,
} from '../batch/batch113Tools';
import { loadBatch113Data } from './batch113Data';

/** Batch unit 113 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch113Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch113AdminMetrics> {
  const data = await loadBatch113Data(supabase);
  return summarizeBatch113AdminMetrics({
    errors: data.errors, reports: data.reports,
    sanctions: data.sanctions, audit: data.audit,
    blocks: data.blockRows,
  });
}
