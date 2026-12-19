import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch149AdminMetrics, type Batch149AdminMetrics,
} from '../batch/batch149Tools';
import { loadBatch149Data } from './batch149Data';

/** Batch unit 149 admin metrics, split out of adminApi. */
export async function getBatch149Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch149AdminMetrics> {
  const data = await loadBatch149Data(supabase);
  return summarizeBatch149AdminMetrics(data);
}
