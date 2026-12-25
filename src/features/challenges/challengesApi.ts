import { getSupabaseClient } from '../../lib/supabase/client';
import { POST_TOPICS } from '../feed/feedApi';
import { compressPhoto } from '../feed/photo';
import { listBlockedIds } from '../safety/safetyApi';

export { POST_TOPICS as CHALLENGE_TOPICS };

export type ChallengePhase = 'upcoming' | 'active' | 'ended';

export type Challenge = {
  id: string;
  createdBy: string;
  title: string;
  description: string;
  topic: string;
  dailyGoal: string;
  coverUrl: string | null;
  startsOn: string;
  endsOn: string;
  totalDays: number;
  phase: ChallengePhase;
  participantCount: number;
  joined: boolean;
  mine: boolean;
  myCheckinCount: number;
  myProgress: number;
  myStreak: number;
  checkedInToday: boolean;
  completedByMe: boolean;
  /** Real challenge created by the admin seed tool, labeled sample. */
  seed?: boolean;
};

export type CheckinReviewStatus = 'pending' | 'approved' | 'rejected';

/**
 * A check-in counts toward progress/streak/badge unless the creator
 * rejected it. Pending and approved both count: review is a quality
 * gate the creator applies after the fact, not a queue members wait in
 * before their day counts. Rows from before the review migration have
 * no status and count as pending.
 */
export function checkinCounts(status: string | null | undefined): boolean {
  return status !== 'rejected';
}

export type ChallengeCheckin = {
  id: string;
  challengeId: string;
  userId: string;
  displayName: string;
  username: string;
  checkinDate: string;
  body: string;
  photoUrl: string | null;
  createdAt: string;
  mine: boolean;
  /** Creator review state; 'pending' until the tools migration and
   *  for check-ins nobody has reviewed yet. */
  reviewStatus: CheckinReviewStatus;
};

export type ChallengeAnnouncement = {
  id: string;
  challengeId: string;
  body: string;
  createdAt: string;
};

export type AnnouncementsResult = {
  announcements: ChallengeAnnouncement[];
  /** True until 20261215_challenge_tools_unit.sql is applied. */
  migrationPending: boolean;
};

export type ChallengesResult = {
  challenges: Challenge[];
  /** True until 20261214_challenges_unit.sql is applied. */
  migrationPending: boolean;
};

export type ChallengeBadge = {
  challengeId: string;
  title: string;
  topic: string;
  totalDays: number;
  endsOn: string;
};

/** Local calendar date (YYYY-MM-DD); check-ins are a local-day habit. */
export function localDateString(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseDate(value: string): number {
  const [y, m, d] = value.split('-').map(Number);
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1);
}

export function totalChallengeDays(startsOn: string, endsOn: string): number {
  return Math.max(1, Math.round((parseDate(endsOn) - parseDate(startsOn)) / 86_400_000) + 1);
}

export function challengePhase(
  startsOn: string, endsOn: string, today = localDateString(),
): ChallengePhase {
  if (today < startsOn) return 'upcoming';
  if (today > endsOn) return 'ended';
  return 'active';
}

/**
 * Current streak: consecutive checked-in days ending today, or ending
 * yesterday when today is not checked in yet (the streak is still
 * alive until the day ends) — the standard habit-app rule.
 */
export function currentStreak(dates: string[], today = localDateString()): number {
  const set = new Set(dates);
  let cursor = parseDate(today);
  if (!set.has(today)) cursor -= 86_400_000;
  let streak = 0;
  while (set.has(new Date(cursor).toISOString().slice(0, 10))) {
    streak += 1;
    cursor -= 86_400_000;
  }
  return streak;
}

export function progressPercent(checkinCount: number, totalDays: number): number {
  if (totalDays <= 0) return 0;
  return Math.min(100, Math.round((checkinCount / totalDays) * 100));
}

/** Completion badge rule: checked in on every day of the challenge. */
export function isChallengeCompleted(checkinCount: number, totalDays: number): boolean {
  return totalDays > 0 && checkinCount >= totalDays;
}

export function isMissingTableError(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  const message = error instanceof Error ? error.message : String(error ?? '');
  return code === '42P01' || code === 'PGRST205'
    || /relation .* does not exist|Could not find the table/i.test(message);
}

/** Missing table/column: the challenge tools migration is not applied. */
export function isChallengeToolsUnavailable(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  const message = error instanceof Error ? error.message : String(error ?? '');
  return isMissingTableError(error) || code === '42703' || code === 'PGRST204'
    || /column .* does not exist|schema cache/i.test(message);
}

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

async function signedUrl(supabase: SupabaseLike, path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data } = await supabase.storage.from('moa-media').createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

async function mapChallenge(
  supabase: SupabaseLike, row: any, myId: string | null,
  myDatesByChallenge: Map<string, string[]>,
  checkedTodayIds: Set<string> = new Set(),
): Promise<Challenge> {
  const participants = Array.isArray(row.challenge_participants)
    ? row.challenge_participants : [];
  const totalDays = totalChallengeDays(row.starts_on, row.ends_on);
  const myDates = myDatesByChallenge.get(row.id) ?? [];
  const today = localDateString();
  return {
    id: row.id,
    createdBy: row.created_by,
    title: row.title ?? '',
    description: row.description ?? '',
    topic: row.topic ?? '',
    dailyGoal: row.daily_goal ?? '',
    coverUrl: await signedUrl(supabase, row.cover_path ?? null),
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    totalDays,
    phase: challengePhase(row.starts_on, row.ends_on, today),
    participantCount: participants.length,
    joined: !!myId && participants.some((p: any) => p.user_id === myId),
    mine: !!myId && row.created_by === myId,
    myCheckinCount: myDates.length,
    myProgress: progressPercent(myDates.length, totalDays),
    myStreak: currentStreak(myDates, today),
    checkedInToday: checkedTodayIds.has(row.id) || myDates.includes(today),
    completedByMe: isChallengeCompleted(myDates.length, totalDays),
  };
}

const CHALLENGE_SELECT =
  'id,created_by,title,description,topic,daily_goal,cover_path,starts_on,ends_on,status,created_at,challenge_participants(user_id)';

/**
 * All challenges, active first then upcoming, ended last.
 *
 * Before 20261214_challenges_unit.sql is applied the table does not
 * exist; that is reported as migrationPending so the screen can show
 * an honest "opens after the database update" note instead of fake
 * sample challenges. RLS hides blocked creators' challenges.
 */
export async function getChallenges(): Promise<ChallengesResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { challenges: [], migrationPending: true };
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  const { data, error } = await supabase
    .from('challenges')
    .select(CHALLENGE_SELECT)
    .order('starts_on', { ascending: true })
    .limit(100);
  if (error) {
    if (isMissingTableError(error)) return { challenges: [], migrationPending: true };
    throw error;
  }
  const myDatesByChallenge = new Map<string, string[]>();
  const checkedTodayIds = new Set<string>();
  if (myId) {
    // Rejected check-ins stop counting once the review column exists;
    // before the tools migration every check-in counts.
    let mineQuery = await supabase
      .from('challenge_checkins')
      .select('challenge_id,checkin_date,review_status')
      .eq('user_id', myId);
    if (mineQuery.error && isChallengeToolsUnavailable(mineQuery.error)) {
      mineQuery = await supabase
        .from('challenge_checkins')
        .select('challenge_id,checkin_date')
        .eq('user_id', myId) as typeof mineQuery;
    }
    (mineQuery.data ?? []).forEach((row: any) => {
      // A rejected check-in still occupies today's unique slot.
      if (row.checkin_date === localDateString()) checkedTodayIds.add(row.challenge_id);
    });
    (mineQuery.data ?? []).filter((row: any) => checkinCounts(row.review_status))
      .forEach((row: any) => {
        const list = myDatesByChallenge.get(row.challenge_id) ?? [];
        list.push(row.checkin_date);
        myDatesByChallenge.set(row.challenge_id, list);
      });
  }
  const challenges = await Promise.all(
    (data ?? []).map((row: any) => mapChallenge(supabase, row, myId, myDatesByChallenge, checkedTodayIds)),
  );
  // Seed flag (seed unit migration), read separately so the list works
  // before it is applied; the [Sample] title prefix labels seed rows
  // until then.
  if (challenges.length > 0) {
    const { data: seedRows } = await supabase
      .from('challenges').select('id,is_seed')
      .in('id', challenges.map((challenge) => challenge.id));
    const seedIds = new Set(
      (seedRows ?? []).filter((row: any) => row.is_seed).map((row: any) => row.id),
    );
    challenges.forEach((challenge) => { challenge.seed = seedIds.has(challenge.id); });
  }
  const phaseRank: Record<ChallengePhase, number> = { active: 0, upcoming: 1, ended: 2 };
  challenges.sort((a, b) =>
    phaseRank[a.phase] - phaseRank[b.phase] || a.startsOn.localeCompare(b.startsOn));
  return { challenges, migrationPending: false };
}

export async function createChallenge(input: {
  title: string;
  description: string;
  topic: string;
  dailyGoal: string;
  startsOn: string;
  endsOn: string;
  cover?: File | null;
  /** Admin seed tool only: label the challenge as sample data. */
  isSeed?: boolean;
}): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await requireUserId(supabase);

  // Cover first (private moa-media, own folder, EXIF stripped by
  // compressPhoto); removed again if the insert fails.
  let coverPath: string | null = null;
  if (input.cover) {
    const blob = await compressPhoto(input.cover);
    coverPath = `${myId}/challenges/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage
      .from('moa-media').upload(coverPath, blob, { contentType: 'image/jpeg' });
    if (error) throw error;
  }
  const { data, error } = await supabase
    .from('challenges')
    .insert({
      created_by: myId,
      title: input.title.trim(),
      description: input.description.trim(),
      topic: input.topic,
      daily_goal: input.dailyGoal.trim(),
      cover_path: coverPath,
      starts_on: input.startsOn,
      ends_on: input.endsOn,
    })
    .select('id')
    .single();
  if (error) {
    if (coverPath) await supabase.storage.from('moa-media').remove([coverPath]);
    throw error;
  }
  if (input.isSeed) {
    // Separate update: before the seed migration the column does not
    // exist and the [Sample] title prefix carries the label.
    await supabase.from('challenges').update({ is_seed: true }).eq('id', data.id);
  }
  return data.id as string;
}

export async function joinChallenge(challengeId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await requireUserId(supabase);
  const { error } = await supabase
    .from('challenge_participants')
    .insert({ challenge_id: challengeId, user_id: myId });
  // Already joined is the desired end state.
  if (error && error.code !== '23505') throw error;
}

export async function leaveChallenge(challengeId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await requireUserId(supabase);
  const { error } = await supabase
    .from('challenge_participants')
    .delete()
    .eq('challenge_id', challengeId)
    .eq('user_id', myId);
  if (error) throw error;
}

/** Check-in feed for one challenge, newest first, blocked hidden. */
export async function getCheckins(challengeId: string): Promise<ChallengeCheckin[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  const baseSelect = 'id,challenge_id,user_id,checkin_date,body,photo_path,created_at,'
    + 'profiles!challenge_checkins_user_id_fkey(username,display_name)';
  let query = await supabase
    .from('challenge_checkins')
    .select(`${baseSelect},review_status`)
    .eq('challenge_id', challengeId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (query.error && isChallengeToolsUnavailable(query.error)) {
    // Before the tools migration there is no review state; every
    // check-in reads as pending and counts.
    query = await supabase
      .from('challenge_checkins')
      .select(baseSelect)
      .eq('challenge_id', challengeId)
      .order('created_at', { ascending: false })
      .limit(100) as typeof query;
  }
  const { data, error } = query;
  if (error) throw error;
  const blocked = await listBlockedIds();
  const visible = (data ?? []).filter((row: any) => !blocked.has(row.user_id));
  return Promise.all(visible.map(async (row: any): Promise<ChallengeCheckin> => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: row.id,
      challengeId: row.challenge_id,
      userId: row.user_id,
      displayName: profile?.display_name || profile?.username || 'MOAFANS member',
      username: profile?.username || '',
      checkinDate: row.checkin_date,
      body: row.body ?? '',
      photoUrl: await signedUrl(supabase, row.photo_path ?? null),
      createdAt: row.created_at,
      mine: !!myId && row.user_id === myId,
      reviewStatus: (['approved', 'rejected'].includes(row.review_status)
        ? row.review_status : 'pending') as CheckinReviewStatus,
    };
  }));
}

/**
 * Today's check-in. The unique (challenge, user, date) constraint is
 * the duplicate guard; a second attempt surfaces as
 * 'already-checked-in'. Photo uploads first and is removed on failure.
 */
export async function createCheckin(input: {
  challengeId: string;
  body: string;
  photo?: File | null;
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await requireUserId(supabase);
  let photoPath: string | null = null;
  if (input.photo) {
    const blob = await compressPhoto(input.photo);
    photoPath = `${myId}/challenges/checkins/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage
      .from('moa-media').upload(photoPath, blob, { contentType: 'image/jpeg' });
    if (error) throw error;
  }
  const { error } = await supabase.from('challenge_checkins').insert({
    challenge_id: input.challengeId,
    user_id: myId,
    checkin_date: localDateString(),
    body: input.body.trim(),
    photo_path: photoPath,
  });
  if (error) {
    if (photoPath) await supabase.storage.from('moa-media').remove([photoPath]);
    if (error.code === '23505') throw new Error('already-checked-in');
    throw error;
  }
}

export async function deleteCheckin(checkinId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const myId = await requireUserId(supabase);
  const { data, error } = await supabase
    .from('challenge_checkins')
    .delete()
    .eq('id', checkinId)
    .eq('user_id', myId)
    .select('photo_path');
  if (error) throw error;
  const paths = (data ?? []).map((row: any) => row.photo_path).filter(Boolean);
  if (paths.length > 0) await supabase.storage.from('moa-media').remove(paths);
}

/**
 * Completion badges for my profile, derived from check-in rows so a
 * deleted check-in or challenge removes the badge with it. Returns []
 * before the migration is applied.
 */
export async function getMyChallengeBadges(): Promise<ChallengeBadge[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id;
  if (!myId) return [];
  const { data: challenges, error } = await supabase
    .from('challenges')
    .select('id,title,topic,starts_on,ends_on,challenge_participants!inner(user_id)')
    .eq('challenge_participants.user_id', myId);
  if (error || !challenges || challenges.length === 0) return [];
  let mineQuery = await supabase
    .from('challenge_checkins')
    .select('challenge_id,checkin_date,review_status')
    .eq('user_id', myId);
  if (mineQuery.error && isChallengeToolsUnavailable(mineQuery.error)) {
    mineQuery = await supabase
      .from('challenge_checkins')
      .select('challenge_id,checkin_date')
      .eq('user_id', myId) as typeof mineQuery;
  }
  const counts = new Map<string, number>();
  (mineQuery.data ?? []).filter((row: any) => checkinCounts(row.review_status))
    .forEach((row: any) => {
      counts.set(row.challenge_id, (counts.get(row.challenge_id) ?? 0) + 1);
    });
  return challenges
    .map((row: any): ChallengeBadge => ({
      challengeId: row.id,
      title: row.title ?? '',
      topic: row.topic ?? '',
      totalDays: totalChallengeDays(row.starts_on, row.ends_on),
      endsOn: row.ends_on,
    }))
    .filter((badge) => isChallengeCompleted(counts.get(badge.challengeId) ?? 0, badge.totalDays))
    .sort((a, b) => b.endsOn.localeCompare(a.endsOn));
}
