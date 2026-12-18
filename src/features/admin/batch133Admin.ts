import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch133AdminMetrics, type Batch133AdminMetrics,
} from '../batch/batch133Tools';
import { loadBatch133Data } from './batch133Data';

/** Batch unit 133 admin metrics, split out of adminApi. */
export async function getBatch133Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch133AdminMetrics> {
  const data = await loadBatch133Data(supabase);
  return summarizeBatch133AdminMetrics(data);
}
