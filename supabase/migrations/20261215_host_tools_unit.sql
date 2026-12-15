-- Host tools unit: waitlist promotion, host announcement / reschedule /
-- review-request notifications, manager roster promotion.
--
-- NOT applied yet: apply manually in the Supabase SQL editor (project
-- moa-development) after this PR is merged. Until then:
--   * waitlist join/leave, roster CSV export, meetup duplicate and
--     reschedule already work (core schema + manager write policy);
--   * automatic waitlist promotion on cancellation, host manual
--     promotion, and the new notifications do not happen;
--   * admin announcement / review-request counts read unavailable.
--
-- Design notes (Facebook-event standard, admin-connected):
--   * Waitlist is first-come-first-served by RSVP time; promotion is a
--     DB trigger so a cancellation anywhere promotes the head of the
--     queue exactly once, and the promoted member is notified.
--   * Announcement / reschedule / review-request notifications reuse
--     the existing preference-aware insert paths and dedupe keys, so
--     notification settings keep working and nothing spams.
--   * Admins see aggregate counts only (waitlisted, announcements,
--     review requests); roster contents stay with the host.
--
-- Idempotent: safe to run more than once.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------
-- New notification types (+ dedupe column if push unit not applied)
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
    'meetup_reminder', 'challenge_reminder',
    'meetup_announcement', 'waitlist_promoted',
    'meetup_rescheduled', 'review_request'
  ));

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
      when notification_type in (
        'rsvp', 'community_approved', 'community_rejected',
        'meetup_announcement', 'waitlist_promoted', 'meetup_rescheduled'
      ) then p.meetups_enabled
      when notification_type in (
        'meetup_reminder', 'challenge_reminder', 'review_request'
      ) then p.reminders_enabled
      else p.challenges_enabled
    end
    from public.notification_preferences p
    where p.user_id = recipient
  ), true);
$$;

revoke execute on function public.notification_category_enabled(uuid, text)
  from public, anon, authenticated;

-- ------------------------------------------------------------------
-- Waitlist: host manual promotion + automatic promotion on seat open
-- ------------------------------------------------------------------
drop policy if exists "event rsvps manager update" on public.event_rsvps;
create policy "event rsvps manager update" on public.event_rsvps
  for update
  using (exists (
    select 1 from public.community_events e
    where e.id = event_id and public.is_community_manager(e.community_id)
  ))
  with check (
    status in ('going', 'waitlisted')
    and exists (
      select 1 from public.community_events e
      where e.id = event_id and public.is_community_manager(e.community_id)
    )
  );

create or replace function public.promote_waitlist_head(target_event uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  ev record;
  head record;
  going_count integer;
begin
  select id, community_id, created_by, capacity, starts_at
    into ev
    from public.community_events
   where id = target_event;
  if not found or ev.starts_at <= now() then
    return;
  end if;
  select count(*) into going_count
    from public.event_rsvps
   where event_id = target_event and status = 'going';
  if ev.capacity is not null and going_count >= ev.capacity then
    return;
  end if;
  select user_id into head
    from public.event_rsvps
   where event_id = target_event and status = 'waitlisted'
   order by created_at asc
   limit 1;
  if not found then
    return;
  end if;
  update public.event_rsvps
     set status = 'going'
   where event_id = target_event and user_id = head.user_id;
  perform public.create_notification(
    head.user_id, ev.created_by, 'waitlist_promoted', null, null, target_event
  );
end;
$$;

create or replace function public.on_rsvp_seat_opened()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'going' then
      perform public.promote_waitlist_head(old.event_id);
    end if;
    return old;
  end if;
  if old.status = 'going' and new.status <> 'going' then
    perform public.promote_waitlist_head(new.event_id);
  end if;
  return new;
end;
$$;

drop trigger if exists event_rsvps_promote_waitlist on public.event_rsvps;
create trigger event_rsvps_promote_waitlist
  after update or delete on public.event_rsvps
  for each row execute function public.on_rsvp_seat_opened();

revoke execute on function public.promote_waitlist_head(uuid)
  from public, anon, authenticated;
revoke execute on function public.on_rsvp_seat_opened()
  from public, anon, authenticated;

-- ------------------------------------------------------------------
-- Reschedule: notify going + waitlisted members when time/place moves
-- ------------------------------------------------------------------
create or replace function public.notify_meetup_rescheduled()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
begin
  if new.starts_at is not distinct from old.starts_at
     and new.location is not distinct from old.location then
    return new;
  end if;
  for r in
    select user_id from public.event_rsvps
     where event_id = new.id and status in ('going', 'waitlisted')
  loop
    perform public.create_notification(
      r.user_id, new.created_by, 'meetup_rescheduled', null, null, new.id
    );
  end loop;
  return new;
end;
$$;

drop trigger if exists community_events_notify_rescheduled on public.community_events;
create trigger community_events_notify_rescheduled
  after update of starts_at, location on public.community_events
  for each row execute function public.notify_meetup_rescheduled();

revoke execute on function public.notify_meetup_rescheduled()
  from public, anon, authenticated;

-- ------------------------------------------------------------------
-- Host announcement: notify active members (kind column arrives with
-- the groups unit; only wire the trigger when it exists so board
-- posting never breaks on a partially migrated project)
-- ------------------------------------------------------------------
create or replace function public.notify_host_announcement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
begin
  if new.kind <> 'announcement' then
    return new;
  end if;
  for r in
    select user_id from public.community_members
     where community_id = new.community_id and status = 'active'
  loop
    perform public.create_notification_ext(
      r.user_id, new.user_id, 'meetup_announcement', new.community_id, null
    );
  end loop;
  return new;
end;
$$;

do $$
begin
  if exists (
    select 1 from information_schema.columns
     where table_schema = 'public'
       and table_name = 'community_posts'
       and column_name = 'kind'
  ) then
    drop trigger if exists community_posts_notify_announcement
      on public.community_posts;
    create trigger community_posts_notify_announcement
      after insert on public.community_posts
      for each row execute function public.notify_host_announcement();
  end if;
end;
$$;

revoke execute on function public.notify_host_announcement()
  from public, anon, authenticated;

-- ------------------------------------------------------------------
-- Review requests: past meetups I attended, not yet reviewed.
-- Materialized when the member opens notifications (same pattern as
-- reminders), deduped per event forever.
-- ------------------------------------------------------------------
create or replace function public.generate_my_review_requests()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  created integer := 0;
begin
  if me is null then
    return 0;
  end if;
  if not public.notification_category_enabled(me, 'review_request') then
    return 0;
  end if;
  insert into public.notifications (user_id, actor_id, type, event_id, dedupe_key)
  select me, null, 'review_request', e.id, 'review:' || e.id::text
    from public.event_rsvps r
    join public.community_events e on e.id = r.event_id
   where r.user_id = me
     and r.status = 'going'
     and e.starts_at < now()
     and e.starts_at >= now() - interval '14 days'
     and not exists (
       select 1 from public.event_reviews rv
        where rv.event_id = e.id and rv.user_id = me
     )
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  get diagnostics created = row_count;
  return created;
end;
$$;

revoke execute on function public.generate_my_review_requests()
  from public, anon;
grant execute on function public.generate_my_review_requests() to authenticated;

-- ------------------------------------------------------------------
-- Admin dashboard connection: aggregate announcement count only.
-- ------------------------------------------------------------------
drop policy if exists "admin read community posts" on public.community_posts;
create policy "admin read community posts" on public.community_posts for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
