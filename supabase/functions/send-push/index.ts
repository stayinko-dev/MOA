// MOAFANS web-push sender (Supabase Edge Function).
//
// Sends Web Push for fresh, unread, unsent notification rows and stamps
// notifications.push_sent_at so each notification is pushed at most
// once. Subscriptions the push service reports gone (404/410) are
// deleted. Payloads are generic lines only (see payload.ts); no member
// content ever leaves in a push.
//
// Deploy + secrets (see docs/push-scheduled-gates.md):
//   supabase functions deploy send-push --project-ref <project-ref>
//   supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... \
//     VAPID_SUBJECT=mailto:<support-email> CRON_SECRET=...
// The VAPID private key lives ONLY in Edge Function secrets. Never
// commit it, never put it in GitHub variables, never paste it in chat.
// The matching public key goes in the GitHub Actions variable
// VITE_VAPID_PUBLIC_KEY (public by design) for the browser build.
//
// Invocation: schedule every minute (pg_cron + pg_net, or an external
// scheduler) with header `x-cron-secret: <CRON_SECRET>`, or call with
// the service-role key as Bearer. Member JWTs are rejected: a member
// must never trigger pushes to other members.
//   POST {}                     -> scan unsent notifications (batch)
//   POST { notification_id }    -> send just that one
//
// Requires migration 20261220_gate_push_scheduled.sql (push_sent_at).

import { createClient } from 'jsr:@supabase/supabase-js@2';
// @ts-ignore npm specifier resolved by the Edge runtime.
import webpush from 'npm:web-push@3.6.7';
import {
  buildPushPayload, isFreshForPush, isGoneSubscriptionStatus,
  type PushNotificationRow,
} from './payload.ts';

const BATCH_LIMIT = 200;

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function authorized(req: Request): boolean {
  const cronSecret = Deno.env.get('CRON_SECRET');
  if (cronSecret && req.headers.get('x-cron-secret') === cronSecret) return true;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const auth = req.headers.get('authorization') ?? '';
  return Boolean(serviceKey) && auth === `Bearer ${serviceKey}`;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method-not-allowed' }, 405);
  if (!authorized(req)) return json({ error: 'unauthorized' }, 401);

  const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY');
  const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY');
  const vapidSubject = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:support@example.com';
  if (!vapidPublic || !vapidPrivate) {
    // Honest preparing state: keys not registered yet, nothing sent.
    return json({ ok: false, reason: 'vapid-not-configured', sent: 0 });
  }
  webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  let notificationId: string | null = null;
  try {
    const body = await req.json().catch(() => ({}));
    if (typeof body?.notification_id === 'string') notificationId = body.notification_id;
  } catch { /* empty body = batch scan */ }

  let query = supabase
    .from('notifications')
    .select('id,user_id,actor_id,type,post_id,event_id,created_at,read_at,push_sent_at')
    .is('push_sent_at', null)
    .is('read_at', null)
    .order('created_at', { ascending: true })
    .limit(BATCH_LIMIT);
  if (notificationId) query = query.eq('id', notificationId);
  const { data: rows, error } = await query;
  if (error) return json({ ok: false, reason: 'query-failed', detail: error.message }, 500);

  const now = new Date();
  let sent = 0;
  let skippedStale = 0;
  let removedSubscriptions = 0;

  for (const row of (rows ?? []) as Array<PushNotificationRow & {
    read_at: string | null; push_sent_at: string | null;
  }>) {
    if (!isFreshForPush(row, now)) {
      // Stamp stale rows so they are never scanned again, push nothing.
      await supabase.from('notifications')
        .update({ push_sent_at: now.toISOString() }).eq('id', row.id);
      skippedStale += 1;
      continue;
    }
    const { data: subs } = await supabase
      .from('push_subscriptions')
      .select('id,endpoint,p256dh,auth')
      .eq('user_id', row.user_id);
    const payload = JSON.stringify(buildPushPayload(row));
    for (const sub of subs ?? []) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload,
        );
        sent += 1;
      } catch (err) {
        const status = (err as { statusCode?: number })?.statusCode ?? 0;
        if (isGoneSubscriptionStatus(status)) {
          await supabase.from('push_subscriptions').delete().eq('id', sub.id);
          removedSubscriptions += 1;
        }
        // Other failures: leave the subscription; the notification is
        // still stamped below so one bad endpoint cannot loop forever.
      }
    }
    await supabase.from('notifications')
      .update({ push_sent_at: new Date().toISOString() }).eq('id', row.id);
  }

  return json({ ok: true, scanned: rows?.length ?? 0, sent, skippedStale, removedSubscriptions });
});
