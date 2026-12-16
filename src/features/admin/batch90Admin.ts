import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH90_ADMIN_UNAVAILABLE, summarizeBatch90AdminMetrics,
  type Batch90AdminMetrics,
} from '../batch/batch90Tools';

/** Batch unit 90 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0.
 *  Challenge titles are read only to pick a representative
 *  internally and are never reported. */
export async function getBatch90Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch90AdminMetrics> {
  const [messageRows, challengeRows, checkinRows,
    profileRows, participantRows, followRows] = await Promise.all([
    supabase.from('messages')
      .select('conversation_id,sender_id,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('challenges')
        .select('id,title,topic,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,title,topic')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,title')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('challenge_id,user_id,created_at,review_status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('challenge_id,user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('profiles')
        .select('id,interests,city,visibility')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,interests,city')
          .limit(10000) as typeof query;
      }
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
    supabase.from('challenge_participants')
      .select('challenge_id,user_id')
      .limit(10000),
    supabase.from('follows')
      .select('follower_id,followed_id,status,created_at')
      .limit(10000),
  ]);
  if (messageRows.error && challengeRows.error && checkinRows.error
    && profileRows.error && participantRows.error
    && followRows.error) {
    return BATCH90_ADMIN_UNAVAILABLE;
  }
  const hasColumn = (
    rows: { error: unknown; data: unknown },
    column: string,
  ) => !rows.error && Array.isArray(rows.data)
    && (rows.data as any[]).every((row) => column in row);
  return summarizeBatch90AdminMetrics({
    messages: messageRows.error || !messageRows.data ? null
      : (messageRows.data as any[]).map((row) => ({
        conversationId: row.conversation_id ?? '',
        senderId: row.sender_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        title: row.title ?? '',
        topic: row.topic ?? '',
        seed: row.is_seed === true,
      })),
    challengeTopicKnown: hasColumn(challengeRows, 'topic'),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        reviewStatus: row.review_status ?? null,
      })),
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        interests: Array.isArray(row.interests) ? row.interests : [],
        city: row.city ?? '',
        visibility: row.visibility ?? null,
      })),
    profileInterestsKnown: hasColumn(profileRows, 'interests'),
    profileCityKnown: hasColumn(profileRows, 'city'),
    participants: participantRows.error || !participantRows.data
      ? null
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
  });
}
