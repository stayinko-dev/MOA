import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH92_ADMIN_UNAVAILABLE, summarizeBatch92AdminMetrics,
  type Batch92AdminMetrics,
} from '../batch/batch92Tools';

/** Batch unit 92 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0.
 *  Board post and comment bodies are scanned for hashtags
 *  only, never reported. */
export async function getBatch92Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch92AdminMetrics> {
  const [postRows, eventRows, rsvpRows, reviewRows,
    profileRows, followRows, boardRows, checkinRows,
    commentRows] = await Promise.all([
    supabase.from('posts')
      .select('id,user_id,created_at')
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
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    supabase.from('event_reviews')
      .select('id,event_id,user_id,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('profiles')
        .select('id,city,visibility')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,city')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('follows')
      .select('follower_id,followed_id,status')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_posts')
        .select('id,body,created_at,kind')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('id,body,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('id,user_id,created_at,review_status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('id,user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('comments')
      .select('id,user_id,body,created_at')
      .limit(10000),
  ]);
  if (postRows.error && eventRows.error && rsvpRows.error
    && reviewRows.error && profileRows.error && followRows.error
    && boardRows.error && checkinRows.error && commentRows.error) {
    return BATCH92_ADMIN_UNAVAILABLE;
  }
  const hasColumn = (
    rows: { error: unknown; data: unknown },
    column: string,
  ) => !rows.error && Array.isArray(rows.data)
    && (rows.data as any[]).every((row) => column in row);
  return summarizeBatch92AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        authorId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    meetups: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => {
        const community = Array.isArray(row.communities)
          ? row.communities[0] : row.communities;
        return {
          id: row.id ?? '',
          topic: community?.topic ?? '',
          startsAt: row.starts_at ?? '',
          location: row.location ?? null,
          seed: row.is_seed === true,
        };
      }),
    meetupTopicKnown: hasColumn(eventRows, 'communities'),
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    reviews: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        city: row.city ?? '',
        visibility: row.visibility ?? null,
      })),
    profileCityKnown: hasColumn(profileRows, 'city'),
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        followedId: row.followed_id ?? '',
        status: row.status ?? '',
      })),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
        kind: row.kind ?? 'post',
      })),
    boardKindKnown: hasColumn(boardRows, 'kind'),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        reviewStatus: row.review_status ?? null,
      })),
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        authorId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
      })),
  });
}
