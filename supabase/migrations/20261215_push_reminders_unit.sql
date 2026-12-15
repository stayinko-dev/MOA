-- Push & reminders unit: web push subscriptions + in-app reminders.
--
-- NOT applied yet: apply manually in the Supabase SQL editor (project
-- moa-development) after this PR is merged. Until then:
--   * the push toggle reports "preparing" (no VAPID key) or rolls back
--     with a migration-pending notice (key set, table missing);
--   * meetup/challenge reminders still show in Activity, derived
--     client-side; they just do not materialize as notification rows;
--   * the admin push-subscription count reads unavailable (null).
--
-- User setup still required after applying:
--   1. Generate a VAPID key pair (e.g. `npx web-push generate-vapid-keys`).
--   2. Put the PUBLIC key in the GitHub Actions variable
--      VITE_VAPID_PUBLIC_KEY and redeploy.
--   3. Put the PRIVATE key only in the push-sending Edge Function's
--      secrets (not built yet; subscriptions accumulate meanwhile).
--      Never commit the private key or paste it in chat.
--
-- Design notes (Instagram/Facebook-standard, admin-connected):
--   * One row per browser endpoint; re-subscribing upserts. Rows are
--     private to the owner; admins see only the aggregate count.
--   * Reminders are system notifications (actor null) gated by the
--     existing reminders preference, deduped per target per day so
--     opening the app repeatedly never spams the list or the badge.
--   * generate_my_reminders() only ever writes for auth.uid(), so it
--     is safe to expose to authenticated members. A future scheduled
--     job can call the same logic for everyone before sending push.
--
-- Idempotent: safe to run more than once.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------
-- Push subscriptions
-- ------------------------------------------------------------------
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user_idx
  on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists "push subscriptions own" on public.push_subscriptions;
create policy "push subscriptions own" on public.push_subscriptions
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Admin dashboard connection: aggregate subscription count only.
drop policy if exists "admin read push subscriptions" on public.push_subscriptions;
create policy "admin read push subscriptions" on public.push_subscriptions
  for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- ------------------------------------------------------------------
-- Reminder notification types + dedupe
-- ------------------------------------------------------------------
alter table public.notifications
  add column if not exists dedupe_key text;

create unique index if not exists notifications_dedupe_idx
  on public.notifications (user_id, dedupe_key)
  where dedupe_key is not null;

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in (
    'like', 'comment', 'follow', 'rsvp',
    'community_approved', 'community_rejected',
    'challenge_joined', 'challenge_checkin', 'challenge_completed',
    'meetup_reminder', 'challenge_reminder'
  ));

-- Reminders follow the reminders preference, not challenges.
create or replace function public.notification_category_enabled(
  recipient uuid, notification_type text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select case
      when notification_type in ('like', 'comment') then p.social_enabled
      when notification_type = 'follow' then p.follows_enabled
      when notification_type in ('rsvp', 'community_approved', 'community_rejected')
        then p.meetups_enabled
      when notification_type in ('meetup_reminder', 'challenge_reminder')
        then p.reminders_enabled
      else p.challenges_enabled
    end
    from public.notification_preferences p
    where p.user_id = recipient
  ), true);
$$;

-- ------------------------------------------------------------------
-- Materialize today's reminders for the caller.
-- Meetup: RSVPed, starts within 24 hours. Challenge: joined, active
-- today, not checked in today. One row per target per day.
-- ------------------------------------------------------------------
create or replace function public.generate_my_reminders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  created integer := 0;
  inserted integer;
begin
  if me is null then
    return 0;
  end if;
  if not public.notification_category_enabled(me, 'meetup_reminder') then
    return 0;
  end if;

  insert into public.notifications (user_id, actor_id, type, event_id, dedupe_key)
  select me, null, 'meetup_reminder', e.id,
         'meetup:' || e.id::text || ':' || to_char(now(), 'YYYY-MM-DD')
  from public.event_rsvps r
  join public.community_events e on e.id = r.event_id
  where r.user_id = me
    and r.status = 'going'
    and e.starts_at > now()
    and e.starts_at <= now() + interval '24 hours'
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  get diagnostics inserted = row_count;
  created := created + inserted;

  insert into public.notifications (user_id, actor_id, type, challenge_id, dedupe_key)
  select me, null, 'challenge_reminder', c.id,
         'challenge:' || c.id::text || ':' || to_char(current_date, 'YYYY-MM-DD')
  from public.challenge_participants p
  join public.challenges c on c.id = p.challenge_id
  where p.user_id = me
    and c.starts_on <= current_date
    and c.ends_on >= current_date
    and not exists (
      select 1 from public.challenge_checkins ci
      where ci.challenge_id = c.id
        and ci.user_id = me
        and ci.checkin_date = current_date
    )
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  get diagnostics inserted = row_count;
  created := created + inserted;

  return created;
end;
$$;

revoke execute on function public.notification_category_enabled(uuid, text)
  from public, anon, authenticated;
revoke execute on function public.generate_my_reminders() from public, anon;
grant execute on function public.generate_my_reminders() to authenticated;
