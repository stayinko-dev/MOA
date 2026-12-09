import type { getSupabaseClient } from '../../lib/supabase/client';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
const challengePhotoTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic']);

export type ChallengeCard = {
  id: string;
  creator_id: string;
  title: string;
  description: string;
  topic: string;
  daily_goal: string;
  starts_on: string;
  ends_on: string;
  target_days: number;
  max_participants: number | null;
  created_at: string;
  active_members: number;
  membership_status: 'active' | 'left' | 'completed' | null;
  photo_url?: string;
};

export type ChallengeDraft = {
  title: string;
  description: string;
  topic: string;
  dailyGoal: string;
  startsOn: string;
  endsOn: string;
  targetDays: number;
  maxParticipants: number | null;
};

export type ChallengeCheckin = { note: string; photo?: File | null };
export type ChallengeCheckinRecord = { id: string; note: string; created_at: string; photo_url: string | null };
export type ChallengeProgress = { checkin_count: number; current_streak: number; best_streak: number; is_complete: boolean; badge_awarded_at: string | null };

function cleanChallengeDraft(draft: ChallengeDraft): ChallengeDraft {
  const value = { ...draft, title: draft.title.trim(), description: draft.description.trim(), topic: draft.topic.trim(), dailyGoal: draft.dailyGoal.trim() };
  if (value.title.length < 2 || value.title.length > 80) throw new Error('Challenge titles must be between 2 and 80 characters.');
  if (value.description.length > 500) throw new Error('Challenge descriptions can be up to 500 characters.');
  if (!value.topic || value.topic.length > 60) throw new Error('Choose a valid challenge topic.');
  if (value.dailyGoal.length < 2 || value.dailyGoal.length > 140) throw new Error('Add a daily goal between 2 and 140 characters.');
  const parseDate = (date: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return Number.NaN;
    const timestamp = Date.parse(`${date}T00:00:00Z`);
    return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === date ? timestamp : Number.NaN;
  };
  const start = parseDate(value.startsOn);
  const end = parseDate(value.endsOn);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) throw new Error('Choose a valid challenge date range.');
  const duration = Math.floor((end - start) / 86_400_000) + 1;
  if (!Number.isInteger(value.targetDays) || value.targetDays < 1 || value.targetDays > duration) throw new Error('Target days must fit within the challenge dates.');
  if (value.maxParticipants !== null && (!Number.isInteger(value.maxParticipants) || value.maxParticipants < 2 || value.maxParticipants > 1000)) throw new Error('Participant limits must be between 2 and 1,000.');
  return value;
}

export async function loadChallenges(client: Client): Promise<ChallengeCard[]> {
  const { data, error } = await client.rpc('list_challenge_cards');
  if (error) throw error;
  return Array.isArray(data) ? data as ChallengeCard[] : [];
}

export async function createChallenge(client: Client, draft: ChallengeDraft): Promise<string> {
  const value = cleanChallengeDraft(draft);
  const { data, error } = await client.rpc('create_challenge', {
    target_title: value.title,
    target_description: value.description,
    target_topic: value.topic,
    target_daily_goal: value.dailyGoal,
    target_starts_on: value.startsOn,
    target_ends_on: value.endsOn,
    target_days: value.targetDays,
    target_max_participants: value.maxParticipants,
  });
  if (error) throw error;
  if (typeof data !== 'string') throw new Error('The challenge service returned an invalid result.');
  return data;
}

export async function joinChallenge(client: Client, challengeId: string): Promise<string> {
  const { data, error } = await client.rpc('join_challenge', { target_challenge: challengeId });
  if (error) throw error;
  if (typeof data !== 'string') throw new Error('Could not join this challenge.');
  return data;
}

export async function leaveChallenge(client: Client, challengeId: string): Promise<void> {
  const { error } = await client.rpc('leave_challenge', { target_challenge: challengeId });
  if (error) throw error;
}

export async function loadChallengeProgress(client: Client, challengeId: string): Promise<ChallengeProgress> {
  const { data, error } = await client.rpc('get_my_challenge_progress', { target_challenge: challengeId });
  if (error) throw error;
  if (!data || typeof data !== 'object') throw new Error('Could not load your challenge progress.');
  return data as ChallengeProgress;
}

export async function loadMyChallengeCheckins(client: Client, challengeId: string, userId: string): Promise<ChallengeCheckinRecord[]> {
  const { data, error } = await client.from('challenge_checkins').select('id,note,created_at,media_path')
    .eq('challenge_id', challengeId).eq('user_id', userId).order('checkin_date', { ascending: false }).limit(30);
  if (error) throw error;
  return Promise.all((data ?? []).map(async (row) => {
    const signed = row.media_path ? await client.storage.from('moa-media').createSignedUrl(row.media_path, 3600) : { data: null, error: null };
    return { id: row.id, note: row.note, created_at: row.created_at, photo_url: signed.data?.signedUrl ?? null };
  }));
}

export async function recordChallengeCheckin(client: Client, challengeId: string, checkin: ChallengeCheckin, userId: string): Promise<ChallengeProgress> {
  const note = checkin.note.trim();
  if (note.length < 2 || note.length > 1000) throw new Error('Check-ins must be between 2 and 1,000 characters.');
  const photo = checkin.photo ?? null;
  if (photo && !challengePhotoTypes.has(photo.type)) throw new Error('Choose a JPEG, PNG, WebP, or HEIC photo.');
  if (photo && photo.size > 10 * 1024 * 1024) throw new Error('Challenge photos must be 10 MB or smaller.');
  const path = photo ? `${userId}/challenge-checkins/${challengeId}/${crypto.randomUUID()}-${photo.name.replace(/[^a-zA-Z0-9._-]/g, '_')}` : null;
  try {
    if (photo && path) {
      const { error } = await client.storage.from('moa-media').upload(path, photo, { contentType: photo.type, upsert: false });
      if (error) throw error;
    }
    const { data, error } = await client.rpc('record_challenge_checkin', {
      target_challenge: challengeId,
      target_note: note,
      target_media_path: path,
    });
    if (error?.code === '23505') throw new Error('You already checked in today.');
    if (error) throw error;
    if (!data || typeof data !== 'object') throw new Error('Could not save your check-in.');
    return data as ChallengeProgress;
  } catch (error) {
    if (path) await client.storage.from('moa-media').remove([path]);
    throw error;
  }
}

