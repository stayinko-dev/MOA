import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch160AdminMetrics, type Batch160AdminMetrics,
} from '../batch/batch160Tools';
import { loadBatch160Data } from './batch160Data';

/** Batch unit 160 admin metrics, split out of adminApi. */
export async function getBatch160Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch160AdminMetrics> {
  const data = await loadBatch160Data(supabase);
  return summarizeBatch160AdminMetrics(data);
}
