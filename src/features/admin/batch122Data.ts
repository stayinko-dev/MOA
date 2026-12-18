import { getSupabaseClient } from '../../lib/supabase/client';
import type { B122Input } from '../batch/batch122Tools';
import { loadBatch121Data } from './batch121Data';

/**
 * Batch unit 122 admin data: batch 121 rows plus total and 30-day
 * counts for comments, likes, saves, follows, messages and
 * notifications. Counts only; every extra source fails soft to
 * null so panels show "preparing" instead of a fake zero. Message
 * bodies and member ids are never read. Saved posts are private
 * per member, so save counts cover only readable rows.
 */
export type Batch122Data = B122Input;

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

export async function loadBatch122Data(
  supabase: Supabase,
): Promise<Batch122Data> {
  const recent = (q: any) => q.gte('created_at', since30d());
  const [base, commentsTotal, likesTotal, savesTotal, saves30d,
    followsTotal, follows30d, messagesTotal, messages30d,
    notificationsTotal, notifications30d,
    notificationsUnread30d] = await Promise.all([
    loadBatch121Data(supabase),
    countRows(supabase, 'comments'),
    // likes/saved_posts/follows have no id column; count by key.
    countRows(supabase, 'likes', undefined, 'post_id'),
    countRows(supabase, 'saved_posts', undefined, 'post_id'),
    countRows(supabase, 'saved_posts', recent, 'post_id'),
    countRows(supabase, 'follows', undefined, 'follower_id'),
    countRows(supabase, 'follows', recent, 'follower_id'),
    countRows(supabase, 'messages'),
    countRows(supabase, 'messages', recent),
    countRows(supabase, 'notifications'),
    countRows(supabase, 'notifications', recent),
    countRows(supabase, 'notifications',
      (q) => recent(q).is('read_at', null)),
  ]);
  return {
    ...base, commentsTotal, likesTotal, savesTotal, saves30d,
    followsTotal, follows30d, messagesTotal, messages30d,
    notificationsTotal, notifications30d, notificationsUnread30d,
  };
}
