import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch119AdminMetrics, type Batch119AdminMetrics,
} from '../batch/batch119Tools';
import { loadBatch119Data } from './batch119Data';

/** Batch unit 119 admin metrics, split out of adminApi so the admin
 *  chunk stays under its bundle ceiling. Counts only; unreadable
 *  tables stay null, never a fake 0. */
export async function getBatch119Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch119AdminMetrics> {
  const data = await loadBatch119Data(supabase);
  return summarizeBatch119AdminMetrics(data);
}
