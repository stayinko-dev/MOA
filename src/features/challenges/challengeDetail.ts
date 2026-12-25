import { getSupabaseClient } from '../../lib/supabase/client';
import { listBlockedIds } from '../safety/safetyApi';
import {
  checkinCounts, isChallengeToolsUnavailable, localDateString,
  totalChallengeDays,
  type ChallengeCheckin, type ChallengePhase,
} from './challengesApi';
import type { ParticipantProgress } from './challengeTools';

/**
 * Challenge detail upgrade: timeline facts, participant ranking, the
 * check-in photo feed, cheer comments on check-ins, and admin
 * challenge-detail metrics.
 *
 * Pure helpers stay free of Supabase so every rule unit-tests directly.
 * Cheer comments live in challenge_checkin_comments
 * (20261215_challenge_detail_unit.sql); until that migration is
 * applied reads report migrationPending and writes fail with
 * 'challenge-detail-unavailable', so the screen shows an honest
 * "opens after the database update" note instead of fake comments.
 * Everything else works on the existing schema.
 */

// ------------------------------------------------------------- timeline

export type ChallengeTimeline = {
  phase: ChallengePhase;
  totalDays: number;
  /** 1-based day of the challenge today; 0 before it starts, capped
   *  at totalDays after it ends. */
  dayNumber: number;
  /** Days until the start (upcoming only, else 0). */
  startsInDays: number;
  /** Days left including today while active (0 once ended). */
  remainingDays: number;
  /** Days since the end (ended only, else 0). */
  endedDaysAgo: number;
  /** Share of the period elapsed, 0-100. */
  periodProgress: number;
};

function parseDate(value: string): number {
  const [y, m, d] = value.split('-').map(Number);
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1);
}

function dayDiff(from: string, to: string): number {
  return Math.round((parseDate(to) - parseDate(from)) / 86_400_000);
}

/** Where today sits inside the challenge period. */
export function challengeTimeline(
  startsOn: string, endsOn: string, today = localDateString(),
): ChallengeTimeline {
  const totalDays = totalChallengeDays(startsOn, endsOn);
  if (today < startsOn) {
    return {
      phase: 'upcoming', totalDays, dayNumber: 0,
      startsInDays: dayDiff(today, startsOn),
      remainingDays: totalDays, endedDaysAgo: 0, periodProgress: 0,
    };
  }
  if (today > endsOn) {
    return {
      phase: 'ended', totalDays, dayNumber: totalDays,
      startsInDays: 0, remainingDays: 0,
      endedDaysAgo: dayDiff(endsOn, today), periodProgress: 100,
    };
  }
  const dayNumber = dayDiff(startsOn, today) + 1;
  return {
    phase: 'active', totalDays, dayNumber,
    startsInDays: 0,
    remainingDays: totalDays - dayNumber + 1,
    endedDaysAgo: 0,
    periodProgress: Math.min(100, Math.round((dayNumber / totalDays) * 100)),
  };
}

// -------------------------------------------------------------- ranking

export type RankedParticipant = ParticipantProgress & {
  /** Competition ranking ("1224"): ties share a rank. */
  rank: number;
  /** Top three with at least one counting check-in. */
  isTop: boolean;
};

/**
 * Add ranks to the already-sorted participant progress board. Rank is
 * by counting check-ins only, so equal effort reads as a tie instead
 * of an arbitrary order; join order still decides display order.
 */
export function rankParticipants(
  progress: ParticipantProgress[],
): RankedParticipant[] {
  let rank = 0;
  let previousCount: number | null = null;
  return progress.map((participant, index) => {
    if (participant.checkinCount !== previousCount) {
      rank = index + 1;
      previousCount = participant.checkinCount;
    }
    return {
      ...participant,
      rank,
      isTop: rank <= 3 && participant.checkinCount > 0,
    };
  });
}

/** My rank for the detail header; null when I am not a participant. */
export function myRank(progress: ParticipantProgress[]): number | null {
  const mine = rankParticipants(progress).find((p) => p.mine);
  return mine ? mine.rank : null;
}

// ------------------------------------------------------------ photo feed

/**
 * Check-ins with a photo, newest first, for the photo grid. Rejected
 * check-ins stay in the text feed with their badge but are not
 * showcased as photos.
 */
export function photoCheckins<T extends Pick<
  ChallengeCheckin, 'photoUrl' | 'reviewStatus' | 'createdAt'
>>(checkins: T[]): T[] {
  return checkins
    .filter((checkin) => !!checkin.photoUrl && checkinCounts(checkin.reviewStatus))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// ---------------------------------------------------------- admin metrics

export type ChallengeDetailMetrics = {
  /** Challenges whose period includes today. */
  activeChallenges: number;
  /** Counting check-ins dated today. */
  todayCheckins: number;
  /** Counting check-ins with a photo. */
  photoCheckins: number;
  /** Cheer comments in all; null until the detail migration. */
  cheerComments: number | null;
  /** Share of ended-challenge participants who checked in every day,
   *  whole percent; null with no ended participants (never fake 0). */
  completionRatePercent: number | null;
};

/**
 * Admin challenge-detail metrics from real challenge / participant /
 * check-in rows. The caller returns nulls instead when a table cannot
 * be read; cheerComments passes through as null before its migration.
 */
export function summarizeChallengeDetailMetrics(input: {
  challenges: { id: string; startsOn: string; endsOn: string }[];
  participants: { challengeId: string; userId: string }[];
  checkins: {
    challengeId: string; userId: string; checkinDate: string;
    hasPhoto: boolean; reviewStatus?: string | null;
  }[];
  cheerComments: number | null;
  today?: string;
}): ChallengeDetailMetrics {
  const today = input.today ?? localDateString();
  const counting = input.checkins.filter((c) => checkinCounts(c.reviewStatus));
  const ended = input.challenges.filter((c) => c.endsOn < today);
  const endedIds = new Set(ended.map((c) => c.id));
  const totalDaysById = new Map(
    ended.map((c) => [c.id, totalChallengeDays(c.startsOn, c.endsOn)]),
  );
  const datesByParticipant = new Map<string, Set<string>>();
  for (const checkin of counting) {
    if (!endedIds.has(checkin.challengeId)) continue;
    const key = `${checkin.challengeId}:${checkin.userId}`;
    const dates = datesByParticipant.get(key) ?? new Set<string>();
    dates.add(checkin.checkinDate);
    datesByParticipant.set(key, dates);
  }
  const endedParticipants = input.participants
    .filter((p) => endedIds.has(p.challengeId));
  const completers = endedParticipants.filter((p) => {
    const total = totalDaysById.get(p.challengeId) ?? 0;
    const done = datesByParticipant.get(`${p.challengeId}:${p.userId}`)?.size ?? 0;
    return total > 0 && done >= total;
  }).length;
  return {
    activeChallenges: input.challenges
      .filter((c) => c.startsOn <= today && today <= c.endsOn).length,
    todayCheckins: counting.filter((c) => c.checkinDate === today).length,
    photoCheckins: counting.filter((c) => c.hasPhoto).length,
    cheerComments: input.cheerComments,
    completionRatePercent: endedParticipants.length === 0
      ? null
      : Math.round((completers / endedParticipants.length) * 100),
  };
}

// ---------------------------------------------------------- cheer comments

export type CheerComment = {
  id: string;
  checkinId: string;
  challengeId: string;
  userId: string;
  displayName: string;
  username: string;
  body: string;
  createdAt: string;
  mine: boolean;
};

export type CheerCommentsResult = {
  /** Oldest first per check-in, the way comment threads read. */
  byCheckin: Record<string, CheerComment[]>;
  /** True until 20261215_challenge_detail_unit.sql is applied. */
  migrationPending: boolean;
};

type SupabaseLike = NonNullable<ReturnType<typeof getSupabaseClient>>;

async function requireUserId(supabase: SupabaseLike): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error('not-signed-in');
  const { data: profile } = await supabase
    .from('profiles').select('id').eq('id', user.id).maybeSingle();
  if (!profile) throw new Error('profile-missing');
  return user.id;
}

/**
 * Cheer comments for one challenge, grouped by check-in. Blocked
 * authors are hidden both ways (RLS plus the client block list, same
 * as the check-in feed).
 */
export async function getCheerComments(
  challengeId: string,
): Promise<CheerCommentsResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { byCheckin: {}, migrationPending: true };
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  const { data, error } = await supabase
    .from('challenge_checkin_comments')
    .select('id,checkin_id,challenge_id,user_id,body,created_at')
    .eq('challenge_id', challengeId)
    .order('created_at', { ascending: true })
    .limit(500);
  if (error) {
    if (isChallengeToolsUnavailable(error)) {
      return { byCheckin: {}, migrationPending: true };
    }
    throw error;
  }
  const blocked = await listBlockedIds();
  const visible = (data ?? []).filter((row: any) => !blocked.has(row.user_id));
  // Profiles in a second query: no FK-name guessing, and profiles RLS
  // simply omits private/blocked rows, which read as a generic member.
  const authorIds = [...new Set(visible.map((row: any) => row.user_id as string))];
  const { data: profileRows } = authorIds.length > 0
    ? await supabase
      .from('profiles')
      .select('id,username,display_name')
      .in('id', authorIds)
    : { data: [] as any[] };
  const profileById = new Map((profileRows ?? []).map((row: any) => [row.id, row]));
  const byCheckin: Record<string, CheerComment[]> = {};
  for (const row of visible) {
    const profile = profileById.get(row.user_id);
    const comment: CheerComment = {
      id: row.id,
      checkinId: row.checkin_id,
      challengeId: row.challenge_id,
      userId: row.user_id,
      displayName: profile?.display_name || profile?.username || 'MOAFANS member',
      username: profile?.username || '',
      body: row.body ?? '',
      createdAt: row.created_at,
      mine: !!myId && row.user_id === myId,
    };
    const list = byCheckin[comment.checkinId] ?? [];
    list.push(comment);
    byCheckin[comment.checkinId] = list;
  }
  return { byCheckin, migrationPending: false };
}

/**
 * Cheer on a check-in. RLS limits inserts to members who can see the
 * challenge and are not blocked with the check-in author; a trigger
 * notifies the author once the migration is applied.
 */
export async function createCheerComment(input: {
  challengeId: string;
  checkinId: string;
  body: string;
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await requireUserId(supabase);
  const body = input.body.trim().slice(0, 500);
  if (!body) throw new Error('empty-comment');
  const { error } = await supabase.from('challenge_checkin_comments').insert({
    checkin_id: input.checkinId,
    challenge_id: input.challengeId,
    user_id: myId,
    body,
  });
  if (error) {
    if (isChallengeToolsUnavailable(error)) {
      throw new Error('challenge-detail-unavailable');
    }
    throw error;
  }
}

export async function deleteCheerComment(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await requireUserId(supabase);
  const { data, error } = await supabase
    .from('challenge_checkin_comments')
    .delete()
    .eq('id', id)
    .eq('user_id', myId)
    .select('id');
  if (error) {
    if (isChallengeToolsUnavailable(error)) {
      throw new Error('challenge-detail-unavailable');
    }
    throw error;
  }
  if (!data || data.length === 0) throw new Error('challenge-detail-unavailable');
}
