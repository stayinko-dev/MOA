import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch127AdminMetrics, type Batch127AdminMetrics,
} from '../batch/batch127Tools';
import { loadBatch127Data } from './batch127Data';

/** Batch unit 127 admin metrics, split out of adminApi. */
export async function getBatch127Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch127AdminMetrics> {
  const data = await loadBatch127Data(supabase);
  return summarizeBatch127AdminMetrics(data);
}
