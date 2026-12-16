import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH87_ADMIN_UNAVAILABLE, summarizeBatch87AdminMetrics,
  type Batch87AdminMetrics,
} from '../batch/batch87Tools';

/** Batch unit 87 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0.
 *  Post bodies are scanned for hashtags only, never reported. */
export async function getBatch87Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch87AdminMetrics> {
  const [postRows, commentRows, challengeRows, checkinRows,
    profileRows, followRows, rsvpRows, eventRows, memberRows,
    groupRows, boardRows] = await Promise.all([
    supabase.from('posts')
      .select('id,user_id,body,created_at')
      .limit(10000),
    supabase.from('comments')
      .select('post_id')
      .limit(10000),
    (async () => {
      let query = await supabase.from('challenges')
        .select('id,topic,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,is_seed')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id')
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
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,community_id,starts_at,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,community_id,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('community_members')
        .select('community_id,user_id,status,created_at,profiles(city,visibility)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_members')
          .select('community_id,user_id,status,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('communities')
        .select('id,status,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('communities')
          .select('id,status')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('community_posts')
        .select('community_id,created_at,kind')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('community_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (postRows.error && commentRows.error && challengeRows.error
    && checkinRows.error && profileRows.error && followRows.error
    && rsvpRows.error && eventRows.error && memberRows.error
    && groupRows.error && boardRows.error) {
    return BATCH87_ADMIN_UNAVAILABLE;
  }
  const hasColumn = (
    rows: { error: unknown; data: unknown },
    column: string,
  ) => !rows.error && Array.isArray(rows.data)
    && (rows.data as any[]).every((row) => column in row);
  const profileOf = (row: any) => Array.isArray(row.profiles)
    ? row.profiles[0] : row.profiles;
  return summarizeBatch87AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
      })),
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
      })),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        topic: row.topic ?? '',
        seed: row.is_seed === true,
      })),
    challengeTopicKnown: hasColumn(challengeRows, 'topic'),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        reviewStatus: row.review_status ?? '',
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
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        startsAt: row.starts_at ?? '',
        seed: row.is_seed === true,
      })),
    members: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
        joinedAt: row.created_at ?? '',
        city: profileOf(row)?.city ?? '',
        visibility: profileOf(row)?.visibility ?? null,
      })),
    memberCityKnown: hasColumn(memberRows, 'profiles'),
    groups: groupRows.error || !groupRows.data ? null
      : (groupRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        status: row.status ?? '',
        seed: row.is_seed === true,
      })),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        createdAt: row.created_at ?? '',
        kind: row.kind ?? '',
      })),
    boardKindKnown: hasColumn(boardRows, 'kind'),
  });
}
