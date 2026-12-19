import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch153AdminMetrics, type Batch153AdminMetrics,
} from '../batch/batch153Tools';
import { loadBatch153Data } from './batch153Data';

/** Batch unit 153 admin metrics, split out of adminApi. */
export async function getBatch153Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch153AdminMetrics> {
  const data = await loadBatch153Data(supabase);
  return summarizeBatch153AdminMetrics(data);
}
