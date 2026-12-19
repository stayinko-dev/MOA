import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch159AdminMetrics, type Batch159AdminMetrics,
} from '../batch/batch159Tools';
import { loadBatch159Data } from './batch159Data';

/** Batch unit 159 admin metrics, split out of adminApi. */
export async function getBatch159Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch159AdminMetrics> {
  const data = await loadBatch159Data(supabase);
  return summarizeBatch159AdminMetrics(data);
}
