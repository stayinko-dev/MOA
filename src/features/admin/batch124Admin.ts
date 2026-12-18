import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch124AdminMetrics, type Batch124AdminMetrics,
} from '../batch/batch124Tools';
import { loadBatch124Data } from './batch124Data';

/** Batch unit 124 admin metrics, split out of adminApi. */
export async function getBatch124Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch124AdminMetrics> {
  const data = await loadBatch124Data(supabase);
  return summarizeBatch124AdminMetrics(data);
}
