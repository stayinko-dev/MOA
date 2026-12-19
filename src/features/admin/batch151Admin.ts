import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch151AdminMetrics, type Batch151AdminMetrics,
} from '../batch/batch151Tools';
import { loadBatch151Data } from './batch151Data';

/** Batch unit 151 admin metrics, split out of adminApi. */
export async function getBatch151Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch151AdminMetrics> {
  const data = await loadBatch151Data(supabase);
  return summarizeBatch151AdminMetrics(data);
}
