import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch155AdminMetrics, type Batch155AdminMetrics,
} from '../batch/batch155Tools';
import { loadBatch155Data } from './batch155Data';

/** Batch unit 155 admin metrics, split out of adminApi. */
export async function getBatch155Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch155AdminMetrics> {
  const data = await loadBatch155Data(supabase);
  return summarizeBatch155AdminMetrics(data);
}
