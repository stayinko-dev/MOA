import { getSupabaseClient } from '../../lib/supabase/client';
import { mapPostRow, POST_SELECT, type FeedPost } from '../feed/feedApi';

export type NotificationType =
  | 'like' | 'comment' | 'follow' | 'rsvp'
  | 'community_approved' | 'community_rejected'
  | 'challenge_joined' | 'challenge_checkin' | 'challenge_completed'
  | 'meetup_reminder' | 'challenge_reminder'
  | 'meetup_announcement' | 'waitlist_promoted'
  | 'meetup_rescheduled' | 'review_request'
  | 'challenge_announcement' | 'challenge_checkin_approved'
  | 'challenge_checkin_rejected' | 'challenge_checkin_comment' | 'mention'
  | 'event_news';

/** Settings groups, mirroring Instagram/Facebook notification controls. */
export type NotificationCategory =
  | 'social' | 'follows' | 'meetups' | 'challenges' | 'reminders' | 'events';

/**
 * Settings granularity (notifications unit): likes and comments are
 * separate switches, like Instagram/Facebook. The filter categories
 * above stay grouped ('social' covers both) so chips stay short.
 * Rows written before the split only have social_enabled; it seeds
 * both switches until the member changes one.
 */
export type NotificationPreferenceKey =
  | 'likes' | 'comments' | 'follows' | 'meetups' | 'challenges' | 'reminders' | 'events';

export type NotificationPreferences = Record<NotificationPreferenceKey, boolean>;

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  likes: true, comments: true, follows: true,
  meetups: true, challenges: true, reminders: true, events: true,
};

export function categoryForType(type: NotificationType): NotificationCategory {
  if (type === 'event_news') return 'events';
  if (type === 'like' || type === 'comment' || type === 'mention') return 'social';
  if (type === 'follow') return 'follows';
  if (type === 'rsvp' || type === 'community_approved' || type === 'community_rejected'
    || type === 'meetup_announcement' || type === 'waitlist_promoted'
    || type === 'meetup_rescheduled') {
    return 'meetups';
  }
  if (type === 'meetup_reminder' || type === 'challenge_reminder'
    || type === 'review_request') return 'reminders';
  return 'challenges';
}

export function isTypeEnabled(
  type: NotificationType, prefs: NotificationPreferences,
): boolean {
  if (type === 'like') return prefs.likes !== false;
  if (type === 'comment' || type === 'mention') return prefs.comments !== false;
  return prefs[categoryForType(type) as Exclude<NotificationCategory, 'social'>] !== false;
}

export function parsePreferences(value: unknown): NotificationPreferences {
  const row = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const pick = (key: string, fallback: boolean) =>
    typeof row[key] === 'boolean' ? row[key] as boolean : fallback;
  const legacySocial = pick('social_enabled', pick('social', true));
  return {
    likes: pick('likes_enabled', pick('likes', legacySocial)),
    comments: pick('comments_enabled', pick('comments', legacySocial)),
    follows: pick('follows_enabled', pick('follows', true)),
    meetups: pick('meetups_enabled', pick('meetups', true)),
    challenges: pick('challenges_enabled', pick('challenges', true)),
    reminders: pick('reminders_enabled', pick('reminders', true)),
    events: pick('events_enabled', pick('events', true)),
  };
}

const PREFS_STORAGE_KEY = 'moa-notification-preferences';

function readLocalPreferences(): NotificationPreferences {
  try {
    const raw = globalThis.localStorage?.getItem(PREFS_STORAGE_KEY);
    return raw ? parsePreferences(JSON.parse(raw)) : { ...DEFAULT_NOTIFICATION_PREFERENCES };
  } catch {
    return { ...DEFAULT_NOTIFICATION_PREFERENCES };
  }
}

function writeLocalPreferences(prefs: NotificationPreferences): void {
  try {
    globalThis.localStorage?.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Storage can be unavailable (private mode); the DB row is the source
    // of truth once the activities migration is applied.
  }
}

export type AppNotification = {
  id: string;
  type: NotificationType;
  actorId: string | null;
  actorName: string;
  actorUsername: string;
  postId: string | null;
  commentId: string | null;
  eventId: string | null;
  communityId: string | null;
  challengeId: string | null;
  /** Meetup title for rsvp notifications, post excerpt otherwise. */
  targetLabel: string | null;
  read: boolean;
  createdAt: string;
};

/**
 * `unavailable` means the notifications migration
 * (supabase/migrations/20261213_notifications.sql) has not been applied to
 * the Supabase project yet. The UI falls back to an empty list and a hidden
 * badge instead of surfacing an error.
 */
export type NotificationsResult = {
  notifications: AppNotification[];
  unavailable: boolean;
};

const NOTIFICATION_TYPES: NotificationType[] = [
  'like', 'comment', 'follow', 'rsvp',
  'community_approved', 'community_rejected',
  'challenge_joined', 'challenge_checkin', 'challenge_completed',
  'meetup_reminder', 'challenge_reminder',
  'meetup_announcement', 'waitlist_promoted',
  'meetup_rescheduled', 'review_request',
  'challenge_announcement', 'challenge_checkin_approved',
  'challenge_checkin_rejected', 'challenge_checkin_comment', 'mention', 'event_news',
];

/** PostgREST/Postgres errors that mean the table (or its columns) is absent. */
export function isNotificationsUnavailable(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const { code, message } = error as { code?: string; message?: string };
  if (code === 'PGRST205' || code === 'PGRST204' || code === '42P01' || code === '42703') {
    return true;
  }
  return typeof message === 'string'
    && /notifications/.test(message)
    && /(does not exist|not found|schema cache|could not find)/i.test(message);
}

export function mapNotificationRow(row: any): AppNotification | null {
  if (!row || !NOTIFICATION_TYPES.includes(row.type)) return null;
  const actor = Array.isArray(row.actor) ? row.actor[0] : row.actor;
  const post = Array.isArray(row.posts) ? row.posts[0] : row.posts;
  const event = Array.isArray(row.community_events)
    ? row.community_events[0]
    : row.community_events;
  const community = Array.isArray(row.communities) ? row.communities[0] : row.communities;
  const challenge = Array.isArray(row.challenges) ? row.challenges[0] : row.challenges;
  const excerpt = typeof post?.body === 'string' ? post.body.trim() : '';
  return {
    id: row.id,
    type: row.type,
    actorId: row.actor_id ?? null,
    // The actor profile can be hidden by profiles RLS (private/blocked);
    // fall back to a generic member label instead of dropping the row.
    actorName: actor?.display_name || actor?.username || (row.actor_id ? 'MOAFANS member' : 'MOAFANS'),
    actorUsername: actor?.username || 'member',
    postId: row.post_id ?? null,
    commentId: row.comment_id ?? null,
    eventId: row.event_id ?? null,
    communityId: row.community_id ?? null,
    challengeId: row.challenge_id ?? null,
    targetLabel: event?.title || community?.name || challenge?.title
      || (excerpt ? excerpt.slice(0, 80) : null),
    read: !!row.read_at,
    createdAt: row.created_at,
  };
}

type SupabaseLike = NonNullable<ReturnType<typeof getSupabaseClient>>;

async function myId(supabase: SupabaseLike): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}


/**
 * Per-category notification settings. Stored in
 * public.notification_preferences (20261214_activities_unit.sql); until
 * that migration is applied the same shape is kept in localStorage so the
 * toggles still work on this device. Disabled categories are excluded
 * from the list and the unread badge, and the DB triggers skip creating
 * them once the migration is in.
 */
export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  const supabase = getSupabaseClient();
  if (!supabase) return readLocalPreferences();
  const userId = await myId(supabase);
  if (!userId) return readLocalPreferences();
  // likes_enabled/comments_enabled arrive with the notifications unit
  // migration; fall back to the legacy grouped select until applied.
  let { data, error } = await supabase
    .from('notification_preferences')
    .select('social_enabled,likes_enabled,comments_enabled,follows_enabled,meetups_enabled,challenges_enabled,reminders_enabled')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    const fallback = await supabase
      .from('notification_preferences')
      .select('social_enabled,follows_enabled,meetups_enabled,challenges_enabled,reminders_enabled')
      .eq('user_id', userId)
      .maybeSingle();
    data = fallback.data as typeof data;
    error = fallback.error;
  }
  if (error || !data) return readLocalPreferences();
  const prefs = parsePreferences(data);
  writeLocalPreferences(prefs);
  return prefs;
}

export async function saveNotificationPreferences(
  prefs: NotificationPreferences,
): Promise<void> {
  writeLocalPreferences(prefs);
  const supabase = getSupabaseClient();
  if (!supabase) return;
  const userId = await myId(supabase);
  if (!userId) return;
  const base = {
    user_id: userId,
    // Legacy grouped column kept in sync so pre-migration triggers
    // still create rows the client then filters exactly.
    social_enabled: prefs.likes || prefs.comments,
    follows_enabled: prefs.follows,
    meetups_enabled: prefs.meetups,
    challenges_enabled: prefs.challenges,
    reminders_enabled: prefs.reminders,
    updated_at: new Date().toISOString(),
  };
  let { error } = await supabase.from('notification_preferences').upsert({
    ...base, likes_enabled: prefs.likes, comments_enabled: prefs.comments,
  });
  if (error) {
    // Split columns missing = migration pending; save the legacy shape.
    const fallback = await supabase.from('notification_preferences').upsert(base);
    error = fallback.error;
  }
  // Missing table = migration pending; the local copy above still applies.
  if (error && !isNotificationsUnavailable(error)
    && !/notification_preferences/.test(error.message ?? '')) {
    throw error;
  }
}

/** Newest first, capped at 50. RLS ("notifications read own") scopes rows. */
export async function getNotifications(): Promise<NotificationsResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { notifications: [], unavailable: true };
  const userId = await myId(supabase);
  if (!userId) return { notifications: [], unavailable: false };
  const prefs = await getNotificationPreferences();
  const baseSelect = 'id,type,actor_id,post_id,comment_id,event_id,read_at,created_at,'
    + 'actor:profiles!notifications_actor_id_fkey(username,display_name),'
    + 'posts(body),community_events(title)';
  // community_id/challenge_id arrive with the activities migration; fall
  // back to the base select until it is applied.
  let { data, error } = await supabase
    .from('notifications')
    .select(`${baseSelect},community_id,challenge_id,communities(name),challenges(title)`)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error && isNotificationsUnavailable(error)) {
    const fallback = await supabase
      .from('notifications')
      .select(baseSelect)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);
    data = fallback.data as typeof data;
    error = fallback.error;
  }
  if (error) {
    if (isNotificationsUnavailable(error)) return { notifications: [], unavailable: true };
    throw error;
  }
  const notifications = (data ?? [])
    .map(mapNotificationRow)
    .filter((n): n is AppNotification => n !== null)
    .filter((n) => isTypeEnabled(n.type, prefs));
  return { notifications, unavailable: false };
}

/** Unread count for the header badge; 0 when the table is not applied yet. */
export async function getUnreadNotificationCount(): Promise<number> {
  const supabase = getSupabaseClient();
  if (!supabase) return 0;
  const userId = await myId(supabase);
  if (!userId) return 0;
  const prefs = await getNotificationPreferences();
  const { data, error } = await supabase
    .from('notifications')
    .select('type')
    .eq('user_id', userId)
    .is('read_at', null)
    .limit(500);
  if (error) {
    if (isNotificationsUnavailable(error)) return 0;
    throw error;
  }
  return (data ?? []).filter((row: any) =>
    NOTIFICATION_TYPES.includes(row.type) && isTypeEnabled(row.type, prefs)).length;
}

export async function markNotificationRead(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id)
    .is('read_at', null);
  if (error && !isNotificationsUnavailable(error)) throw error;
}

/** Mark every row in a bundle read in one update. */
export async function markNotificationsRead(ids: string[]): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || ids.length === 0) return;
  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .in('id', ids)
    .is('read_at', null);
  if (error && !isNotificationsUnavailable(error)) throw error;
}

export async function markAllNotificationsRead(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  const userId = await myId(supabase);
  if (!userId) return;
  const prefs = await getNotificationPreferences();
  const enabledTypes = NOTIFICATION_TYPES.filter((type) => isTypeEnabled(type, prefs));
  if (enabledTypes.length === 0) return;
  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .in('type', enabledTypes)
    .is('read_at', null);
  if (error && !isNotificationsUnavailable(error)) throw error;
}

/**
 * Load the post a like/comment notification points at so the feed can open
 * its detail view even when the post is outside the current feed page.
 * Returns null when the post is gone or not visible to the viewer.
 */
export async function getNotificationPost(postId: string): Promise<FeedPost | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const userId = await myId(supabase);
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .eq('id', postId)
    .maybeSingle();
  if (error || !data) return null;
  return mapPostRow(supabase, data, userId);
}
