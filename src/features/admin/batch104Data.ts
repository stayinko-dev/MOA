import { getSupabaseClient } from '../../lib/supabase/client';
import type { B104ReporterRow } from '../batch/batch104Tools';
import { loadBatch101Data, type Batch101Data } from './batch101Data';

/**
 * Batch unit 104 admin data: the batch 101 rows plus reporter ids
 * from the existing reports table for the reporter-status panel.
 * Reporter rows fail soft to null so the panel shows "preparing"
 * instead of a fake zero. Reporter ids are counted only and are
 * never displayed.
 */
export type Batch104Data = Batch101Data & {
  reporterRows: B104ReporterRow[] | null;
};

type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function loadBatch104Data(
  supabase: Supabase,
): Promise<Batch104Data> {
  const [base, reporterRows] = await Promise.all([
    loadBatch101Data(supabase),
    (async (): Promise<B104ReporterRow[] | null> => {
      const { data, error } = await supabase.from('reports')
        .select('id,reporter_id,target_type,status,created_at')
        .order('created_at', { ascending: false }).limit(1000);
      if (error) return null;
      return (data ?? []).map((row: any) => ({
        id: row.id,
        reporterId: row.reporter_id ?? '',
        targetType: row.target_type ?? '',
        status: row.status ?? '',
        createdAt: row.created_at,
      }));
    })(),
  ]);
  return { ...base, reporterRows };
}
