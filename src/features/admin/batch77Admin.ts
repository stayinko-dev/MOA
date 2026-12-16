import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH77_ADMIN_UNAVAILABLE, summarizeBatch77AdminMetrics,
  type Batch77AdminMetrics,
} from '../batch/batch77Tools';

/** Batch unit 77 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0. */
export async function getBatch77Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch77AdminMetrics> {
  const [postRows, topicRows, mediaRows, challengeRows, reviewRows,
    memberRows, cheerRows, checkinRows] = await Promise.all([
    supabase.from('posts')
      .select('id,user_id,created_at')
      .limit(10000),
    supabase.from('post_topics')
      .select('post_id,topic')
      .limit(10000),
    (async () => {
      let query = await supabase.from('post_media')
        .select('post_id,media_type')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('post_media')
          .select('post_id')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenges')
        .select('id,topic,starts_on,ends_on,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,topic,starts_on,ends_on')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,starts_on,ends_on')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_reviews')
      .select('id,user_id,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_members')
        .select('community_id,user_id,status,profiles(city,visibility)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_members')
          .select('community_id,user_id,status')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('challenge_checkin_comments')
      .select('id,user_id,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('id,challenge_id,user_id,created_at,review_status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('id,challenge_id,user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (postRows.error && topicRows.error && mediaRows.error
    && challengeRows.error && reviewRows.error && memberRows.error
    && cheerRows.error && checkinRows.error) {
    return BATCH77_ADMIN_UNAVAILABLE;
  }
  const mediaTypeKnown = !mediaRows.error
    && (mediaRows.data ?? []).every((row: any) => 'media_type' in row);
  const challengeTopicKnown = !challengeRows.error
    && (challengeRows.data ?? []).every((row: any) => 'topic' in row);
  const memberCityKnown = !memberRows.error
    && (memberRows.data ?? []).every((row: any) => 'profiles' in row);
  return summarizeBatch77AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    topics: topicRows.error || !topicRows.data ? null
      : (topicRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        topic: row.topic ?? '',
      })),
    media: mediaRows.error || !mediaRows.data ? null
      : (mediaRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        mediaType: row.media_type ?? '',
      })),
    mediaTypeKnown,
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        topic: row.topic ?? '',
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
        seed: row.is_seed === true,
      })),
    challengeTopicKnown,
    reviews: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    members: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
        city: row.profiles?.city ?? '',
        visibility: row.profiles?.visibility ?? null,
      })),
    memberCityKnown,
    cheers: cheerRows.error || !cheerRows.data ? null
      : (cheerRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        reviewStatus: row.review_status ?? '',
      })),
  });
}

