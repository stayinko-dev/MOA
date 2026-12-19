import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch136AdminMetrics, type Batch136AdminMetrics,
} from '../batch/batch136Tools';
import { loadBatch136Data } from './batch136Data';

/** Batch unit 136 admin metrics, split out of adminApi. */
export async function getBatch136Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch136AdminMetrics> {
  const data = await loadBatch136Data(supabase);
  return summarizeBatch136AdminMetrics(data);
}
