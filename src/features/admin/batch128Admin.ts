import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch128AdminMetrics, type Batch128AdminMetrics,
} from '../batch/batch128Tools';
import { loadBatch128Data } from './batch128Data';

/** Batch unit 128 admin metrics, split out of adminApi. */
export async function getBatch128Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch128AdminMetrics> {
  const data = await loadBatch128Data(supabase);
  return summarizeBatch128AdminMetrics(data);
}
