import { getSupabaseClient } from '../../lib/supabase/client';

/**
 * Web Push subscription (push & reminders unit).
 *
 * The VAPID public key is public by design and arrives at build time as
 * VITE_VAPID_PUBLIC_KEY. Without it the UI shows a "preparing" state and
 * never asks for notification permission. The matching private key must
 * live only in the future push-sending Edge Function's secrets; it is
 * never shipped to the browser.
 *
 * Subscriptions are stored in public.push_subscriptions
 * (20261215_push_reminders_unit.sql). Until that migration is applied,
 * subscribing rolls the browser subscription back and reports
 * `migrationPending` instead of leaving an orphan the server cannot see.
 */

export type PushStatus =
  | 'unsupported'      // no service worker / PushManager / Notification
  | 'preparing'        // no VAPID public key configured yet
  | 'denied'           // user blocked notifications in the browser
  | 'unsubscribed'
  | 'subscribed';

export function vapidPublicKey(
  environment: Record<string, string | undefined> = import.meta.env as Record<string, string | undefined>,
): string | null {
  const key = environment.VITE_VAPID_PUBLIC_KEY?.trim();
  return key ? key : null;
}

/** Decode a base64url VAPID key into the bytes pushManager expects. */
export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

export function pushSupported(): boolean {
  return typeof window !== 'undefined'
    && 'serviceWorker' in navigator
    && 'PushManager' in window
    && 'Notification' in window;
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!pushSupported()) return null;
  try {
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

export async function getPushStatus(): Promise<PushStatus> {
  if (!pushSupported()) return 'unsupported';
  if (!vapidPublicKey()) return 'preparing';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await registration();
  if (!reg) return 'unsupported';
  const subscription = await reg.pushManager.getSubscription();
  return subscription ? 'subscribed' : 'unsubscribed';
}

function isMissingTable(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const { code, message } = error as { code?: string; message?: string };
  return code === 'PGRST205' || code === '42P01'
    || (typeof message === 'string' && /push_subscriptions/.test(message)
      && /(does not exist|not found|schema cache|could not find)/i.test(message));
}

export type PushSubscribeResult =
  | { ok: true }
  | { ok: false; reason: 'unsupported' | 'preparing' | 'denied' | 'migrationPending' | 'failed' };

export async function subscribeToPush(): Promise<PushSubscribeResult> {
  if (!pushSupported()) return { ok: false, reason: 'unsupported' };
  const key = vapidPublicKey();
  if (!key) return { ok: false, reason: 'preparing' };
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return { ok: false, reason: 'denied' };
  const reg = await registration();
  if (!reg) return { ok: false, reason: 'unsupported' };
  let subscription: PushSubscription;
  try {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key) as BufferSource,
    });
  } catch {
    return { ok: false, reason: 'failed' };
  }
  const supabase = getSupabaseClient();
  const { data: sessionData } = supabase
    ? await supabase.auth.getSession()
    : { data: { session: null } };
  const userId = sessionData.session?.user.id;
  if (!supabase || !userId) {
    await subscription.unsubscribe().catch(() => false);
    return { ok: false, reason: 'failed' };
  }
  const json = subscription.toJSON();
  const { error } = await supabase.from('push_subscriptions').upsert({
    user_id: userId,
    endpoint: subscription.endpoint,
    p256dh: json.keys?.p256dh ?? '',
    auth: json.keys?.auth ?? '',
    user_agent: navigator.userAgent.slice(0, 300),
    updated_at: new Date().toISOString(),
  }, { onConflict: 'endpoint' });
  if (error) {
    // No server row = the sender could never reach this device. Roll the
    // browser subscription back so the toggle never lies.
    await subscription.unsubscribe().catch(() => false);
    return { ok: false, reason: isMissingTable(error) ? 'migrationPending' : 'failed' };
  }
  return { ok: true };
}

export async function unsubscribeFromPush(): Promise<boolean> {
  const reg = await registration();
  const subscription = reg ? await reg.pushManager.getSubscription() : null;
  if (subscription) {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from('push_subscriptions')
        .delete().eq('endpoint', subscription.endpoint);
    }
    await subscription.unsubscribe().catch(() => false);
  }
  return true;
}

/**
 * Ask the DB to materialize today's in-app reminders (meetup within
 * 24h, unchecked challenge). Idempotent server-side via dedupe keys;
 * silently a no-op until the migration is applied.
 */
export async function generateMyReminders(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  try {
    await supabase.rpc('generate_my_reminders');
    // Host tools unit: review requests for past meetups I attended and
    // have not reviewed yet. Same silent no-op before its migration.
    await supabase.rpc('generate_my_review_requests');
  } catch {
    // Migration pending or offline: Activity reminders still derive
    // client-side, so nothing breaks.
  }
}
