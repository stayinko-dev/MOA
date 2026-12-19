import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch146AdminMetrics, type Batch146AdminMetrics,
} from '../batch/batch146Tools';
import { loadBatch146Data } from './batch146Data';

/** Batch unit 146 admin metrics, split out of adminApi. */
export async function getBatch146Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch146AdminMetrics> {
  const data = await loadBatch146Data(supabase);
  return summarizeBatch146AdminMetrics(data);
}
