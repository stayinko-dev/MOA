import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch135AdminMetrics, type Batch135AdminMetrics,
} from '../batch/batch135Tools';
import { loadBatch135Data } from './batch135Data';

/** Batch unit 135 admin metrics, split out of adminApi. */
export async function getBatch135Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch135AdminMetrics> {
  const data = await loadBatch135Data(supabase);
  return summarizeBatch135AdminMetrics(data);
}
