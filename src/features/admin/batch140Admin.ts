import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch140AdminMetrics, type Batch140AdminMetrics,
} from '../batch/batch140Tools';
import { loadBatch140Data } from './batch140Data';

/** Batch unit 140 admin metrics, split out of adminApi. */
export async function getBatch140Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch140AdminMetrics> {
  const data = await loadBatch140Data(supabase);
  return summarizeBatch140AdminMetrics(data);
}
