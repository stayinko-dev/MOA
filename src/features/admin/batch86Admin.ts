import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH86_ADMIN_UNAVAILABLE, summarizeBatch86AdminMetrics,
  type Batch86AdminMetrics,
} from '../batch/batch86Tools';

/** Batch unit 86 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0. */
export async function getBatch86Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch86AdminMetrics> {
  const [followRows, groupRows, eventRows, rsvpRows, reviewRows,
    boardRows, participantRows, challengeRows, checkinRows] =
    await Promise.all([
      supabase.from('follows')
        .select('follower_id,followed_id,status,created_at')
        .limit(10000),
      (async () => {
        let query = await supabase.from('communities')
          .select('id,topic,status,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('communities')
            .select('id,status,is_seed')
            .limit(10000) as typeof query;
        }
        if (query.error) {
          query = await supabase.from('communities')
            .select('id,status')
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
      supabase.from('event_rsvps')
        .select('event_id,status')
        .limit(10000),
      (async () => {
        let query = await supabase.from('event_reviews')
          .select('id,user_id,created_at,profiles(city,visibility)')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('event_reviews')
            .select('id,user_id,created_at')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      (async () => {
        let query = await supabase.from('community_posts')
          .select('id,community_id,user_id,created_at,kind')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('community_posts')
            .select('id,community_id,user_id,created_at')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('challenge_participants')
        .select('challenge_id,user_id')
        .limit(10000),
      (async () => {
        let query = await supabase.from('challenges')
          .select('id,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('challenges')
            .select('id')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      (async () => {
        let query = await supabase.from('challenge_checkins')
          .select('id,user_id,challenge_id,created_at,review_status')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('challenge_checkins')
            .select('id,user_id,challenge_id,created_at')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
    ]);
  if (followRows.error && groupRows.error && eventRows.error
    && rsvpRows.error && reviewRows.error && boardRows.error
    && participantRows.error && challengeRows.error
    && checkinRows.error) {
    return BATCH86_ADMIN_UNAVAILABLE;
  }
  const hasColumn = (
    rows: { error: unknown; data: unknown },
    column: string,
  ) => !rows.error && Array.isArray(rows.data)
    && (rows.data as any[]).every((row) => column in row);
  const profileOf = (row: any) => Array.isArray(row.profiles)
    ? row.profiles[0] : row.profiles;
  return summarizeBatch86AdminMetrics({
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        followedId: row.followed_id ?? '',
        status: row.status ?? '',
        createdAt: row.created_at ?? '',
      })),
    groups: groupRows.error || !groupRows.data ? null
      : (groupRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        topic: row.topic ?? '',
        status: row.status ?? '',
        seed: row.is_seed === true,
      })),
    groupTopicKnown: hasColumn(groupRows, 'topic'),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        startsAt: row.starts_at ?? '',
        location: row.location ?? null,
        seed: row.is_seed === true,
      })),
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        status: row.status ?? '',
      })),
    reviews: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        city: profileOf(row)?.city ?? '',
        visibility: profileOf(row)?.visibility ?? null,
      })),
    reviewCityKnown: hasColumn(reviewRows, 'profiles'),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        kind: row.kind ?? '',
      })),
    boardKindKnown: hasColumn(boardRows, 'kind'),
    participants: participantRows.error || !participantRows.data ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        seed: row.is_seed === true,
      })),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        challengeId: row.challenge_id ?? '',
        createdAt: row.created_at ?? '',
        reviewStatus: row.review_status ?? '',
      })),
  });
}
