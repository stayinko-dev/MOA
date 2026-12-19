import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch148AdminMetrics, type Batch148AdminMetrics,
} from '../batch/batch148Tools';
import { loadBatch148Data } from './batch148Data';

/** Batch unit 148 admin metrics, split out of adminApi. */
export async function getBatch148Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch148AdminMetrics> {
  const data = await loadBatch148Data(supabase);
  return summarizeBatch148AdminMetrics(data);
}
