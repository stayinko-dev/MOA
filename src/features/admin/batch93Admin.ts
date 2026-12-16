import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH93_ADMIN_UNAVAILABLE, summarizeBatch93AdminMetrics,
  type Batch93AdminMetrics,
} from '../batch/batch93Tools';

/** Batch unit 93 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0.
 *  Post bodies and meetup titles/descriptions are scanned
 *  for hashtags only, never reported. */
export async function getBatch93Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch93AdminMetrics> {
  const [postRows, challengeRows, checkinRows, profileRows,
    followRows, eventRows, rsvpRows, memberRows,
    participantRows] = await Promise.all([
    (async () => {
      let query = await supabase.from('posts')
        .select('id,user_id,body,created_at,post_topics(topic),post_media(id)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('posts')
          .select('id,user_id,body,created_at,post_topics(topic)')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('posts')
          .select('id,user_id,body,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenges')
        .select('id,topic,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,topic')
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
        .select('id,city,interests,visibility')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,city,interests')
          .limit(10000) as typeof query;
      }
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
      let query = await supabase.from('community_events')
        .select('id,title,starts_at,created_by,is_seed,communities(description)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,title,starts_at,created_by,communities(description)')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,title,starts_at,created_by')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    supabase.from('community_members')
      .select('community_id,user_id,status')
      .limit(10000),
    supabase.from('challenge_participants')
      .select('challenge_id,user_id')
      .limit(10000),
  ]);
  if (postRows.error && challengeRows.error && checkinRows.error
    && profileRows.error && followRows.error && eventRows.error
    && rsvpRows.error && memberRows.error
    && participantRows.error) {
    return BATCH93_ADMIN_UNAVAILABLE;
  }
  const hasColumn = (
    rows: { error: unknown; data: unknown },
    column: string,
  ) => !rows.error && Array.isArray(rows.data)
    && (rows.data as any[]).every((row) => column in row);
  return summarizeBatch93AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        authorId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
        topics: Array.isArray(row.post_topics)
          ? row.post_topics.map((item: any) => item?.topic ?? '')
          : [],
        photoCount: Array.isArray(row.post_media)
          ? row.post_media.length : 0,
      })),
    postTopicsKnown: hasColumn(postRows, 'post_topics'),
    postMediaKnown: hasColumn(postRows, 'post_media'),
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
        reviewStatus: row.review_status ?? null,
      })),
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        city: row.city ?? '',
        interests: Array.isArray(row.interests)
          ? row.interests as string[] : [],
        visibility: row.visibility ?? null,
      })),
    profileCityKnown: hasColumn(profileRows, 'city'),
    profileInterestsKnown: hasColumn(profileRows, 'interests'),
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        followedId: row.followed_id ?? '',
        status: row.status ?? '',
      })),
    meetups: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => {
        const community = Array.isArray(row.communities)
          ? row.communities[0] : row.communities;
        return {
          id: row.id ?? '',
          title: row.title ?? '',
          description: community?.description ?? '',
          startsAt: row.starts_at ?? '',
          createdBy: row.created_by ?? '',
          seed: row.is_seed === true,
        };
      }),
    meetupDescriptionKnown: hasColumn(eventRows, 'communities'),
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    members: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    participants: participantRows.error || !participantRows.data
      ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
  });
}
