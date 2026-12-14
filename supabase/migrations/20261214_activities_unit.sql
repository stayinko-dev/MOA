-- Activities unit: notification preferences, join-approval and
-- challenge notifications, admin notification counts.
--
-- NOT applied yet: apply manually in the Supabase SQL editor (project
-- moa-development) after this PR is merged. Until then:
--   * notification toggles are kept in localStorage on the device and
--     still filter the list/badge;
--   * approval/challenge notifications are not created (existing
--     like/comment/follow/rsvp notifications keep working);
--   * the Activity screen itself works from existing meetup/challenge
--     rows, and admin notification counts under-report.
-- Push notifications are out of scope; reminders are in-app only.
--
-- Design notes (Instagram/Facebook-standard, admin-connected):
--   * Preferences are per category (social/follows/meetups/challenges/
--     reminders). Triggers check them before inserting, so a disabled
--     category never creates rows the admin counts would include.
--   * community_id/challenge_id targets let a tap land on the exact
--     meetup list or challenge, same as post_id/event_id today.
--   * Completion is a system notification (actor null): the member who
--     finished every day is notified once, derived from check-in rows.
--   * Admin read policies let the dashboard count all notifications,
--     not only the admin's own. Preferences stay private to the owner;
--     admins see aggregate notification volume, never settings.
--
-- Idempotent: safe to run more than once.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------
-- Notification preferences
-- ------------------------------------------------------------------
create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  social_enabled boolean not null default true,
  follows_enabled boolean not null default true,
  meetups_enabled boolean not null default true,
  challenges_enabled boolean not null default true,
  reminders_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;

drop policy if exists "notification preferences own" on public.notification_preferences;
create policy "notification preferences own" on public.notification_preferences
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

revoke all on public.notification_preferences from anon, authenticated;
grant select, insert, update on public.notification_preferences to authenticated;

-- ------------------------------------------------------------------
-- New notification types and targets
-- ------------------------------------------------------------------
alter table public.notifications
  add column if not exists community_id uuid
    references public.communities(id) on delete cascade,
  add column if not exists challenge_id uuid
    references public.challenges(id) on delete cascade;

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in (
    'like', 'comment', 'follow', 'rsvp',
    'community_approved', 'community_rejected',
    'challenge_joined', 'challenge_checkin', 'challenge_completed'
  ));

create index if not exists notifications_community_idx
  on public.notifications (community_id) where community_id is not null;
create index if not exists notifications_challenge_idx
  on public.notifications (challenge_id) where challenge_id is not null;

-- ------------------------------------------------------------------
-- Preference-aware insert path
-- ------------------------------------------------------------------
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
      else p.challenges_enabled
    end
    from public.notification_preferences p
    where p.user_id = recipient
  ), true);
$$;

-- Same signature as 20261213_notifications.sql so existing triggers pick
-- up the preference check without being recreated.
create or replace function public.create_notification(
  recipient uuid,
  actor uuid,
  notification_type text,
  target_post uuid default null,
  target_comment uuid default null,
  target_event uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if recipient is null or actor is null or recipient = actor then
    return;
  end if;
  if not public.notification_category_enabled(recipient, notification_type) then
    return;
  end if;
  if exists (
    select 1 from public.blocks b
    where (b.blocker_id = recipient and b.blocked_id = actor)
       or (b.blocker_id = actor and b.blocked_id = recipient)
  ) then
    return;
  end if;
  if notification_type in ('like', 'follow', 'rsvp') then
    delete from public.notifications n
    where n.user_id = recipient
      and n.actor_id = actor
      and n.type = notification_type
      and n.post_id is not distinct from target_post
      and n.event_id is not distinct from target_event;
  end if;
  insert into public.notifications (user_id, actor_id, type, post_id, comment_id, event_id)
  values (recipient, actor, notification_type, target_post, target_comment, target_event);
end;
$$;

-- Extended path for community/challenge targets. Actor may be null for
-- system notifications (challenge completion), which is the one case
-- where recipient = actor is meaningful.
create or replace function public.create_notification_ext(
  recipient uuid,
  actor uuid,
  notification_type text,
  target_community uuid default null,
  target_challenge uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if recipient is null then
    return;
  end if;
  if actor is not null and recipient = actor then
    return;
  end if;
  if not public.notification_category_enabled(recipient, notification_type) then
    return;
  end if;
  if actor is not null and exists (
    select 1 from public.blocks b
    where (b.blocker_id = recipient and b.blocked_id = actor)
       or (b.blocker_id = actor and b.blocked_id = recipient)
  ) then
    return;
  end if;
  if notification_type in (
    'community_approved', 'community_rejected',
    'challenge_joined', 'challenge_completed'
  ) then
    delete from public.notifications n
    where n.user_id = recipient
      and n.type = notification_type
      and n.community_id is not distinct from target_community
      and n.challenge_id is not distinct from target_challenge;
  end if;
  insert into public.notifications (user_id, actor_id, type, community_id, challenge_id)
  values (recipient, actor, notification_type, target_community, target_challenge);
end;
$$;

-- ------------------------------------------------------------------
-- Join approval / rejection: notify the applicant. The actor is the
-- community host, since the trigger cannot know which moderator acted.
-- ------------------------------------------------------------------
create or replace function public.notify_membership_decision()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  host uuid;
begin
  if old.status = 'pending' and new.status in ('active', 'rejected') then
    select c.created_by into host from public.communities c where c.id = new.community_id;
    perform public.create_notification_ext(
      new.user_id, host,
      case when new.status = 'active'
        then 'community_approved' else 'community_rejected' end,
      new.community_id, null
    );
  end if;
  return new;
end;
$$;
drop trigger if exists on_membership_decision_notify on public.community_members;
create trigger on_membership_decision_notify
  after update of status on public.community_members
  for each row execute function public.notify_membership_decision();

-- ------------------------------------------------------------------
-- Challenge join / check-in: notify the challenge creator.
-- Completion: notify the participant once every day is checked in.
-- ------------------------------------------------------------------
create or replace function public.notify_challenge_joined()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  creator uuid;
begin
  select c.created_by into creator from public.challenges c where c.id = new.challenge_id;
  perform public.create_notification_ext(
    creator, new.user_id, 'challenge_joined', null, new.challenge_id
  );
  return new;
end;
$$;
drop trigger if exists on_challenge_joined_notify on public.challenge_participants;
create trigger on_challenge_joined_notify
  after insert on public.challenge_participants
  for each row execute function public.notify_challenge_joined();

create or replace function public.notify_challenge_checkin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  creator uuid;
  total_days integer;
  checkin_count integer;
begin
  select c.created_by, (c.ends_on - c.starts_on) + 1
    into creator, total_days
    from public.challenges c where c.id = new.challenge_id;
  perform public.create_notification_ext(
    creator, new.user_id, 'challenge_checkin', null, new.challenge_id
  );
  select count(*) into checkin_count
    from public.challenge_checkins ci
    where ci.challenge_id = new.challenge_id and ci.user_id = new.user_id;
  if total_days is not null and checkin_count >= total_days then
    perform public.create_notification_ext(
      new.user_id, null, 'challenge_completed', null, new.challenge_id
    );
  end if;
  return new;
end;
$$;
drop trigger if exists on_challenge_checkin_notify on public.challenge_checkins;
create trigger on_challenge_checkin_notify
  after insert on public.challenge_checkins
  for each row execute function public.notify_challenge_checkin();

-- ------------------------------------------------------------------
-- Admin dashboard connection: full notification volume.
-- ------------------------------------------------------------------
drop policy if exists "admin read notifications" on public.notifications;
create policy "admin read notifications" on public.notifications for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Helpers must not be callable as RPCs (security definer forgery risk).
revoke execute on function public.notification_category_enabled(uuid, text)
  from public, anon, authenticated;
revoke execute on function public.create_notification(uuid, uuid, text, uuid, uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.create_notification_ext(uuid, uuid, text, uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.notify_membership_decision()
  from public, anon, authenticated;
revoke execute on function public.notify_challenge_joined()
  from public, anon, authenticated;
revoke execute on function public.notify_challenge_checkin()
  from public, anon, authenticated;
