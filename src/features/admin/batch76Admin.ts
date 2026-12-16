import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH76_ADMIN_UNAVAILABLE, summarizeBatch76AdminMetrics,
  type Batch76AdminMetrics,
} from '../batch/batch76Tools';

/** Batch unit 76 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0. */
export async function getBatch76Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch76AdminMetrics> {
  const [postRows, topicRows, communityRows, eventRows, rsvpRows,
    profileRows, boardRows, participantRows, followRows] =
    await Promise.all([
      supabase.from('posts')
        .select('id,user_id,created_at')
        .limit(10000),
      supabase.from('post_topics')
        .select('post_id,topic')
        .limit(10000),
      (async () => {
        let query = await supabase.from('communities')
          .select('id,topic,status,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('communities')
            .select('id,topic,status')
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
          .select('id,community_id,starts_at,created_by,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('community_events')
            .select('id,community_id,starts_at,created_by')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      (async () => {
        let query = await supabase.from('event_rsvps')
          .select('event_id,user_id,status,created_at')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('event_rsvps')
            .select('event_id,user_id,status')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      (async () => {
        let query = await supabase.from('profiles')
          .select('id,interests,visibility')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('profiles')
            .select('id,interests')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      (async () => {
        let query = await supabase.from('community_posts')
          .select('id,user_id,created_at,kind,photo_path')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('community_posts')
            .select('id,user_id,created_at,kind')
            .limit(10000) as typeof query;
        }
        if (query.error) {
          query = await supabase.from('community_posts')
            .select('id,user_id,created_at')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('challenge_participants')
        .select('challenge_id,user_id')
        .limit(10000),
      supabase.from('follows')
        .select('follower_id,followed_id,status')
        .limit(10000),
    ]);
  if (postRows.error && topicRows.error && communityRows.error
    && eventRows.error && rsvpRows.error && profileRows.error
    && boardRows.error && participantRows.error && followRows.error) {
    return BATCH76_ADMIN_UNAVAILABLE;
  }
  const communityTopicKnown = !communityRows.error
    && (communityRows.data ?? []).every((row: any) => 'topic' in row);
  const rsvpDateKnown = !rsvpRows.error
    && (rsvpRows.data ?? []).every((row: any) => 'created_at' in row);
  const boardPhotoKnown = !boardRows.error
    && (boardRows.data ?? []).every((row: any) => 'photo_path' in row);
  return summarizeBatch76AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    topics: topicRows.error || !topicRows.data ? null
      : (topicRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        topic: row.topic ?? '',
      })),
    communities: communityRows.error || !communityRows.data ? null
      : (communityRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        topic: row.topic ?? '',
        status: row.status ?? '',
        seed: row.is_seed === true,
      })),
    communityTopicKnown,
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        startsAt: row.starts_at ?? '',
        createdBy: row.created_by ?? '',
        seed: row.is_seed === true,
      })),
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
        createdAt: row.created_at ?? '',
      })),
    rsvpDateKnown,
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        interests: Array.isArray(row.interests)
          ? row.interests.filter(Boolean) : [],
        visibility: row.visibility ?? null,
      })),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        kind: row.kind ?? '',
        hasPhoto: !!row.photo_path,
      })),
    boardPhotoKnown,
    participants: participantRows.error || !participantRows.data ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        followedId: row.followed_id ?? '',
        status: row.status ?? '',
      })),
  });
}

