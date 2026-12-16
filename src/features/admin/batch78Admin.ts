import { getSupabaseClient } from '../../lib/supabase/client';
import {
  BATCH78_ADMIN_UNAVAILABLE, summarizeBatch78AdminMetrics,
  type Batch78AdminMetrics,
} from '../batch/batch78Tools';
import { regionOfLocation } from '../explore/exploreBrowse';

/** Batch unit 78 admin metrics, split out of adminApi so the
 *  admin chunk stays under its bundle ceiling. Counts only;
 *  unreadable tables or columns stay null, never a fake 0. */
export async function getBatch78Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch78AdminMetrics> {
  const [eventRows, rsvpRows, boardRows, checkinRows] =
    await Promise.all([
      (async () => {
        let query = await supabase.from('community_events')
          .select('id,community_id,starts_at,location,is_seed,communities(topic)')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('community_events')
            .select('id,community_id,starts_at,location,communities(topic)')
            .limit(10000) as typeof query;
        }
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
        let query = await supabase.from('community_posts')
          .select('id,community_id,user_id,created_at,kind')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('community_posts')
            .select('id,community_id,user_id,created_at')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      (async () => {
        let query = await supabase.from('challenge_checkins')
          .select('id,user_id,created_at,review_status,profiles(city,visibility)')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('challenge_checkins')
            .select('id,user_id,created_at,profiles(city,visibility)')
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
  if (eventRows.error && rsvpRows.error && boardRows.error
    && checkinRows.error) {
    return BATCH78_ADMIN_UNAVAILABLE;
  }
  const eventTopicKnown = !eventRows.error
    && (eventRows.data ?? []).every((row: any) => 'communities' in row);
  const rsvpCityKnown = !rsvpRows.error
    && (rsvpRows.data ?? []).every((row: any) => 'profiles' in row);
  const boardKindKnown = !boardRows.error
    && (boardRows.data ?? []).every((row: any) => 'kind' in row);
  const checkinCityKnown = !checkinRows.error
    && (checkinRows.data ?? []).every((row: any) => 'profiles' in row);
  const profileOf = (row: any) => Array.isArray(row.profiles)
    ? row.profiles[0] : row.profiles;
  const communityOf = (row: any) => Array.isArray(row.communities)
    ? row.communities[0] : row.communities;
  return summarizeBatch78AdminMetrics({
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        startsAt: row.starts_at ?? '',
        region: regionOfLocation(row.location ?? null),
        topic: communityOf(row)?.topic ?? '',
        seed: row.is_seed === true,
      })),
    eventTopicKnown,
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
        createdAt: row.created_at ?? '',
        city: profileOf(row)?.city ?? '',
        visibility: profileOf(row)?.visibility ?? null,
      })),
    rsvpCityKnown,
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        kind: row.kind ?? '',
      })),
    boardKindKnown,
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        city: profileOf(row)?.city ?? '',
        visibility: profileOf(row)?.visibility ?? null,
        reviewStatus: row.review_status ?? '',
      })),
    checkinCityKnown,
  });
}

