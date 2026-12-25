import { getSupabaseClient } from '../../lib/supabase/client';
import { getMeetups, type Meetup } from '../meetups/meetupsApi';
import { getChallenges, type Challenge } from '../challenges/challengesApi';

export type JoinedCommunity = {
  id: string;
  name: string;
  topic: string;
  role: string;
  status: 'pending' | 'active' | 'rejected';
};

export type ActivityReminder = {
  id: string;
  kind: 'meetup' | 'challenge';
  title: string;
  /** ISO timestamp the reminder points at (meetup start / today). */
  at: string;
  /** Whole days from today; 0 means today. */
  daysAway: number;
  meetupId: string | null;
  challengeId: string | null;
};

export type ActivitiesResult = {
  communities: JoinedCommunity[];
  upcoming: Meetup[];
  completedMeetups: Meetup[];
  activeChallenges: Challenge[];
  completedChallenges: Challenge[];
  reminders: ActivityReminder[];
  /** True when only sample meetups exist; activity sections stay empty. */
  sampleOnly: boolean;
  challengesPending: boolean;
};

const DAY_MS = 86_400_000;

/** Whole calendar days from today until `iso` (negative when past). */
export function daysAway(iso: string, now = new Date()): number {
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((startOf(new Date(iso)) - startOf(now)) / DAY_MS);
}

/**
 * Client-side reminders (no push yet): meetups I RSVPed to within the
 * next 7 days, plus joined active challenges I have not checked in to
 * today. Derived from the same rows the Meetups/Challenges screens use,
 * so cancelling an RSVP or checking in removes the reminder at once.
 */
export function buildReminders(
  upcoming: Meetup[], activeChallenges: Challenge[], now = new Date(),
): ActivityReminder[] {
  const meetupReminders = upcoming
    .map((meetup) => ({ meetup, away: daysAway(meetup.startsAt, now) }))
    .filter(({ away }) => away >= 0 && away <= 7)
    .map(({ meetup, away }): ActivityReminder => ({
      id: `meetup-${meetup.id}`,
      kind: 'meetup',
      title: meetup.title,
      at: meetup.startsAt,
      daysAway: away,
      meetupId: meetup.id,
      challengeId: null,
    }));
  const challengeReminders = activeChallenges
    .filter((challenge) => challenge.phase === 'active' && !challenge.checkedInToday)
    .map((challenge): ActivityReminder => ({
      id: `challenge-${challenge.id}`,
      kind: 'challenge',
      title: challenge.title,
      at: now.toISOString(),
      daysAway: 0,
      meetupId: null,
      challengeId: challenge.id,
    }));
  return [...challengeReminders, ...meetupReminders]
    .sort((a, b) => a.daysAway - b.daysAway || a.at.localeCompare(b.at));
}

async function getJoinedCommunities(): Promise<JoinedCommunity[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id;
  if (!myId) return [];
  const { data, error } = await supabase
    .from('community_members')
    .select('community_id,role,status,communities(name,topic)')
    .eq('user_id', myId)
    .in('status', ['active', 'pending']);
  if (error) return [];
  return (data ?? []).map((row: any): JoinedCommunity => {
    const community = Array.isArray(row.communities) ? row.communities[0] : row.communities;
    return {
      id: row.community_id,
      name: community?.name || 'MOAFANS community',
      topic: community?.topic || '',
      role: row.role ?? 'member',
      status: row.status,
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * One-screen activity summary (Instagram "Your activity" / Facebook
 * events-and-groups flow): joined communities, upcoming RSVPs,
 * completed meetups and challenges, active challenges, and reminders.
 * Everything is derived from the existing Meetups/Challenges queries and
 * my membership rows, so the admin dashboard counts (communities,
 * pending requests, challenges, check-ins) and this screen can never
 * disagree about the underlying rows.
 */
export async function getActivities(): Promise<ActivitiesResult> {
  const [communities, meetupsResult, challengesResult] = await Promise.all([
    getJoinedCommunities(),
    getMeetups(),
    getChallenges(),
  ]);
  const realMeetups = meetupsResult.sample ? [] : meetupsResult.meetups;
  const upcoming = realMeetups
    .filter((m) => !m.past && (m.rsvpedByMe || m.mine))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const completedMeetups = realMeetups
    .filter((m) => m.past && (m.rsvpedByMe || m.mine))
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const joined = challengesResult.challenges.filter((c) => c.joined);
  const activeChallenges = joined.filter((c) => c.phase !== 'ended');
  const completedChallenges = joined.filter(
    (c) => c.phase === 'ended' || c.completedByMe,
  );
  return {
    communities,
    upcoming,
    completedMeetups,
    activeChallenges,
    completedChallenges,
    reminders: buildReminders(upcoming, activeChallenges),
    sampleOnly: meetupsResult.sample,
    challengesPending: challengesResult.migrationPending,
  };
}
