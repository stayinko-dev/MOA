import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch138AdminMetrics, type Batch138AdminMetrics,
} from '../batch/batch138Tools';
import { loadBatch138Data } from './batch138Data';

/** Batch unit 138 admin metrics, split out of adminApi. */
export async function getBatch138Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch138AdminMetrics> {
  const data = await loadBatch138Data(supabase);
  return summarizeBatch138AdminMetrics(data);
}
