import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch150AdminMetrics, type Batch150AdminMetrics,
} from '../batch/batch150Tools';
import { loadBatch150Data } from './batch150Data';

/** Batch unit 150 admin metrics, split out of adminApi. */
export async function getBatch150Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch150AdminMetrics> {
  const data = await loadBatch150Data(supabase);
  return summarizeBatch150AdminMetrics(data);
}
