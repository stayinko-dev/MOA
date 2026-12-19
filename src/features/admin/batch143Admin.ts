import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch143AdminMetrics, type Batch143AdminMetrics,
} from '../batch/batch143Tools';
import { loadBatch143Data } from './batch143Data';

/** Batch unit 143 admin metrics, split out of adminApi. */
export async function getBatch143Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch143AdminMetrics> {
  const data = await loadBatch143Data(supabase);
  return summarizeBatch143AdminMetrics(data);
}
