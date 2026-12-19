import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch141AdminMetrics, type Batch141AdminMetrics,
} from '../batch/batch141Tools';
import { loadBatch141Data } from './batch141Data';

/** Batch unit 141 admin metrics, split out of adminApi. */
export async function getBatch141Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch141AdminMetrics> {
  const data = await loadBatch141Data(supabase);
  return summarizeBatch141AdminMetrics(data);
}
