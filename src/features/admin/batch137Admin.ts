import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch137AdminMetrics, type Batch137AdminMetrics,
} from '../batch/batch137Tools';
import { loadBatch137Data } from './batch137Data';

/** Batch unit 137 admin metrics, split out of adminApi. */
export async function getBatch137Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch137AdminMetrics> {
  const data = await loadBatch137Data(supabase);
  return summarizeBatch137AdminMetrics(data);
}
