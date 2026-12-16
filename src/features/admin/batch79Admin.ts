import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH79_ADMIN_UNAVAILABLE, summarizeBatch79AdminMetrics,
  type Batch79AdminMetrics,
} from '../batch/batch79Tools';
import { regionOfLocation } from '../explore/exploreBrowse';

/** Batch unit 79 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0. */
export async function getBatch79Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch79AdminMetrics> {
  const [postRows, groupRows, eventRows, reviewRows, memberRows,
    checkinRows, commentRows] = await Promise.all([
    (async () => {
      let query = await supabase.from('posts')
        .select('id,created_at,comments(id),post_topics(topic)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('posts')
          .select('id,created_at,comments(id)')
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
        .select('id,user_id,created_at,review_status,profiles(interests,visibility)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('id,user_id,created_at,profiles(interests,visibility)')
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
      .select('id,user_id,post_id,created_at')
      .limit(10000),
  ]);
  if (postRows.error && groupRows.error && eventRows.error
    && reviewRows.error && memberRows.error && checkinRows.error
    && commentRows.error) {
    return BATCH79_ADMIN_UNAVAILABLE;
  }
  const postTopicsKnown = !postRows.error
    && (postRows.data ?? []).every((row: any) => 'post_topics' in row);
  const reviewCityKnown = !reviewRows.error
    && (reviewRows.data ?? []).every((row: any) => 'profiles' in row);
  const memberInterestKnown = !memberRows.error
    && (memberRows.data ?? []).every((row: any) => 'profiles' in row);
  const checkinInterestKnown = !checkinRows.error
    && (checkinRows.data ?? []).every((row: any) => 'profiles' in row);
  const profileOf = (row: any) => Array.isArray(row.profiles)
    ? row.profiles[0] : row.profiles;
  return summarizeBatch79AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        createdAt: row.created_at ?? '',
        commentCount: Array.isArray(row.comments)
          ? row.comments.length : 0,
        topics: (Array.isArray(row.post_topics)
          ? row.post_topics : [])
          .map((topic: any) => topic.topic ?? '').filter(Boolean),
      })),
    postTopicsKnown,
    groups: groupRows.error || !groupRows.data ? null
      : (groupRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        status: row.status ?? '',
        seed: row.is_seed === true,
      })),
    meetups: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        startsAt: row.starts_at ?? '',
        region: regionOfLocation(row.location ?? null),
        seed: row.is_seed === true,
      })),
    reviews: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        city: profileOf(row)?.city ?? '',
        visibility: profileOf(row)?.visibility ?? null,
      })),
    reviewCityKnown,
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
    memberInterestKnown,
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        interests: Array.isArray(profileOf(row)?.interests)
          ? profileOf(row).interests : [],
        visibility: profileOf(row)?.visibility ?? null,
        reviewStatus: row.review_status ?? '',
      })),
    checkinInterestKnown,
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        postId: row.post_id ?? '',
        createdAt: row.created_at ?? '',
      })),
  });
}
