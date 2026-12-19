import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch144AdminMetrics, type Batch144AdminMetrics,
} from '../batch/batch144Tools';
import { loadBatch144Data } from './batch144Data';

/** Batch unit 144 admin metrics, split out of adminApi. */
export async function getBatch144Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch144AdminMetrics> {
  const data = await loadBatch144Data(supabase);
  return summarizeBatch144AdminMetrics(data);
}
