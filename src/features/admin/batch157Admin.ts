import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch157AdminMetrics, type Batch157AdminMetrics,
} from '../batch/batch157Tools';
import { loadBatch157Data } from './batch157Data';

/** Batch unit 157 admin metrics, split out of adminApi. */
export async function getBatch157Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch157AdminMetrics> {
  const data = await loadBatch157Data(supabase);
  return summarizeBatch157AdminMetrics(data);
}
