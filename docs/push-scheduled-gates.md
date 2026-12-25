# Push sending + scheduled publishing gates (batch 166)

Code is ready; the steps below are the only remaining connections.
Nothing here needs a payment or social-login decision.

## 1. Apply the migration (Supabase SQL editor, project `moa-development`)

Run `supabase/migrations/20261220_gate_push_scheduled.sql` once. It is
idempotent and ends with a verification query; all five checks must
read `true`:

- `push_sent_at_column`, `push_unsent_index` — push dedupe marker
- `publish_function`, `publish_cron_scheduled` — scheduled posts go
  live every minute via pg_cron
- `push_subscriptions_table` — from the earlier push unit

## 2. VAPID keys (owner step, keys never in chat or git)

Generate a pair locally, e.g. `npx web-push generate-vapid-keys`.

- **Public key** → GitHub repository variable `VITE_VAPID_PUBLIC_KEY`
  (Settings → Secrets and variables → Actions → Variables), plus one
  line in `.github/workflows/pages.yml` under the build step's `env:`
  (the automation integration cannot edit workflow files, so this
  line is an owner edit):

  ```yaml
          VITE_VAPID_PUBLIC_KEY: ${{ vars.VITE_VAPID_PUBLIC_KEY }}
  ```

  Redeploy after registering. Until then the push toggle honestly
  reads "preparing".
- **Private key** → ONLY the Edge Function secrets below. Never commit
  it, never put it in GitHub variables, never paste it in chat.

## 3. Deploy the sender and schedule it

```sh
supabase functions deploy send-push --project-ref <project-ref>
supabase secrets set \
  VAPID_PUBLIC_KEY=<public> \
  VAPID_PRIVATE_KEY=<private> \
  VAPID_SUBJECT=mailto:<support-email> \
  CRON_SECRET=<long-random-string>
```

Then call it every minute with header `x-cron-secret: <CRON_SECRET>`
(pg_cron + pg_net with the secret in Vault, or any external scheduler).
Member JWTs are rejected on purpose. Each notification is pushed at
most once (`push_sent_at`), stale (>24h) or already-read rows are
stamped without pushing, and subscriptions the push service reports
gone (404/410) are deleted. Payloads are generic lines only — no
message or post content ever leaves in a push.

## 4. Verify with a real device

1. Register the public key variable and redeploy; open MOAFANS, enable
   push in notification settings, allow the browser prompt.
2. From a second account, like/comment so a notification row is made.
3. Within a minute the device should show the MOAFANS notification;
   tapping it lands on Activity.
4. The same notification must not push again on the next run.

## Still open after this batch

- Real-account round trip (variable checklist, essential 13).
- Terms/privacy real values: 21 placeholders remain
  (terms 9, privacy 10, community policy 2) — owner decisions.
- Other-member follower/following counts now read "preparing" instead
  of an undercount; relaxing the `follows read` policy is still the
  owner's decision.
