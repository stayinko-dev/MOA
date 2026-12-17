import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch108AdminMetrics, type Batch108AdminMetrics,
} from '../batch/batch108Tools';
import { loadBatch108Data } from './batch108Data';

/** Batch unit 108 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch108Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch108AdminMetrics> {
  const data = await loadBatch108Data(supabase);
  return summarizeBatch108AdminMetrics({
    errors: data.errors, reports: data.reports,
    sanctions: data.sanctions, audit: data.audit,
    blocks: data.blockRows,
  });
}
