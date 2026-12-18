import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch129AdminMetrics, type Batch129AdminMetrics,
} from '../batch/batch129Tools';
import { loadBatch129Data } from './batch129Data';

/** Batch unit 129 admin metrics, split out of adminApi. */
export async function getBatch129Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch129AdminMetrics> {
  const data = await loadBatch129Data(supabase);
  return summarizeBatch129AdminMetrics(data);
}
