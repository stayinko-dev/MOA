import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch158AdminMetrics, type Batch158AdminMetrics,
} from '../batch/batch158Tools';
import { loadBatch158Data } from './batch158Data';

/** Batch unit 158 admin metrics, split out of adminApi. */
export async function getBatch158Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch158AdminMetrics> {
  const data = await loadBatch158Data(supabase);
  return summarizeBatch158AdminMetrics(data);
}
