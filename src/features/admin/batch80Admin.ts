import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH80_ADMIN_UNAVAILABLE, summarizeBatch80AdminMetrics,
  type Batch80AdminMetrics,
} from '../batch/batch80Tools';

/** Batch unit 80 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0. */
export async function getBatch80Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch80AdminMetrics> {
  const [challengeRows, checkinRows, eventRows, participantRows,
    followRows] = await Promise.all([
    (async () => {
      let query = await supabase.from('challenges')
        .select('id,starts_on,ends_on,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,starts_on,ends_on')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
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
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,topic,starts_at,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,topic,starts_at')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('challenge_participants')
      .select('challenge_id,user_id')
      .limit(10000),
    (async () => {
      let query = await supabase.from('follows')
        .select('follower_id,followed_id,status,created_at')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('follows')
          .select('follower_id,followed_id,status')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (challengeRows.error && checkinRows.error && eventRows.error
    && participantRows.error && followRows.error) {
    return BATCH80_ADMIN_UNAVAILABLE;
  }
  const meetupTopicKnown = !eventRows.error
    && (eventRows.data ?? []).every((row: any) => 'topic' in row);
  const followDateKnown = !followRows.error
    && (followRows.data ?? []).every((row: any) => 'created_at' in row);
  return summarizeBatch80AdminMetrics({
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
        seed: row.is_seed === true,
      })),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        reviewStatus: row.review_status ?? '',
      })),
    meetups: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        topic: row.topic ?? '',
        startsAt: row.starts_at ?? '',
        seed: row.is_seed === true,
      })),
    meetupTopicKnown,
    participants: participantRows.error || !participantRows.data ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        followedId: row.followed_id ?? '',
        status: row.status ?? '',
        createdAt: row.created_at ?? '',
      })),
    followDateKnown,
  });
}
