import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH96_ADMIN_UNAVAILABLE, summarizeBatch96AdminMetrics,
  type Batch96AdminMetrics,
} from '../batch/batch96Tools';

/** Batch unit 96 admin metrics, split out of adminApi so
 *  the admin chunk stays under its bundle ceiling. Counts
 *  only; unreadable tables or columns stay null, never a
 *  fake 0. Meetup, board and notification text is scanned
 *  for hashtags only, never reported. */
export async function getBatch96Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch96AdminMetrics> {
  const [eventRows, rsvpRows, challengeRows, checkinRows,
    profileRows, reviewRows, followRows, boardRows,
    cheerRows, notificationRows] = await Promise.all([
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,title,starts_at,is_seed,communities(description)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,title,starts_at,communities(description)')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,title,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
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
        .select('id,challenge_id,user_id,created_at,review_status,photo_path')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('id,challenge_id,user_id,created_at,photo_path')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('id,challenge_id,user_id,created_at')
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
    supabase.from('event_reviews')
      .select('id,user_id,rating,created_at')
      .limit(10000),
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
    supabase.from('challenge_checkin_comments')
      .select('id,checkin_id,user_id,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('notifications')
        .select('id,type,read_at,created_at,posts(body),community_events(title),communities(name),challenges(title)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('notifications')
          .select('id,type,read_at,created_at,posts(body),community_events(title)')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (eventRows.error && rsvpRows.error && challengeRows.error
    && checkinRows.error && profileRows.error && reviewRows.error
    && followRows.error && boardRows.error && cheerRows.error
    && notificationRows.error) {
    return BATCH96_ADMIN_UNAVAILABLE;
  }
  const hasColumn = (
    rows: { error: unknown; data: unknown },
    column: string,
  ) => !rows.error && Array.isArray(rows.data)
    && (rows.data as any[]).every((row) => column in row);
  return summarizeBatch96AdminMetrics({
    meetups: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => {
        const community = Array.isArray(row.communities)
          ? row.communities[0] : row.communities;
        return {
          id: row.id ?? '',
          title: row.title ?? '',
          description: (community?.description as string) ?? '',
          startsAt: row.starts_at ?? '',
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
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        topic: row.topic ?? '',
        seed: row.is_seed === true,
      })),
    challengeTopicKnown: hasColumn(challengeRows, 'topic'),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        reviewStatus: row.review_status ?? null,
        photoPath: row.photo_path ?? null,
      })),
    checkinPhotoKnown: hasColumn(checkinRows, 'photo_path'),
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
    reviews: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        rating: row.rating ?? 0,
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
        userId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
        kind: row.kind ?? 'post',
        category: row.category ?? 'general',
        photoPath: row.photo_path ?? null,
      })),
    boardCategoryKnown: hasColumn(boardRows, 'category'),
    cheers: cheerRows.error || !cheerRows.data ? null
      : (cheerRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        checkinId: row.checkin_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    notifications: notificationRows.error || !notificationRows.data
      ? null
      : (notificationRows.data as any[]).map((row) => {
        const post = Array.isArray(row.posts)
          ? row.posts[0] : row.posts;
        const event = Array.isArray(row.community_events)
          ? row.community_events[0] : row.community_events;
        const community = Array.isArray(row.communities)
          ? row.communities[0] : row.communities;
        const challenge = Array.isArray(row.challenges)
          ? row.challenges[0] : row.challenges;
        const excerpt = typeof post?.body === 'string'
          ? post.body.trim().slice(0, 80) : '';
        return {
          id: row.id ?? '',
          type: row.type ?? '',
          targetLabel: event?.title || community?.name
            || challenge?.title || excerpt || null,
          read: Boolean(row.read_at),
          createdAt: row.created_at ?? '',
        };
      }),
  });
}
