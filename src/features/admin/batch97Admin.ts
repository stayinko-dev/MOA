import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH97_ADMIN_UNAVAILABLE, summarizeBatch97AdminMetrics,
  type Batch97AdminMetrics,
} from '../batch/batch97Tools';

/** Batch unit 97 admin metrics, split out of adminApi so
 *  the admin chunk stays under its bundle ceiling. Counts
 *  only; unreadable tables or columns stay null, never a
 *  fake 0. Post text is scanned for hashtags only, never
 *  reported, and message bodies are not read at all. */
export async function getBatch97Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch97AdminMetrics> {
  const [postRows, topicRows, groupRows, eventRows, rsvpRows,
    memberRows, checkinRows, profileRows, followRows,
    messageRows] = await Promise.all([
    supabase.from('posts')
      .select('id,user_id,body,created_at')
      .limit(10000),
    supabase.from('post_topics')
      .select('post_id,topic')
      .limit(10000),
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
          .select('id,name')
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
        .select('user_id,created_at,review_status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('user_id,created_at')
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
    supabase.from('messages')
      .select('id,conversation_id,sender_id,created_at')
      .limit(10000),
  ]);
  if (postRows.error && topicRows.error && groupRows.error
    && eventRows.error && rsvpRows.error && memberRows.error
    && checkinRows.error && profileRows.error && followRows.error
    && messageRows.error) {
    return BATCH97_ADMIN_UNAVAILABLE;
  }
  const hasColumn = (
    rows: { error: unknown; data: unknown },
    column: string,
  ) => !rows.error && Array.isArray(rows.data)
    && (rows.data as any[]).every((row) => column in row);
  const topicsByPost = new Map<string, string[]>();
  if (!topicRows.error && topicRows.data) {
    for (const row of topicRows.data as any[]) {
      const postId = row.post_id as string;
      if (!postId || !row.topic) continue;
      const list = topicsByPost.get(postId) ?? [];
      list.push(row.topic as string);
      topicsByPost.set(postId, list);
    }
  }
  return summarizeBatch97AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
        topics: topicsByPost.get(row.id as string) ?? [],
      })),
    postTopicsKnown: !topicRows.error,
    groups: groupRows.error || !groupRows.data ? null
      : (groupRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        name: row.name ?? '',
        topic: row.topic ?? '',
        status: row.status ?? undefined,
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
        createdAt: row.created_at ?? '',
      })),
    rsvpDateKnown: hasColumn(rsvpRows, 'created_at'),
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
    messages: messageRows.error || !messageRows.data ? null
      : (messageRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        conversationId: row.conversation_id ?? '',
        senderId: row.sender_id ?? '',
        createdAt: row.created_at ?? '',
      })),
  });
}
