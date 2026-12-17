import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch100AdminMetrics, type Batch100AdminMetrics,
} from '../batch/batch100Tools';
import { loadBatch99Data } from './batch99Data';

/** Batch unit 100 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch100Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch100AdminMetrics> {
  const data = await loadBatch99Data(supabase);
  return summarizeBatch100AdminMetrics({
    errors: data.errors,
    reports: data.reports,
    sanctions: data.sanctions,
    audit: data.audit,
  });
}
