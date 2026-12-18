import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch134AdminMetrics, type Batch134AdminMetrics,
} from '../batch/batch134Tools';
import { loadBatch134Data } from './batch134Data';

/** Batch unit 134 admin metrics, split out of adminApi. */
export async function getBatch134Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch134AdminMetrics> {
  const data = await loadBatch134Data(supabase);
  return summarizeBatch134AdminMetrics(data);
}
