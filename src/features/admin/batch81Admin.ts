import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH81_ADMIN_UNAVAILABLE, summarizeBatch81AdminMetrics,
  type Batch81AdminMetrics,
} from '../batch/batch81Tools';

/** Batch unit 81 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0. */
export async function getBatch81Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch81AdminMetrics> {
  const [postRows, challengeRows, participantRows, profileRows,
    rsvpRows, followRows, memberRows, checkinRows,
    notificationRows] = await Promise.all([
    (async () => {
      let query = await supabase.from('posts')
        .select('id,user_id,body,created_at,scheduled_at')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('posts')
          .select('id,user_id,body,created_at')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('posts')
          .select('id,user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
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
      let query = await supabase.from('challenge_participants')
        .select('challenge_id,user_id,joined_at')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_participants')
          .select('challenge_id,user_id')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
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
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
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
    (async () => {
      let query = await supabase.from('community_members')
        .select('community_id,user_id,status,created_at')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_members')
          .select('community_id,user_id,status')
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
    supabase.from('notifications')
      .select('id,user_id,type,read_at,created_at')
      .limit(10000),
  ]);
  if (postRows.error && challengeRows.error && participantRows.error
    && profileRows.error && rsvpRows.error && followRows.error
    && memberRows.error && checkinRows.error
    && notificationRows.error) {
    return BATCH81_ADMIN_UNAVAILABLE;
  }
  const hasColumn = (
    rows: { error: unknown; data: unknown },
    column: string,
  ) => !rows.error && Array.isArray(rows.data)
    && (rows.data as any[]).every((row) => column in row);
  return summarizeBatch81AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
        scheduledAt: row.scheduled_at ?? null,
      })),
    postBodyKnown: hasColumn(postRows, 'body'),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        seed: row.is_seed === true,
      })),
    participants: participantRows.error || !participantRows.data ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
        joinedAt: row.joined_at ?? '',
      })),
    participantDateKnown: hasColumn(participantRows, 'joined_at'),
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        city: row.city ?? '',
        visibility: row.visibility ?? null,
      })),
    profileCityKnown: hasColumn(profileRows, 'city'),
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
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
    followDateKnown: hasColumn(followRows, 'created_at'),
    members: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
        joinedAt: row.created_at ?? '',
      })),
    memberDateKnown: hasColumn(memberRows, 'created_at'),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        reviewStatus: row.review_status ?? '',
      })),
    notifications: notificationRows.error || !notificationRows.data
      ? null
      : (notificationRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        type: row.type ?? '',
        read: row.read_at != null,
        createdAt: row.created_at ?? '',
      })),
  });
}
