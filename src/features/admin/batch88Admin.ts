import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH88_ADMIN_UNAVAILABLE, summarizeBatch88AdminMetrics,
  type Batch88AdminMetrics,
} from '../batch/batch88Tools';

/** Batch unit 88 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0.
 *  Group names are scanned for the sample prefix only,
 *  never reported. */
export async function getBatch88Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch88AdminMetrics> {
  const [notificationRows, groupRows, eventRows, reviewRows,
    profileRows, boardRows, cheerRows, checkinRows] =
    await Promise.all([
      supabase.from('notifications')
        .select('id,user_id,actor_id,type,read_at,created_at')
        .limit(10000),
      (async () => {
        let query = await supabase.from('communities')
          .select('id,name,topic,status,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('communities')
            .select('id,name,topic,status')
            .limit(10000) as typeof query;
        }
        if (query.error) {
          query = await supabase.from('communities')
            .select('id,name,status')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      (async () => {
        let query = await supabase.from('community_events')
          .select('id,community_id,starts_at,location,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('community_events')
            .select('id,community_id,starts_at,location')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('event_reviews')
        .select('id,user_id,rating,created_at')
        .limit(10000),
      (async () => {
        let query = await supabase.from('profiles')
          .select('id,interests,visibility')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('profiles')
            .select('id,interests')
            .limit(10000) as typeof query;
        }
        if (query.error) {
          query = await supabase.from('profiles')
            .select('id')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      (async () => {
        let query = await supabase.from('community_posts')
          .select('id,community_id,user_id,created_at,kind,category')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('community_posts')
            .select('id,community_id,user_id,created_at,category')
            .limit(10000) as typeof query;
        }
        if (query.error) {
          query = await supabase.from('community_posts')
            .select('id,community_id,user_id,created_at,kind')
            .limit(10000) as typeof query;
        }
        if (query.error) {
          query = await supabase.from('community_posts')
            .select('id,community_id,user_id,created_at')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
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
  if (notificationRows.error && groupRows.error && eventRows.error
    && reviewRows.error && profileRows.error && boardRows.error
    && cheerRows.error && checkinRows.error) {
    return BATCH88_ADMIN_UNAVAILABLE;
  }
  const hasColumn = (
    rows: { error: unknown; data: unknown },
    column: string,
  ) => !rows.error && Array.isArray(rows.data)
    && (rows.data as any[]).every((row) => column in row);
  return summarizeBatch88AdminMetrics({
    notifications: notificationRows.error || !notificationRows.data
      ? null
      : (notificationRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        actorId: row.actor_id ?? null,
        type: row.type ?? '',
        readAt: row.read_at ?? null,
        createdAt: row.created_at ?? '',
      })),
    groups: groupRows.error || !groupRows.data ? null
      : (groupRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        name: row.name ?? '',
        topic: row.topic ?? '',
        status: row.status ?? '',
        seed: row.is_seed === true,
      })),
    groupTopicKnown: hasColumn(groupRows, 'topic'),
    meetups: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        startsAt: row.starts_at ?? '',
        location: row.location ?? null,
        seed: row.is_seed === true,
      })),
    reviews: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        rating: row.rating ?? 0,
        createdAt: row.created_at ?? '',
      })),
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        interests: Array.isArray(row.interests) ? row.interests : [],
        visibility: row.visibility ?? null,
      })),
    profileInterestsKnown: hasColumn(profileRows, 'interests'),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        kind: row.kind ?? '',
        category: row.category ?? '',
      })),
    boardCategoryKnown: hasColumn(boardRows, 'category'),
    boardKindKnown: hasColumn(boardRows, 'kind'),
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
