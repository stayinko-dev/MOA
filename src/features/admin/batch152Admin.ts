import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch152AdminMetrics, type Batch152AdminMetrics,
} from '../batch/batch152Tools';
import { loadBatch152Data } from './batch152Data';

/** Batch unit 152 admin metrics, split out of adminApi. */
export async function getBatch152Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch152AdminMetrics> {
  const data = await loadBatch152Data(supabase);
  return summarizeBatch152AdminMetrics(data);
}
