import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH82_ADMIN_UNAVAILABLE, summarizeBatch82AdminMetrics,
  type Batch82AdminMetrics,
} from '../batch/batch82Tools';

/** Batch unit 82 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0. */
export async function getBatch82Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch82AdminMetrics> {
  const [groupRows, eventRows, rsvpRows, reviewRows, followRows,
    boardRows, participantRows, profileRows, checkinRows,
    messageRows] = await Promise.all([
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
      .select('event_id,user_id,status')
      .limit(10000),
    supabase.from('event_reviews')
      .select('id,user_id,created_at')
      .limit(10000),
    supabase.from('follows')
      .select('follower_id,followed_id,status')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_posts')
        .select('id,community_id,user_id,kind,category,created_at')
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
    supabase.from('messages')
      .select('id,conversation_id,sender_id,created_at')
      .limit(10000),
  ]);
  if (groupRows.error && eventRows.error && rsvpRows.error
    && reviewRows.error && followRows.error && boardRows.error
    && participantRows.error && profileRows.error
    && checkinRows.error && messageRows.error) {
    return BATCH82_ADMIN_UNAVAILABLE;
  }
  const hasColumn = (
    rows: { error: unknown; data: unknown },
    column: string,
  ) => !rows.error && Array.isArray(rows.data)
    && (rows.data as any[]).every((row) => column in row);
  return summarizeBatch82AdminMetrics({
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
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    reviews: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        followedId: row.followed_id ?? '',
        status: row.status ?? '',
      })),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        kind: row.kind ?? 'post',
        category: row.category ?? 'general',
        createdAt: row.created_at ?? '',
      })),
    boardCategoryKnown: hasColumn(boardRows, 'category'),
    participants: participantRows.error || !participantRows.data ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        city: row.city ?? '',
        visibility: row.visibility ?? null,
      })),
    profileCityKnown: hasColumn(profileRows, 'city'),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        reviewStatus: row.review_status ?? '',
      })),
    messages: messageRows.error || !messageRows.data ? null
      : (messageRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        conversationId: row.conversation_id ?? '',
        senderId: row.sender_id ?? '',
        createdAt: row.created_at ?? '',
      })),
  });
}
