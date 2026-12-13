import { getSupabaseClient } from '../../lib/supabase/client';
import type { FeedPost } from '../feed/feedApi';

export type NotificationType = 'like' | 'comment' | 'follow' | 'rsvp';

export type AppNotification = {
  id: string;
  type: NotificationType;
  actorId: string | null;
  actorName: string;
  actorUsername: string;
  postId: string | null;
  commentId: string | null;
  eventId: string | null;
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

const NOTIFICATION_TYPES: NotificationType[] = ['like', 'comment', 'follow', 'rsvp'];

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
  const excerpt = typeof post?.body === 'string' ? post.body.trim() : '';
  return {
    id: row.id,
    type: row.type,
    actorId: row.actor_id ?? null,
    // The actor profile can be hidden by profiles RLS (private/blocked);
    // fall back to a generic member label instead of dropping the row.
    actorName: actor?.display_name || actor?.username || 'MOA member',
    actorUsername: actor?.username || 'member',
    postId: row.post_id ?? null,
    commentId: row.comment_id ?? null,
    eventId: row.event_id ?? null,
    targetLabel: event?.title || (excerpt ? excerpt.slice(0, 80) : null),
    read: !!row.read_at,
    createdAt: row.created_at,
  };
}

type SupabaseLike = NonNullable<ReturnType<typeof getSupabaseClient>>;

async function myId(supabase: SupabaseLike): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Newest first, capped at 50. RLS ("notifications read own") scopes rows. */
export async function getNotifications(): Promise<NotificationsResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { notifications: [], unavailable: true };
  const userId = await myId(supabase);
  if (!userId) return { notifications: [], unavailable: false };
  const { data, error } = await supabase
    .from('notifications')
    .select(
      'id,type,actor_id,post_id,comment_id,event_id,read_at,created_at,'
      + 'actor:profiles!notifications_actor_id_fkey(username,display_name),'
      + 'posts(body),community_events(title)',
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) {
    if (isNotificationsUnavailable(error)) return { notifications: [], unavailable: true };
    throw error;
  }
  const notifications = (data ?? [])
    .map(mapNotificationRow)
    .filter((n): n is AppNotification => n !== null);
  return { notifications, unavailable: false };
}

/** Unread count for the header badge; 0 when the table is not applied yet. */
export async function getUnreadNotificationCount(): Promise<number> {
  const supabase = getSupabaseClient();
  if (!supabase) return 0;
  const userId = await myId(supabase);
  if (!userId) return 0;
  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('read_at', null);
  if (error) {
    if (isNotificationsUnavailable(error)) return 0;
    throw error;
  }
  return count ?? 0;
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

export async function markAllNotificationsRead(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  const userId = await myId(supabase);
  if (!userId) return;
  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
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
    .select('id,user_id,body,created_at,profiles(username,display_name),likes(user_id),comments(id),post_topics(topic),post_media(storage_path,media_type,position)')
    .eq('id', postId)
    .maybeSingle();
  if (error || !data) return null;
  const row: any = data;
  const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
  const media = (Array.isArray(row.post_media) ? row.post_media : [])
    .filter((m: any) => m.media_type === 'image' && m.storage_path)
    .sort((a: any, b: any) => (a.position ?? 0) - (b.position ?? 0))
    .slice(0, 4);
  const imageUrls = (await Promise.all(media.map(async (m: any) => {
    if (/^https?:\/\//.test(m.storage_path)) return m.storage_path as string;
    const { data: signed } = await supabase.storage
      .from('moa-media').createSignedUrl(m.storage_path, 3600);
    return signed?.signedUrl ?? null;
  }))).filter((url): url is string => !!url);
  return {
    id: row.id,
    authorId: row.user_id,
    mine: !!userId && row.user_id === userId,
    displayName: profile?.display_name || profile?.username || 'MOA member',
    username: profile?.username || 'member',
    body: row.body ?? '',
    createdAt: row.created_at,
    likeCount: Array.isArray(row.likes) ? row.likes.length : 0,
    likedByMe: !!userId && Array.isArray(row.likes)
      && row.likes.some((l: any) => l.user_id === userId),
    commentCount: Array.isArray(row.comments) ? row.comments.length : 0,
    topics: (Array.isArray(row.post_topics) ? row.post_topics : [])
      .map((t: any) => t.topic).filter(Boolean),
    imageUrls,
    sample: false,
  };
}
