import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch126AdminMetrics, type Batch126AdminMetrics,
} from '../batch/batch126Tools';
import { loadBatch126Data } from './batch126Data';

/** Batch unit 126 admin metrics, split out of adminApi. */
export async function getBatch126Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch126AdminMetrics> {
  const data = await loadBatch126Data(supabase);
  return summarizeBatch126AdminMetrics(data);
}
