import { getSupabaseClient } from '../../lib/supabase/client';
import { listBlockedIds } from '../safety/safetyApi';
import {
  checkinCounts, currentStreak, isChallengeCompleted,
  isChallengeToolsUnavailable, localDateString, progressPercent,
  totalChallengeDays,
  type AnnouncementsResult, type Challenge, type ChallengeAnnouncement,
  type CheckinReviewStatus,
} from './challengesApi';

export { checkinCounts, type CheckinReviewStatus } from './challengesApi';

/**
 * Pure helpers for the challenge tools unit: participant progress,
 * check-in review counting, duplication dates, and the end-of-challenge
 * result summary. Kept free of Supabase/DOM so they unit-test directly,
 * mirroring meetups/hostTools.ts.
 */

export type ParticipantProgress = {
  userId: string;
  displayName: string;
  username: string;
  /** Counting check-ins (rejected excluded). */
  checkinCount: number;
  rejectedCount: number;
  progress: number;
  streak: number;
  completed: boolean;
  mine: boolean;
  isCreator: boolean;
};

export type ParticipantRow = {
  userId: string;
  displayName: string;
  username: string;
  joinedAt: string;
};

export type CheckinRow = {
  userId: string;
  checkinDate: string;
  reviewStatus?: string | null;
};

/**
 * Per-participant progress for the detail screen, best progress first
 * (then earliest joiner, so ties are stable). Participants with no
 * check-ins are included at 0% — the host sees who has not started.
 */
export function buildParticipantProgress(
  participants: ParticipantRow[],
  checkins: CheckinRow[],
  totalDays: number,
  myId: string | null,
  creatorId: string,
  today = localDateString(),
): ParticipantProgress[] {
  const datesByUser = new Map<string, string[]>();
  const rejectedByUser = new Map<string, number>();
  for (const checkin of checkins) {
    if (checkinCounts(checkin.reviewStatus)) {
      const list = datesByUser.get(checkin.userId) ?? [];
      if (!list.includes(checkin.checkinDate)) list.push(checkin.checkinDate);
      datesByUser.set(checkin.userId, list);
    } else {
      rejectedByUser.set(checkin.userId, (rejectedByUser.get(checkin.userId) ?? 0) + 1);
    }
  }
  return participants
    .map((participant): ParticipantProgress & { joinedAt: string } => {
      const dates = datesByUser.get(participant.userId) ?? [];
      return {
        userId: participant.userId,
        displayName: participant.displayName,
        username: participant.username,
        checkinCount: dates.length,
        rejectedCount: rejectedByUser.get(participant.userId) ?? 0,
        progress: progressPercent(dates.length, totalDays),
        streak: currentStreak(dates, today),
        completed: isChallengeCompleted(dates.length, totalDays),
        mine: !!myId && participant.userId === myId,
        isCreator: participant.userId === creatorId,
        joinedAt: participant.joinedAt,
      };
    })
    .sort((a, b) =>
      b.checkinCount - a.checkinCount || a.joinedAt.localeCompare(b.joinedAt))
    .map(({ joinedAt: _joinedAt, ...rest }) => rest);
}

function addDays(dateString: string, days: number): string {
  const [y, m, d] = dateString.split('-').map(Number);
  const date = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * Duplicate target dates: the same length, starting the day after the
 * original ends when that is still ahead, otherwise tomorrow — so a
 * finished challenge duplicates into a fresh next round, never into
 * the past.
 */
export function duplicateChallengeDates(
  startsOn: string, endsOn: string, today = localDateString(),
): { startsOn: string; endsOn: string } {
  const totalDays = totalChallengeDays(startsOn, endsOn);
  const dayAfterEnd = addDays(endsOn, 1);
  const start = dayAfterEnd > today ? dayAfterEnd : addDays(today, 1);
  return { startsOn: start, endsOn: addDays(start, totalDays - 1) };
}

export type ChallengeResultSummary = {
  participantCount: number;
  completerCount: number;
  /** Share of participants who checked in every day, 0-100. */
  completionRate: number;
  totalCheckins: number;
  /** Average counting check-ins per participant, one decimal. */
  averageCheckins: number;
};

/** End-of-challenge result, derived from participant progress rows. */
export function summarizeChallengeResult(
  progress: ParticipantProgress[],
): ChallengeResultSummary {
  const participantCount = progress.length;
  const completerCount = progress.filter((p) => p.completed).length;
  const totalCheckins = progress.reduce((sum, p) => sum + p.checkinCount, 0);
  return {
    participantCount,
    completerCount,
    completionRate: participantCount === 0
      ? 0
      : Math.round((completerCount / participantCount) * 100),
    totalCheckins,
    averageCheckins: participantCount === 0
      ? 0
      : Math.round((totalCheckins / participantCount) * 10) / 10,
  };
}

type SupabaseLike = NonNullable<ReturnType<typeof getSupabaseClient>>;

async function requireUserId(supabase: SupabaseLike): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error('not-signed-in');
  return user.id;
}

/** Creator announcements, newest first; pinned at the top of detail. */
export async function getChallengeAnnouncements(
  challengeId: string,
): Promise<AnnouncementsResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { announcements: [], migrationPending: true };
  const { data, error } = await supabase
    .from('challenge_announcements')
    .select('id,challenge_id,body,created_at')
    .eq('challenge_id', challengeId)
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) {
    if (isChallengeToolsUnavailable(error)) {
      return { announcements: [], migrationPending: true };
    }
    throw error;
  }
  return {
    announcements: (data ?? []).map((row: any): ChallengeAnnouncement => ({
      id: row.id,
      challengeId: row.challenge_id,
      body: row.body ?? '',
      createdAt: row.created_at,
    })),
    migrationPending: false,
  };
}

/** Post an announcement. RLS limits inserts to the challenge creator;
 *  a trigger notifies participants once the migration is applied. */
export async function createChallengeAnnouncement(
  challengeId: string, body: string,
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await requireUserId(supabase);
  const { error } = await supabase.from('challenge_announcements').insert({
    challenge_id: challengeId,
    user_id: myId,
    body: body.trim().slice(0, 2000),
  });
  if (error) {
    if (isChallengeToolsUnavailable(error)) {
      throw new Error('challenge-tools-unavailable');
    }
    throw error;
  }
}

export async function deleteChallengeAnnouncement(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await requireUserId(supabase);
  const { data, error } = await supabase
    .from('challenge_announcements')
    .delete()
    .eq('id', id)
    .eq('user_id', myId)
    .select('id');
  if (error) {
    if (isChallengeToolsUnavailable(error)) {
      throw new Error('challenge-tools-unavailable');
    }
    throw error;
  }
  if (!data || data.length === 0) throw new Error('challenge-tools-unavailable');
}

/**
 * Participant progress board for one challenge. Blocked members are
 * hidden both ways (RLS plus the client block list, same as the
 * check-in feed). Works before the tools migration; rejected
 * check-ins only stop counting once the review column exists.
 */
export async function getParticipantProgress(
  challenge: Challenge,
): Promise<ParticipantProgress[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  const [participantsResult, checkinsResult, blocked] = await Promise.all([
    supabase
      .from('challenge_participants')
      .select('user_id,joined_at')
      .eq('challenge_id', challenge.id)
      .limit(500),
    supabase
      .from('challenge_checkins')
      .select('user_id,checkin_date,review_status')
      .eq('challenge_id', challenge.id)
      .limit(2000),
    listBlockedIds(),
  ]);
  if (participantsResult.error) throw participantsResult.error;
  let checkinRows = checkinsResult.data as any[] | null;
  if (checkinsResult.error) {
    if (!isChallengeToolsUnavailable(checkinsResult.error)) {
      throw checkinsResult.error;
    }
    const fallback = await supabase
      .from('challenge_checkins')
      .select('user_id,checkin_date')
      .eq('challenge_id', challenge.id)
      .limit(2000);
    if (fallback.error) throw fallback.error;
    checkinRows = fallback.data;
  }
  const participantRows = (participantsResult.data ?? [])
    .filter((row: any) => !blocked.has(row.user_id));
  // Profiles in a second query: no FK-name guessing, and profiles RLS
  // simply omits private/blocked rows, which read as a generic member.
  const { data: profileRows } = participantRows.length > 0
    ? await supabase
      .from('profiles')
      .select('id,username,display_name')
      .in('id', participantRows.map((row: any) => row.user_id))
    : { data: [] as any[] };
  const profileById = new Map((profileRows ?? []).map((row: any) => [row.id, row]));
  const participants: ParticipantRow[] = participantRows.map((row: any) => {
    const profile = profileById.get(row.user_id);
    return {
      userId: row.user_id,
      displayName: profile?.display_name || profile?.username || 'MOAFANS member',
      username: profile?.username || '',
      joinedAt: row.joined_at ?? '',
    };
  });
  const checkins: CheckinRow[] = (checkinRows ?? [])
    .filter((row: any) => !blocked.has(row.user_id))
    .map((row: any) => ({
      userId: row.user_id,
      checkinDate: row.checkin_date,
      reviewStatus: row.review_status ?? null,
    }));
  return buildParticipantProgress(
    participants, checkins, challenge.totalDays, myId, challenge.createdBy,
  );
}

/**
 * Creator approves/rejects a participant check-in. RLS (tools
 * migration) limits updates to the challenge creator and never their
 * own check-in; a trigger notifies the author. Rejected check-ins
 * stop counting toward progress, streak, and the completion badge.
 */
export async function reviewCheckin(
  checkinId: string, status: Exclude<CheckinReviewStatus, 'pending'>,
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await requireUserId(supabase);
  const { data, error } = await supabase
    .from('challenge_checkins')
    .update({
      review_status: status,
      reviewed_by: myId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', checkinId)
    .select('id');
  if (error) {
    if (isChallengeToolsUnavailable(error)) {
      throw new Error('challenge-tools-unavailable');
    }
    throw error;
  }
  // No row updated means RLS blocked it (not the creator, own check-in,
  // or the review policy is not applied yet).
  if (!data || data.length === 0) throw new Error('challenge-tools-unavailable');
}

/**
 * Duplicate a challenge into its next round: same title, goal, topic,
 * cover, and length, starting after the original ends (or tomorrow).
 * Only the creator can duplicate; the copy is a fresh challenge with
 * the creator auto-joined by the existing trigger. Seed labels are
 * not copied — a duplicated sample becomes the creator's real round.
 */
export async function duplicateChallenge(challenge: Challenge): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await requireUserId(supabase);
  if (challenge.createdBy !== myId) throw new Error('not-creator');
  const { data: original, error: readError } = await supabase
    .from('challenges')
    .select('title,description,topic,daily_goal,cover_path,starts_on,ends_on')
    .eq('id', challenge.id)
    .single();
  if (readError) throw readError;
  const dates = duplicateChallengeDates(original.starts_on, original.ends_on);
  const { data, error } = await supabase
    .from('challenges')
    .insert({
      created_by: myId,
      title: original.title,
      description: original.description ?? '',
      topic: original.topic,
      daily_goal: original.daily_goal,
      cover_path: original.cover_path?.startsWith(`${myId}/`)
        ? original.cover_path : null,
      starts_on: dates.startsOn,
      ends_on: dates.endsOn,
    })
    .select('id')
    .single();
  if (error) throw error;
  return data.id as string;
}
