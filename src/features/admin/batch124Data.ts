import { getSupabaseClient } from '../../lib/supabase/client';
import type { B124Input } from '../batch/batch124Tools';
import { loadBatch123Data } from './batch123Data';

/** Batch unit 124 admin data: batch 123 rows plus 90-day-old and
 *  expired/ended counts. Counts only; unreadable stays null. */
export type Batch124Data = B124Input;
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

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString();

export async function loadBatch124Data(
  supabase: Supabase,
): Promise<Batch124Data> {
  const old90 = (q: any) => q.lt('created_at', daysAgo(90));
  const today = new Date().toISOString().slice(0, 10);
  const [base, profilesOld90, groupsOld90, meetupsPast,
    challengesEnded, postsOld90, commentsOld90,
    notificationsOld90, supportOld90, supportOpenOld90] =
    await Promise.all([
      loadBatch123Data(supabase),
      countRows(supabase, 'profiles', old90),
      countRows(supabase, 'communities', old90),
      countRows(supabase, 'community_events',
        (q) => q.lt('starts_at', new Date().toISOString())),
      countRows(supabase, 'challenges',
        (q) => q.lt('ends_on', today)),
      countRows(supabase, 'posts', old90),
      countRows(supabase, 'comments', old90),
      countRows(supabase, 'notifications', old90),
      countRows(supabase, 'support_requests', old90),
      countRows(supabase, 'support_requests',
        (q) => old90(q).eq('status', 'open')),
    ]);
  return {
    ...base, profilesOld90, groupsOld90, meetupsPast,
    challengesEnded, postsOld90, commentsOld90,
    notificationsOld90, supportOld90, supportOpenOld90,
  };
}
