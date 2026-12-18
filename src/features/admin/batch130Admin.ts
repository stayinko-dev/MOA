import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch130AdminMetrics, type Batch130AdminMetrics,
} from '../batch/batch130Tools';
import { loadBatch130Data } from './batch130Data';

/** Batch unit 130 admin metrics, split out of adminApi. */
export async function getBatch130Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch130AdminMetrics> {
  const data = await loadBatch130Data(supabase);
  return summarizeBatch130AdminMetrics(data);
}
