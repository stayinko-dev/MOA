import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch125AdminMetrics, type Batch125AdminMetrics,
} from '../batch/batch125Tools';
import { loadBatch125Data } from './batch125Data';

/** Batch unit 125 admin metrics, split out of adminApi. */
export async function getBatch125Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch125AdminMetrics> {
  const data = await loadBatch125Data(supabase);
  return summarizeBatch125AdminMetrics(data);
}
