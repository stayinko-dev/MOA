import { getSupabaseClient } from '../../lib/supabase/client';
import type { B123Input } from '../batch/batch123Tools';
import { loadBatch122Data } from './batch122Data';

/**
 * Batch unit 123 admin data: batch 122 rows plus topic, video
 * media, profile-field, report, block and audit counts. Counts
 * only; every extra source fails soft to null so panels show
 * "preparing" instead of a fake zero. Search terms, profile
 * contents, report reasons and member ids are never read.
 */
export type Batch123Data = B123Input;

type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

async function countRows(
  supabase: Supabase, table: string,
  filter?: (query: any) => any,
  column = 'id',
): Promise<number | null> {
  let query = supabase.from(table)
    .select(column, { count: 'exact', head: true });
  if (filter) query = filter(query);
  const { count, error } = await query;
  return error ? null : count ?? null;
}

const since30d = () =>
  new Date(Date.now() - 30 * 86_400_000).toISOString();

export async function loadBatch123Data(
  supabase: Supabase,
): Promise<Batch123Data> {
  const recent = (q: any) => q.gte('created_at', since30d());
  const video = (q: any) => q.eq('media_type', 'video');
  const [base, topicsTotal, shortsTotal, shorts30d,
    profilesWithAvatar, profilesWithBio, profilesWithCity,
    reportsTotal, reports30d, blocks30d, audit30d] =
    await Promise.all([
      loadBatch122Data(supabase),
      countRows(supabase, 'post_topics', undefined, 'post_id'),
      countRows(supabase, 'post_media', video),
      countRows(supabase, 'post_media', (q) => recent(video(q))),
      countRows(supabase, 'profiles',
        (q) => q.not('avatar_path', 'is', null)),
      countRows(supabase, 'profiles', (q) => q.neq('bio', '')),
      countRows(supabase, 'profiles',
        (q) => q.not('city', 'is', null)),
      countRows(supabase, 'reports'),
      countRows(supabase, 'reports', recent),
      countRows(supabase, 'blocks', recent, 'blocker_id'),
      countRows(supabase, 'admin_audit_log', recent),
    ]);
  return {
    ...base, topicsTotal, shortsTotal, shorts30d,
    profilesWithAvatar, profilesWithBio, profilesWithCity,
    reportsTotal, reports30d, blocks30d, audit30d,
  };
}
