-- Challenge tools unit: creator announcements, check-in review
-- (approve/reject), participant notifications, admin counts.
--
-- NOT applied yet: apply manually in the Supabase SQL editor (project
-- moa-development) after this PR is merged. Until then:
--   * participant progress, duplication, and the result summary
--     already work on the existing schema;
--   * announcements show an "opens after the database update" note
--     and check-in review buttons report the same instead of saving;
--   * admin announcement / review counts read unavailable (null).
--
-- Design notes (Instagram/Facebook-standard, admin-connected):
--   * Pending and approved check-ins count toward progress, streaks,
--     and badges; only a creator rejection removes a day. Review is a
--     quality gate applied after the fact, not a queue members wait in.
--   * A guard trigger stops authors approving their own check-in
--     (insert forces pending; review fields change only for the
--     challenge creator, who still cannot review their own check-in)
--     and stops creators editing a participant's check-in content.
--   * Announcement / review notifications reuse the preference-aware
--     create_notification_ext path, so notification settings and
--     blocks keep working. New types fall into the challenges
--     category in notification_category_enabled.
--   * Admins see aggregate counts only (announcements, pending /
--     approved / rejected check-ins); contents stay in the challenge.
--
-- Idempotent: safe to run more than once.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------
-- Creator announcements, pinned at the top of the challenge detail
-- ------------------------------------------------------------------
create table if not exists public.challenge_announcements (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists challenge_announcements_challenge_idx
  on public.challenge_announcements (challenge_id, created_at desc);

alter table public.challenge_announcements enable row level security;

-- Visible with the challenge (the exists() runs under challenges RLS,
-- so blocked creators stay hidden both ways).
drop policy if exists "challenge announcements visible" on public.challenge_announcements;
create policy "challenge announcements visible" on public.challenge_announcements
  for select to authenticated
  using (exists (select 1 from public.challenges c where c.id = challenge_id));

drop policy if exists "challenge announcement creator insert" on public.challenge_announcements;
create policy "challenge announcement creator insert" on public.challenge_announcements
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.challenges c
      where c.id = challenge_id and c.created_by = auth.uid()
    )
  );

drop policy if exists "challenge announcement creator delete" on public.challenge_announcements;
create policy "challenge announcement creator delete" on public.challenge_announcements
  for delete to authenticated
  using (auth.uid() = user_id);

-- ------------------------------------------------------------------
-- Check-in review state
-- ------------------------------------------------------------------
alter table public.challenge_checkins
  add column if not exists review_status text not null default 'pending'
    check (review_status in ('pending', 'approved', 'rejected')),
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

create index if not exists challenge_checkins_review_idx
  on public.challenge_checkins (review_status);

-- Creator reviews participant check-ins; never their own.
drop policy if exists "challenge checkin creator review" on public.challenge_checkins;
create policy "challenge checkin creator review" on public.challenge_checkins
  for update to authenticated
  using (
    user_id <> auth.uid()
    and exists (
      select 1 from public.challenges c
      where c.id = challenge_id and c.created_by = auth.uid()
    )
  )
  with check (
    user_id <> auth.uid()
    and exists (
      select 1 from public.challenges c
      where c.id = challenge_id and c.created_by = auth.uid()
    )
  );

-- Guard: review fields are creator-only, content fields author-only.
-- RLS alone cannot express column rules, and the existing owner-update
-- policy would otherwise let an author approve their own check-in.
create or replace function public.guard_challenge_checkin_review()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  creator uuid;
begin
  if tg_op = 'INSERT' then
    new.review_status := 'pending';
    new.reviewed_by := null;
    new.reviewed_at := null;
    return new;
  end if;
  select c.created_by into creator
    from public.challenges c where c.id = new.challenge_id;
  if auth.uid() is not null and auth.uid() = creator and auth.uid() <> old.user_id then
    -- Creator review: content stays exactly as the participant wrote it.
    if new.body is distinct from old.body
       or new.photo_path is distinct from old.photo_path
       or new.checkin_date is distinct from old.checkin_date
       or new.user_id is distinct from old.user_id
       or new.challenge_id is distinct from old.challenge_id then
      raise exception 'challenge creator may only review check-ins';
    end if;
  elsif auth.uid() is not null and auth.uid() = old.user_id then
    -- Author edit: review state stays exactly as the creator left it.
    if new.review_status is distinct from old.review_status
       or new.reviewed_by is distinct from old.reviewed_by
       or new.reviewed_at is distinct from old.reviewed_at then
      raise exception 'check-in review is creator-only';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists challenge_checkins_guard_review on public.challenge_checkins;
create trigger challenge_checkins_guard_review
  before insert or update on public.challenge_checkins
  for each row execute function public.guard_challenge_checkin_review();

revoke execute on function public.guard_challenge_checkin_review()
  from public, anon, authenticated;

-- Completion counts only counting check-ins, so a rejection before
-- the final day cannot leave a completion notification behind for a
-- badge the member no longer holds. (A rejection after completion
-- still removes the derived badge; the earlier notification stands.)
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
    where ci.challenge_id = new.challenge_id and ci.user_id = new.user_id
      and ci.review_status <> 'rejected';
  if total_days is not null and checkin_count >= total_days then
    perform public.create_notification_ext(
      new.user_id, null, 'challenge_completed', null, new.challenge_id
    );
  end if;
  return new;
end;
$$;

revoke execute on function public.notify_challenge_checkin()
  from public, anon, authenticated;

-- ------------------------------------------------------------------
-- New notification types (full list, superset of host tools unit)
-- ------------------------------------------------------------------
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in (
    'like', 'comment', 'follow', 'rsvp',
    'community_approved', 'community_rejected',
    'challenge_joined', 'challenge_checkin', 'challenge_completed',
    'meetup_reminder', 'challenge_reminder',
    'meetup_announcement', 'waitlist_promoted',
    'meetup_rescheduled', 'review_request',
    'challenge_announcement', 'challenge_checkin_approved',
    'challenge_checkin_rejected'
  ));

-- Announcement: notify every participant except the creator.
create or replace function public.notify_challenge_announcement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
begin
  for r in
    select user_id from public.challenge_participants
     where challenge_id = new.challenge_id and user_id <> new.user_id
  loop
    perform public.create_notification_ext(
      r.user_id, new.user_id, 'challenge_announcement', null, new.challenge_id
    );
  end loop;
  return new;
end;
$$;

drop trigger if exists challenge_announcements_notify on public.challenge_announcements;
create trigger challenge_announcements_notify
  after insert on public.challenge_announcements
  for each row execute function public.notify_challenge_announcement();

revoke execute on function public.notify_challenge_announcement()
  from public, anon, authenticated;

-- Review decision: notify the check-in author.
create or replace function public.notify_challenge_checkin_reviewed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.review_status is distinct from old.review_status
     and new.review_status in ('approved', 'rejected') then
    perform public.create_notification_ext(
      new.user_id, new.reviewed_by,
      case when new.review_status = 'approved'
        then 'challenge_checkin_approved'
        else 'challenge_checkin_rejected' end,
      null, new.challenge_id
    );
  end if;
  return new;
end;
$$;

drop trigger if exists challenge_checkins_notify_reviewed on public.challenge_checkins;
create trigger challenge_checkins_notify_reviewed
  after update of review_status on public.challenge_checkins
  for each row execute function public.notify_challenge_checkin_reviewed();

revoke execute on function public.notify_challenge_checkin_reviewed()
  from public, anon, authenticated;

-- ------------------------------------------------------------------
-- Admin dashboard connection: aggregate announcement count. Check-in
-- review counts reuse "admin read challenge checkins" from the
-- challenges unit.
-- ------------------------------------------------------------------
drop policy if exists "admin read challenge announcements" on public.challenge_announcements;
create policy "admin read challenge announcements" on public.challenge_announcements
  for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
