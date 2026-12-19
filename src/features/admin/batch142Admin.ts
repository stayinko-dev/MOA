import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch142AdminMetrics, type Batch142AdminMetrics,
} from '../batch/batch142Tools';
import { loadBatch142Data } from './batch142Data';

/** Batch unit 142 admin metrics, split out of adminApi. */
export async function getBatch142Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch142AdminMetrics> {
  const data = await loadBatch142Data(supabase);
  return summarizeBatch142AdminMetrics(data);
}
