import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH95_ADMIN_UNAVAILABLE, summarizeBatch95AdminMetrics,
  type Batch95AdminMetrics,
} from '../batch/batch95Tools';

/** Batch unit 95 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0.
 *  Post and group text is scanned for hashtags only, never
 *  reported. */
export async function getBatch95Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch95AdminMetrics> {
  const [postRows, commentRows, topicRows, eventRows, rsvpRows,
    memberRows, participantRows, profileRows, followRows,
    groupRows] = await Promise.all([
    supabase.from('posts')
      .select('id,user_id,body,created_at')
      .limit(10000),
    supabase.from('comments')
      .select('id,post_id')
      .limit(10000),
    supabase.from('post_topics')
      .select('post_id,topic')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,starts_at,location,is_seed,communities(topic)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,starts_at,location,communities(topic)')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,starts_at,location')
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
    (async () => {
      let query = await supabase.from('communities')
        .select('id,name,description,status,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('communities')
          .select('id,name,description,status')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('communities')
          .select('id,name')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (postRows.error && commentRows.error && topicRows.error
    && eventRows.error && rsvpRows.error && memberRows.error
    && participantRows.error && profileRows.error
    && followRows.error && groupRows.error) {
    return BATCH95_ADMIN_UNAVAILABLE;
  }
  const hasColumn = (
    rows: { error: unknown; data: unknown },
    column: string,
  ) => !rows.error && Array.isArray(rows.data)
    && (rows.data as any[]).every((row) => column in row);
  const commentsByPost = new Map<string, number>();
  if (!commentRows.error && commentRows.data) {
    for (const row of commentRows.data as any[]) {
      const postId = row.post_id as string;
      if (postId) {
        commentsByPost.set(postId, (commentsByPost.get(postId) ?? 0) + 1);
      }
    }
  }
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
  return summarizeBatch95AdminMetrics({
    posts: postRows.error || !postRows.data || commentRows.error
      ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
        commentCount: commentsByPost.get(row.id as string) ?? 0,
        topics: topicsByPost.get(row.id as string) ?? [],
      })),
    postTopicsKnown: !topicRows.error,
    meetups: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => {
        const community = Array.isArray(row.communities)
          ? row.communities[0] : row.communities;
        return {
          id: row.id ?? '',
          topic: (community?.topic as string) ?? '',
          startsAt: row.starts_at ?? '',
          location: row.location ?? null,
          seed: row.is_seed === true,
        };
      }),
    meetupTopicKnown: !eventRows.error && Array.isArray(eventRows.data)
      && (eventRows.data as any[]).every((row) => 'communities' in row),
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
    groups: groupRows.error || !groupRows.data ? null
      : (groupRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        name: row.name ?? '',
        description: row.description ?? '',
        status: row.status ?? undefined,
        seed: row.is_seed === true,
      })),
    groupDescriptionKnown: hasColumn(groupRows, 'description'),
  });
}
