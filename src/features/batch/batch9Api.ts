import { getSupabaseClient } from '../../lib/supabase/client';
import { localDateKey } from '../explore/exploreBrowse';
import { listBlockedIds } from '../safety/safetyApi';
import {
  TREND_WINDOW_DAYS, type ActivityEntry, type TopicTrendRow,
} from './batch9Tools';

/**
 * Batch unit 9 data layer, no migration:
 * - My activity calendar reads my own posts, my challenge
 *   check-ins, and meetups I host or RSVP'd to — all rows RLS
 *   already lets me read. One failed source drops only its own
 *   kind; all three failing returns null so the panel can say
 *   so instead of showing an empty calendar.
 * - Interest trends read recent posts with their post_topics,
 *   blocked authors removed, same as popular hashtags.
 */

function excerpt(body: string): string {
  const text = body.trim().replace(/\s+/g, ' ');
  return text.length > 60 ? `${text.slice(0, 60)}…` : text;
}

export async function getMyActivityEntries(): Promise<ActivityEntry[] | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id;
  if (!myId) return null;

  const [posts, checkins, events] = await Promise.all([
    supabase.from('posts')
      .select('body,created_at')
      .eq('user_id', myId)
      .order('created_at', { ascending: false })
      .limit(300),
    supabase.from('challenge_checkins')
      .select('checkin_date,challenges(title)')
      .eq('user_id', myId)
      .order('checkin_date', { ascending: false })
      .limit(300),
    supabase.from('community_events')
      .select('title,starts_at,created_by,event_rsvps(user_id,status)')
      .order('starts_at', { ascending: false })
      .limit(200),
  ]);
  if (posts.error && checkins.error && events.error) return null;

  const entries: ActivityEntry[] = [];
  if (!posts.error) {
    for (const row of (posts.data ?? []) as any[]) {
      const at = new Date(row.created_at);
      if (Number.isNaN(at.getTime())) continue;
      entries.push({
        kind: 'post', dateKey: localDateKey(at),
        label: excerpt(row.body ?? ''), at: row.created_at,
      });
    }
  }
  if (!checkins.error) {
    for (const row of (checkins.data ?? []) as any[]) {
      if (!row.checkin_date) continue;
      entries.push({
        kind: 'checkin', dateKey: row.checkin_date,
        label: row.challenges?.title ?? '',
      });
    }
  }
  if (!events.error) {
    for (const row of (events.data ?? []) as any[]) {
      const rsvps = Array.isArray(row.event_rsvps) ? row.event_rsvps : [];
      const mine = row.created_by === myId || rsvps.some(
        (rsvp: any) => rsvp.user_id === myId
          && (rsvp.status === 'going' || rsvp.status === 'waitlisted'),
      );
      if (!mine) continue;
      const at = new Date(row.starts_at);
      if (Number.isNaN(at.getTime())) continue;
      entries.push({
        kind: 'meetup', dateKey: localDateKey(at),
        label: row.title ?? '', at: row.starts_at,
      });
    }
  }
  return entries;
}

/**
 * Topic rows behind the trend panel: posts from the last two
 * trend windows with their topics. Empty on any failure, so the
 * panel shows its honest empty state instead of invented trends.
 */
export async function getInterestTrendRows(): Promise<TopicTrendRow[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const since = new Date(
    Date.now() - TREND_WINDOW_DAYS * 2 * 24 * 3600_000,
  ).toISOString();
  const { data, error } = await supabase
    .from('posts')
    .select('created_at,user_id,post_topics(topic)')
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error || !data) return [];
  const blockedIds = await listBlockedIds().catch(() => new Set<string>());
  const rows: TopicTrendRow[] = [];
  for (const row of data as any[]) {
    if (blockedIds.has(row.user_id)) continue;
    const topics = Array.isArray(row.post_topics) ? row.post_topics : [];
    for (const entry of topics) {
      if (entry?.topic) {
        rows.push({ topic: entry.topic, createdAt: row.created_at });
      }
    }
  }
  return rows;
}
