import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch156AdminMetrics, type Batch156AdminMetrics,
} from '../batch/batch156Tools';
import { loadBatch156Data } from './batch156Data';

/** Batch unit 156 admin metrics, split out of adminApi. */
export async function getBatch156Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch156AdminMetrics> {
  const data = await loadBatch156Data(supabase);
  return summarizeBatch156AdminMetrics(data);
}
