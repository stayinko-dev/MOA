import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH98_ADMIN_UNAVAILABLE, summarizeBatch98AdminMetrics,
  type Batch98AdminMetrics,
} from '../batch/batch98Tools';

/** Batch unit 98 admin metrics, split out of adminApi so
 *  the admin chunk stays under its bundle ceiling. Counts
 *  only; unreadable tables or columns stay null, never a
 *  fake 0. Challenge, board and post text is scanned for
 *  hashtags only, never reported. */
export async function getBatch98Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch98AdminMetrics> {
  const [challengeRows, participantRows, eventRows, rsvpRows,
    profileRows, followRows, reviewRows, boardRows,
    checkinRows, cheerRows, postRows] = await Promise.all([
    (async () => {
      let query = await supabase.from('challenges')
        .select('id,title,description,starts_on,ends_on,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,title,description,starts_on,ends_on')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,title')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('challenge_participants')
      .select('challenge_id,user_id')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,title,starts_at,location,is_seed,communities(topic)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,title,starts_at,location,is_seed,communities(topic)')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,title,starts_at,location,communities(topic)')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,title,starts_at,location')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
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
    (async () => {
      let query = await supabase.from('follows')
        .select('follower_id,followed_id,status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('follows')
          .select('follower_id,followed_id')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_reviews')
      .select('id,user_id,rating,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_posts')
        .select('id,user_id,body,created_at,kind,category,photo_path')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('id,user_id,body,created_at,kind,category')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('id,user_id,body,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('id,user_id,review_status,photo_path')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('id,user_id,photo_path')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('id,user_id')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('challenge_checkin_comments')
      .select('id,checkin_id,user_id,created_at')
      .limit(10000),
    supabase.from('posts')
      .select('id,user_id,body,created_at')
      .limit(10000),
  ]);
  if (challengeRows.error && participantRows.error
    && eventRows.error && rsvpRows.error && profileRows.error
    && followRows.error && reviewRows.error && boardRows.error
    && checkinRows.error && cheerRows.error && postRows.error) {
    return BATCH98_ADMIN_UNAVAILABLE;
  }
  const hasColumn = (
    rows: { error: unknown; data: unknown },
    column: string,
  ) => !rows.error && Array.isArray(rows.data)
    && (rows.data as any[]).every((row) => column in row);
  return summarizeBatch98AdminMetrics({
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        title: row.title ?? '',
        description: row.description ?? '',
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
        seed: row.is_seed === true,
      })),
    challengeDatesKnown: hasColumn(challengeRows, 'starts_on')
      && hasColumn(challengeRows, 'ends_on'),
    participants: participantRows.error || !participantRows.data
      ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    meetups: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        topic: row.communities?.topic ?? '',
        title: row.title ?? '',
        startsAt: row.starts_at ?? '',
        location: row.location ?? null,
        seed: row.is_seed === true,
      })),
    meetupTopicKnown: hasColumn(eventRows, 'communities'),
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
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
    reviews: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        rating: row.rating ?? 0,
        createdAt: row.created_at ?? '',
      })),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
        kind: row.kind ?? 'post',
        category: row.category ?? 'general',
        photoPath: row.photo_path ?? null,
      })),
    boardCategoryKnown: hasColumn(boardRows, 'category'),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        photoPath: row.photo_path ?? null,
        reviewStatus: row.review_status ?? null,
      })),
    cheers: cheerRows.error || !cheerRows.data ? null
      : (cheerRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        checkinId: row.checkin_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        authorId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
      })),
  });
}
