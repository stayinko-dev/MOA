import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch139AdminMetrics, type Batch139AdminMetrics,
} from '../batch/batch139Tools';
import { loadBatch139Data } from './batch139Data';

/** Batch unit 139 admin metrics, split out of adminApi. */
export async function getBatch139Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch139AdminMetrics> {
  const data = await loadBatch139Data(supabase);
  return summarizeBatch139AdminMetrics(data);
}
