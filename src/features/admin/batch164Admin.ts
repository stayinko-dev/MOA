import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch164AdminMetrics, type Batch164AdminMetrics,
} from '../batch/batch164Tools';
import { loadBatch164Data } from './batch164Data';

/** Batch unit 164 admin metrics, split out of adminApi. */
export async function getBatch164Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch164AdminMetrics> {
  const data = await loadBatch164Data(supabase);
  return summarizeBatch164AdminMetrics(data);
}
