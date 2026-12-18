import { getSupabaseClient } from '../../lib/supabase/client';
import type { B130Input } from '../batch/batch130Tools';
import { loadBatch129Data } from './batch129Data';

/** Batch unit 130 admin data: batch 129 rows plus tool counts.
 *  Counts only; unreadable stays null. No bodies, ids or
 *  reasons are read. */
export type Batch130Data = B130Input;
type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

async function countRows(
  supabase: Supabase, table: string, column = 'id',
  filter?: (query: any) => any,
): Promise<number | null> {
  let query = supabase.from(table)
    .select(column, { count: 'exact', head: true });
  if (filter) query = filter(query);
  const { count, error } = await query;
  return error ? null : count ?? null;
}

export async function loadBatch130Data(
  supabase: Supabase,
): Promise<Batch130Data> {
  const [base, challengeAnnouncements, groupPinnedPosts,
    messageReplies, profilesPrimaryInterest, postFeedback,
    pinnedPosts, checkinComments, groupCategorizedPosts,
    groupPhotoPosts, postHashtags, postMentions] = await Promise.all([
    loadBatch129Data(supabase),
    countRows(supabase, 'challenge_announcements'),
    countRows(supabase, 'community_posts', 'id',
      (q) => q.not('pinned_at', 'is', null)),
    countRows(supabase, 'messages', 'id',
      (q) => q.not('reply_to_id', 'is', null)),
    countRows(supabase, 'profiles', 'id',
      (q) => q.not('primary_interest', 'is', null)),
    countRows(supabase, 'post_feedback'),
    countRows(supabase, 'posts', 'id',
      (q) => q.not('pinned_at', 'is', null)),
    countRows(supabase, 'challenge_checkin_comments'),
    countRows(supabase, 'community_posts', 'id',
      (q) => q.not('category', 'is', null)),
    countRows(supabase, 'community_posts', 'id',
      (q) => q.not('photo_path', 'is', null)),
    countRows(supabase, 'post_hashtags', 'post_id'),
    countRows(supabase, 'post_mentions', 'post_id'),
  ]);
  return { ...base, challengeAnnouncements, groupPinnedPosts,
    messageReplies, profilesPrimaryInterest, postFeedback,
    pinnedPosts, checkinComments, groupCategorizedPosts,
    groupPhotoPosts, postHashtags, postMentions };
}
