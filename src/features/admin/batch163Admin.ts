import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeBatch163AdminMetrics, type Batch163AdminMetrics,
} from '../batch/batch163Tools';
import { loadBatch163Data } from './batch163Data';

/** Batch unit 163 admin metrics, split out of adminApi. */
export async function getBatch163Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch163AdminMetrics> {
  const data = await loadBatch163Data(supabase);
  return summarizeBatch163AdminMetrics(data);
}
