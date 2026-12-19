import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch154AdminMetrics, type Batch154AdminMetrics,
} from '../batch/batch154Tools';
import { loadBatch154Data } from './batch154Data';

/** Batch unit 154 admin metrics, split out of adminApi. */
export async function getBatch154Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch154AdminMetrics> {
  const data = await loadBatch154Data(supabase);
  return summarizeBatch154AdminMetrics(data);
}
