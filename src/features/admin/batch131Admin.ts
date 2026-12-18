import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch131AdminMetrics, type Batch131AdminMetrics,
} from '../batch/batch131Tools';
import { loadBatch131Data } from './batch131Data';

/** Batch unit 131 admin metrics, split out of adminApi. */
export async function getBatch131Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch131AdminMetrics> {
  const data = await loadBatch131Data(supabase);
  return summarizeBatch131AdminMetrics(data);
}
