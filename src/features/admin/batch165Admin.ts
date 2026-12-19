import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch165AdminMetrics, type Batch165AdminMetrics,
} from '../batch/batch165Tools';
import { loadBatch165Data } from './batch165Data';

/** Batch unit 165 admin metrics, split out of adminApi. */
export async function getBatch165Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch165AdminMetrics> {
  const data = await loadBatch165Data(supabase);
  return summarizeBatch165AdminMetrics(data);
}
