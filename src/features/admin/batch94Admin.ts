import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH94_ADMIN_UNAVAILABLE, summarizeBatch94AdminMetrics,
  type Batch94AdminMetrics,
} from '../batch/batch94Tools';

/** Batch unit 94 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0.
 *  Board, challenge titles/descriptions are scanned for
 *  hashtags only, never reported. */
export async function getBatch94Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch94AdminMetrics> {
  const [commentRows, groupRows, eventRows, memberRows,
    profileRows, reviewRows, boardRows, checkinRows,
    cheerRows, challengeRows, participantRows] = await Promise.all([
    supabase.from('comments')
      .select('id,user_id,created_at')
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
    supabase.from('community_members')
      .select('community_id,user_id,status')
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
    supabase.from('event_reviews')
      .select('id,user_id,rating,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_posts')
        .select('id,community_id,user_id,body,created_at,kind,category,photo_path')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('id,community_id,user_id,body,created_at,kind,category')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('id,community_id,user_id,body,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('id,user_id,photo_path,review_status')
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
    (async () => {
      let query = await supabase.from('challenges')
        .select('id,title,description,starts_on,ends_on,created_by,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,title,description,starts_on,ends_on,created_by')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,title,starts_on,ends_on,created_by')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('challenge_participants')
      .select('challenge_id,user_id')
      .limit(10000),
  ]);
  if (commentRows.error && groupRows.error && eventRows.error
    && memberRows.error && profileRows.error && reviewRows.error
    && boardRows.error && checkinRows.error && cheerRows.error
    && challengeRows.error && participantRows.error) {
    return BATCH94_ADMIN_UNAVAILABLE;
  }
  const hasColumn = (
    rows: { error: unknown; data: unknown },
    column: string,
  ) => !rows.error && Array.isArray(rows.data)
    && (rows.data as any[]).every((row) => column in row);
  return summarizeBatch94AdminMetrics({
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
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
    members: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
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
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
        kind: row.kind ?? 'post',
        category: row.category ?? 'general',
        photoPath: row.photo_path ?? null,
      })),
    boardCategoryKnown: hasColumn(boardRows, 'category'),
    boardKindKnown: hasColumn(boardRows, 'kind'),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        photoPath: row.photo_path ?? null,
        reviewStatus: row.review_status ?? null,
      })),
    checkinPhotoKnown: hasColumn(checkinRows, 'photo_path'),
    cheers: cheerRows.error || !cheerRows.data ? null
      : (cheerRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        checkinId: row.checkin_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        title: row.title ?? '',
        description: row.description ?? '',
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
        createdBy: row.created_by ?? '',
        seed: row.is_seed === true,
      })),
    challengeDescriptionKnown: hasColumn(
      challengeRows, 'description'),
    participants: participantRows.error || !participantRows.data
      ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
  });
}
