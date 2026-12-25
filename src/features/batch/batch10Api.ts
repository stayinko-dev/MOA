import { getSupabaseClient } from '../../lib/supabase/client';
import {
  isChallengeToolsUnavailable, localDateString, totalChallengeDays,
} from '../challenges/challengesApi';
import { getMeetups, type Meetup } from '../meetups/meetupsApi';
import { listBlockedIds } from '../safety/safetyApi';
import {
  buildHallOfFame, type EndedChallengeRow, type HallCheckinRow,
  type HallOfFameEntry, type MyAttendanceRow,
} from './batch10Tools';

/**
 * Batch unit 10 data layer, no migration:
 * - Group schedule reuses getMeetups (same RLS) and filters to
 *   groups I belong to in the pure layer.
 * - Hall of fame reads ended challenges + their check-ins;
 *   profiles resolve completer names, blocked members removed.
 * - My attendance reads my past going RSVPs and my own
 *   event_attendance marks (RLS: self/host/admin). Before the
 *   trust migration the marks table is missing: that returns
 *   available=false so the panel says so instead of 0%.
 */

export async function getGroupScheduleMeetups(): Promise<Meetup[]> {
  const { meetups, sample } = await getMeetups();
  return sample ? [] : meetups;
}

export type HallOfFamePerson = HallOfFameEntry & {
  displayName: string;
  username: string;
};

export async function getHallOfFame(): Promise<HallOfFamePerson[] | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const today = localDateString();
  const { data: challengeRows, error: challengeError } = await supabase
    .from('challenges')
    .select('id,title,topic,starts_on,ends_on')
    .lt('ends_on', today)
    .order('ends_on', { ascending: false })
    .limit(100);
  if (challengeError || !challengeRows) return null;
  if (challengeRows.length === 0) return [];

  const seedIds = new Set<string>();
  const { data: seedRows } = await supabase
    .from('challenges').select('id,is_seed')
    .in('id', challengeRows.map((row: any) => row.id));
  (seedRows ?? []).forEach((row: any) => {
    if (row.is_seed) seedIds.add(row.id);
  });

  const challenges: EndedChallengeRow[] = (challengeRows as any[]).map((row) => ({
    id: row.id,
    title: row.title ?? '',
    topic: row.topic ?? '',
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    totalDays: totalChallengeDays(row.starts_on, row.ends_on),
    seed: seedIds.has(row.id),
  }));

  let checkinQuery = await supabase
    .from('challenge_checkins')
    .select('challenge_id,user_id,checkin_date,review_status')
    .in('challenge_id', challenges.map((c) => c.id))
    .limit(10000);
  if (checkinQuery.error && isChallengeToolsUnavailable(checkinQuery.error)) {
    checkinQuery = await supabase
      .from('challenge_checkins')
      .select('challenge_id,user_id,checkin_date')
      .in('challenge_id', challenges.map((c) => c.id))
      .limit(10000) as typeof checkinQuery;
  }
  if (checkinQuery.error || !checkinQuery.data) return null;

  const checkins: HallCheckinRow[] = (checkinQuery.data as any[]).map((row) => ({
    challengeId: row.challenge_id,
    userId: row.user_id,
    checkinDate: row.checkin_date,
    reviewStatus: row.review_status ?? null,
  }));
  const blockedIds = await listBlockedIds().catch(() => new Set<string>());
  const entries = buildHallOfFame(challenges, checkins)
    .filter((entry) => !blockedIds.has(entry.userId));
  if (entries.length === 0) return [];

  const { data: profileRows } = await supabase
    .from('profiles')
    .select('id,username,display_name')
    .in('id', [...new Set(entries.map((entry) => entry.userId))]);
  const profiles = new Map<string, any>(
    (profileRows ?? []).map((row: any) => [row.id, row]),
  );
  // A completer whose profile is hidden by RLS is dropped rather
  // than shown nameless.
  return entries
    .filter((entry) => profiles.has(entry.userId))
    .map((entry) => {
      const profile = profiles.get(entry.userId);
      return {
        ...entry,
        displayName: profile.display_name || profile.username || 'MOAFANS member',
        username: profile.username ?? '',
      };
    });
}

export type MyAttendanceResult = {
  rows: MyAttendanceRow[];
  /** False until the trust migration (event_attendance) is applied. */
  available: boolean;
};

export async function getMyAttendance(): Promise<MyAttendanceResult | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id;
  if (!myId) return null;

  const [events, marks] = await Promise.all([
    supabase.from('community_events')
      .select('id,title,starts_at,communities(name),event_rsvps(user_id,status)')
      .lt('starts_at', new Date().toISOString())
      .order('starts_at', { ascending: false })
      .limit(200),
    supabase.from('event_attendance')
      .select('event_id,status')
      .eq('user_id', myId)
      .limit(500),
  ]);
  if (events.error || !events.data) return null;

  const markByEvent = new Map<string, 'attended' | 'no_show'>();
  if (!marks.error) {
    (marks.data ?? []).forEach((row: any) => {
      if (row.status === 'attended' || row.status === 'no_show') {
        markByEvent.set(row.event_id, row.status);
      }
    });
  }
  const rows: MyAttendanceRow[] = [];
  for (const row of events.data as any[]) {
    const rsvps = Array.isArray(row.event_rsvps) ? row.event_rsvps : [];
    const going = rsvps.some(
      (rsvp: any) => rsvp.user_id === myId && rsvp.status === 'going',
    );
    if (!going) continue;
    const community = Array.isArray(row.communities)
      ? row.communities[0] : row.communities;
    rows.push({
      eventId: row.id,
      title: row.title ?? '',
      communityName: community?.name ?? '',
      startsAt: row.starts_at,
      mark: markByEvent.get(row.id) ?? null,
    });
  }
  return { rows, available: !marks.error };
}
