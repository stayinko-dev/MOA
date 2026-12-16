import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH91_ADMIN_UNAVAILABLE, summarizeBatch91AdminMetrics,
  type Batch91AdminMetrics,
} from '../batch/batch91Tools';

/** Batch unit 91 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0.
 *  Post bodies are scanned for hashtags only and group
 *  names for the sample prefix only, never reported. */
export async function getBatch91Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch91AdminMetrics> {
  const [postRows, groupRows, eventRows, rsvpRows,
    profileRows, followRows, memberRows, checkinRows] =
    await Promise.all([
      (async () => {
        let query = await supabase.from('posts')
          .select('id,user_id,body,created_at,post_topics(topic)')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('posts')
            .select('id,user_id,body,created_at')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      (async () => {
        let query = await supabase.from('communities')
          .select('id,name,topic,status,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('communities')
            .select('id,name,topic,status')
            .limit(10000) as typeof query;
        }
        if (query.error) {
          query = await supabase.from('communities')
            .select('id,name,status')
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
      supabase.from('community_members')
        .select('community_id,user_id,status')
        .limit(10000),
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
    ]);
  if (postRows.error && groupRows.error && eventRows.error
    && rsvpRows.error && profileRows.error && followRows.error
    && memberRows.error && checkinRows.error) {
    return BATCH91_ADMIN_UNAVAILABLE;
  }
  const hasColumn = (
    rows: { error: unknown; data: unknown },
    column: string,
  ) => !rows.error && Array.isArray(rows.data)
    && (rows.data as any[]).every((row) => column in row);
  return summarizeBatch91AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        authorId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
        topics: Array.isArray(row.post_topics)
          ? row.post_topics.map((item: any) => item?.topic ?? '')
          : [],
      })),
    postTopicsKnown: hasColumn(postRows, 'post_topics'),
    groups: groupRows.error || !groupRows.data ? null
      : (groupRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        name: row.name ?? '',
        topic: row.topic ?? '',
        status: row.status ?? '',
        seed: row.is_seed === true,
      })),
    groupTopicKnown: hasColumn(groupRows, 'topic'),
    meetups: eventRows.error || !eventRows.data ? null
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
    members: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        photoPath: row.photo_path ?? null,
        reviewStatus: row.review_status ?? null,
      })),
    checkinPhotoKnown: hasColumn(checkinRows, 'photo_path'),
  });
}
