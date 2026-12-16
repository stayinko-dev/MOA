import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH85_ADMIN_UNAVAILABLE, summarizeBatch85AdminMetrics,
  type Batch85AdminMetrics,
} from '../batch/batch85Tools';

/** Batch unit 85 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0. */
export async function getBatch85Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch85AdminMetrics> {
  const [postRows, mediaRows, groupRows, eventRows, rsvpRows,
    memberRows, checkinRows, commentRows] = await Promise.all([
    supabase.from('posts')
      .select('id,user_id,body,created_at')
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
    (async () => {
      let query = await supabase.from('event_rsvps')
        .select('event_id,user_id,status,created_at,profiles(city,visibility)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('event_rsvps')
          .select('event_id,user_id,status,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('community_members')
        .select('community_id,user_id,status,created_at,profiles(interests,visibility)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_members')
          .select('community_id,user_id,status,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('id,user_id,created_at,photo_path,review_status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('id,user_id,created_at,photo_path')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('id,user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('comments')
      .select('id,user_id,created_at')
      .limit(10000),
  ]);
  if (postRows.error && mediaRows.error && groupRows.error
    && eventRows.error && rsvpRows.error && memberRows.error
    && checkinRows.error && commentRows.error) {
    return BATCH85_ADMIN_UNAVAILABLE;
  }
  const hasColumn = (
    rows: { error: unknown; data: unknown },
    column: string,
  ) => !rows.error && Array.isArray(rows.data)
    && (rows.data as any[]).every((row) => column in row);
  const profileOf = (row: any) => Array.isArray(row.profiles)
    ? row.profiles[0] : row.profiles;
  return summarizeBatch85AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
      })),
    media: mediaRows.error || !mediaRows.data ? null
      : (mediaRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        mediaType: row.media_type ?? '',
      })),
    mediaTypeKnown: hasColumn(mediaRows, 'media_type'),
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
        createdAt: row.created_at ?? '',
        city: profileOf(row)?.city ?? '',
        visibility: profileOf(row)?.visibility ?? null,
      })),
    rsvpCityKnown: hasColumn(rsvpRows, 'profiles'),
    members: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
        joinedAt: row.created_at ?? '',
        interests: Array.isArray(profileOf(row)?.interests)
          ? profileOf(row).interests : [],
        visibility: profileOf(row)?.visibility ?? null,
      })),
    memberInterestKnown: hasColumn(memberRows, 'profiles'),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        photoPath: row.photo_path ?? '',
        reviewStatus: row.review_status ?? '',
      })),
    checkinPhotoKnown: hasColumn(checkinRows, 'photo_path'),
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
  });
}
