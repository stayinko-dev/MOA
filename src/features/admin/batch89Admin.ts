import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH89_ADMIN_UNAVAILABLE, summarizeBatch89AdminMetrics,
  type Batch89AdminMetrics,
} from '../batch/batch89Tools';

/** Batch unit 89 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0.
 *  Post bodies are scanned for hashtags only and group
 *  names for the sample prefix only, never reported. */
export async function getBatch89Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch89AdminMetrics> {
  const [postRows, commentRows, groupRows, eventRows, rsvpRows,
    profileRows, followRows, memberRows, participantRows,
    messageRows] = await Promise.all([
    supabase.from('posts')
      .select('id,user_id,body,created_at')
      .limit(10000),
    supabase.from('comments')
      .select('post_id')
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
          .select('id,name,status')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,community_id,title,starts_at,location,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,community_id,title,starts_at,location')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    (async () => {
      let query = await supabase.from('profiles')
        .select('id,interests,city,visibility')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,interests,city')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,interests')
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
    supabase.from('challenge_participants')
      .select('challenge_id,user_id')
      .limit(10000),
    supabase.from('messages')
      .select('conversation_id,sender_id,created_at')
      .limit(10000),
  ]);
  if (postRows.error && commentRows.error && groupRows.error
    && eventRows.error && rsvpRows.error && profileRows.error
    && followRows.error && memberRows.error
    && participantRows.error && messageRows.error) {
    return BATCH89_ADMIN_UNAVAILABLE;
  }
  const hasColumn = (
    rows: { error: unknown; data: unknown },
    column: string,
  ) => !rows.error && Array.isArray(rows.data)
    && (rows.data as any[]).every((row) => column in row);
  return summarizeBatch89AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        authorId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
      })),
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
      })),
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
        title: row.title ?? '',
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
        interests: Array.isArray(row.interests) ? row.interests : [],
        city: row.city ?? '',
        visibility: row.visibility ?? null,
      })),
    profileInterestsKnown: hasColumn(profileRows, 'interests'),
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
    participants: participantRows.error || !participantRows.data
      ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    messages: messageRows.error || !messageRows.data ? null
      : (messageRows.data as any[]).map((row) => ({
        conversationId: row.conversation_id ?? '',
        senderId: row.sender_id ?? '',
        createdAt: row.created_at ?? '',
      })),
  });
}
