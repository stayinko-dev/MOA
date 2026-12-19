-- Gate closing (batch 166): push sending marker + scheduled publishing.
--
-- Apply in the Supabase SQL editor for project moa-development.
-- Idempotent: safe to run more than once. Ends with a verification
-- query whose checks must all read true.
--
-- What this does:
--   1. notifications.push_sent_at — the send-push Edge Function stamps
--      each notification once, so a push is never sent twice and stale
--      rows are stamped without pushing (no flood when push turns on).
--   2. pg_cron schedule every minute calling
--      public.publish_due_scheduled_posts() (already applied in the
--      compose unit), so scheduled posts go live on their own.
--
-- What this does NOT do:
--   * It does not create VAPID keys. The public key goes in the GitHub
--     Actions variable VITE_VAPID_PUBLIC_KEY; the private key goes ONLY
--     in the send-push Edge Function secrets. See
--     docs/push-scheduled-gates.md.
--   * It does not schedule the send-push function itself; that needs
--     pg_net + the function URL + CRON_SECRET in Vault (documented),
--     or any external scheduler hitting the function every minute.

-- ------------------------------------------------------------------
-- 1. Push sent marker
-- ------------------------------------------------------------------
alter table public.notifications
  add column if not exists push_sent_at timestamptz;

create index if not exists notifications_push_unsent_idx
  on public.notifications (created_at)
  where push_sent_at is null and read_at is null;

-- Members never write this column; only the service role (Edge
-- Function) stamps it. Existing notifications RLS already limits
-- member updates to their own rows, and no member UI touches it.

-- ------------------------------------------------------------------
-- 2. Scheduled publishing via pg_cron
-- ------------------------------------------------------------------
create extension if not exists pg_cron;

-- Re-runnable: drop any previous job with our name first.
select cron.unschedule(jobid)
from cron.job
where jobname = 'moa-publish-scheduled';

select cron.schedule(
  'moa-publish-scheduled',
  '* * * * *',
  $$select public.publish_due_scheduled_posts()$$
);

-- ------------------------------------------------------------------
-- Verification: every check must read true.
-- ------------------------------------------------------------------
select
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'notifications'
      and column_name = 'push_sent_at'
  ) as push_sent_at_column,
  exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and indexname = 'notifications_push_unsent_idx'
  ) as push_unsent_index,
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'publish_due_scheduled_posts'
  ) as publish_function,
  exists (
    select 1 from cron.job
    where jobname = 'moa-publish-scheduled' and active
  ) as publish_cron_scheduled,
  exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'push_subscriptions'
  ) as push_subscriptions_table;
