import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch132AdminMetrics, type Batch132AdminMetrics,
} from '../batch/batch132Tools';
import { loadBatch132Data } from './batch132Data';

/** Batch unit 132 admin metrics, split out of adminApi. */
export async function getBatch132Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch132AdminMetrics> {
  const data = await loadBatch132Data(supabase);
  return summarizeBatch132AdminMetrics(data);
}
