import { getSupabaseClient } from '../../lib/supabase/client';

/**
 * Batch unit 12 data layer, no migration:
 * - Group member ranking attendance: going RSVPs on the
 *   group's past meetups (90 days) from the same
 *   community_events / event_rsvps rows the meetup list and
 *   host roster already read. Returns null when the rows
 *   cannot be read, so the ranking rests on board posts
 *   alone and says so instead of inventing attendance.
 * Waitlist position and the streak calendar need no new
 * query: they derive from rows their screens already load.
 */

export async function getGroupMeetupGoing(
  communityId: string,
): Promise<Record<string, number> | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const now = new Date();
  const since = new Date(now.getTime() - 90 * 24 * 3600_000);
  const { data: events, error: eventsError } = await supabase
    .from('community_events')
    .select('id')
    .eq('community_id', communityId)
    .lt('starts_at', now.toISOString())
    .gte('starts_at', since.toISOString())
    .limit(200);
  if (eventsError || !events) return null;
  if (events.length === 0) return {};

  const { data: rsvps, error: rsvpsError } = await supabase
    .from('event_rsvps')
    .select('user_id')
    .in('event_id', (events as any[]).map((row) => row.id))
    .eq('status', 'going')
    .limit(10000);
  if (rsvpsError || !rsvps) return null;

  const goingByUser: Record<string, number> = {};
  for (const row of rsvps as any[]) {
    if (!row.user_id) continue;
    goingByUser[row.user_id] = (goingByUser[row.user_id] ?? 0) + 1;
  }
  return goingByUser;
}
