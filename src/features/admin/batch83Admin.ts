import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH83_ADMIN_UNAVAILABLE, summarizeBatch83AdminMetrics,
  type Batch83AdminMetrics,
} from '../batch/batch83Tools';

/** Batch unit 83 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0. */
export async function getBatch83Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch83AdminMetrics> {
  const [postRows, topicRows, commentRows, eventRows, rsvpRows,
    memberRows, followRows, cheerRows, checkinRows] =
    await Promise.all([
      supabase.from('posts')
        .select('id,user_id,created_at')
        .limit(10000),
      supabase.from('post_topics')
        .select('post_id,topic')
        .limit(10000),
      supabase.from('comments')
        .select('id,post_id,created_at')
        .limit(10000),
      (async () => {
        let query = await supabase.from('community_events')
          .select('id,starts_at,location,is_seed,communities(topic)')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('community_events')
            .select('id,starts_at,location,communities(topic)')
            .limit(10000) as typeof query;
        }
        if (query.error) {
          query = await supabase.from('community_events')
            .select('id,starts_at,location')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      (async () => {
        let query = await supabase.from('event_rsvps')
          .select(
            'event_id,user_id,status,created_at,'
            + 'profiles(interests,visibility)')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('event_rsvps')
            .select('event_id,user_id,status,created_at')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('community_members')
        .select('community_id,user_id,status')
        .limit(10000),
      supabase.from('follows')
        .select('follower_id,followed_id,status,created_at')
        .limit(10000),
      supabase.from('challenge_checkin_comments')
        .select('id,checkin_id,user_id,created_at')
        .limit(10000),
      (async () => {
        let query = await supabase.from('challenge_checkins')
          .select('id,user_id,review_status')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('challenge_checkins')
            .select('id,user_id')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
    ]);
  if (postRows.error && topicRows.error && commentRows.error
    && eventRows.error && rsvpRows.error && memberRows.error
    && followRows.error && cheerRows.error && checkinRows.error) {
    return BATCH83_ADMIN_UNAVAILABLE;
  }
  const hasColumn = (
    rows: { error: unknown; data: unknown },
    column: string,
  ) => !rows.error && Array.isArray(rows.data)
    && (rows.data as any[]).every((row) => column in row);
  const profileOf = (row: any) => Array.isArray(row.profiles)
    ? row.profiles[0] : row.profiles;
  return summarizeBatch83AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    postTopics: topicRows.error || !topicRows.data ? null
      : (topicRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        topic: row.topic ?? '',
      })),
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        postId: row.post_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        topic: (Array.isArray(row.communities)
          ? row.communities[0]?.topic : row.communities?.topic) ?? '',
        startsAt: row.starts_at ?? '',
        location: row.location ?? null,
        seed: row.is_seed === true,
      })),
    eventTopicKnown: hasColumn(eventRows, 'communities'),
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
        createdAt: row.created_at ?? '',
        interests: Array.isArray(profileOf(row)?.interests)
          ? profileOf(row).interests : [],
        visibility: profileOf(row)?.visibility ?? null,
      })),
    rsvpInterestsKnown: hasColumn(rsvpRows, 'profiles'),
    members: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        followedId: row.followed_id ?? '',
        status: row.status ?? '',
        createdAt: row.created_at ?? '',
      })),
    cheers: cheerRows.error || !cheerRows.data ? null
      : (cheerRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        checkinId: row.checkin_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        reviewStatus: row.review_status ?? '',
      })),
  });
}
