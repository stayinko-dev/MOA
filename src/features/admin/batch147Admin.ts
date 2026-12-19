import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch147AdminMetrics, type Batch147AdminMetrics,
} from '../batch/batch147Tools';
import { loadBatch147Data } from './batch147Data';

/** Batch unit 147 admin metrics, split out of adminApi. */
export async function getBatch147Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch147AdminMetrics> {
  const data = await loadBatch147Data(supabase);
  return summarizeBatch147AdminMetrics(data);
}
