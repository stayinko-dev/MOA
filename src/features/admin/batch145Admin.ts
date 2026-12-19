import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch145AdminMetrics, type Batch145AdminMetrics,
} from '../batch/batch145Tools';
import { loadBatch145Data } from './batch145Data';

/** Batch unit 145 admin metrics, split out of adminApi. */
export async function getBatch145Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch145AdminMetrics> {
  const data = await loadBatch145Data(supabase);
  return summarizeBatch145AdminMetrics(data);
}
