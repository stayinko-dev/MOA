-- Trust & safety unit: host/attendee history, no-show management.
--
-- NOT applied yet: apply manually in the Supabase SQL editor (project
-- moa-development) after this PR is merged. Until then the trust panel
-- stays hidden, attendance marking reports that it opens after the
-- database update, and admin no-show stats read as unavailable (null),
-- never as a fake zero.
--
-- Design:
--   * Positive history (hosted / attended / host review average /
--     completed challenges) is a public trust signal, served by one
--     security-definer aggregate so counts are exact under RLS.
--   * No-show marks are private: only the member, the meetup's
--     host/moderators, and admins can read them, and the aggregate only
--     returns the count to self/admin. No public shaming.
--   * 3 no-shows in 90 days pause new RSVPs (trigger below mirrors
--     NO_SHOW_LIMIT / NO_SHOW_WINDOW_DAYS in src/features/trust/trust.ts).
--     Cancelling an RSVP is never blocked.
--
-- Idempotent: safe to re-run.

create table if not exists public.event_attendance (
  event_id uuid not null references public.community_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  marked_by uuid not null references public.profiles(id) on delete cascade,
  status text not null check (status in ('attended', 'no_show')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create index if not exists event_attendance_user_status_idx
  on public.event_attendance (user_id, status, created_at desc);

alter table public.event_attendance enable row level security;

-- Read: the member themselves, the host community's managers, admins.
drop policy if exists "attendance private read" on public.event_attendance;
create policy "attendance private read" on public.event_attendance
  for select to authenticated
  using (
    auth.uid() = user_id
    or coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
    or exists (
      select 1 from public.community_events e
      where e.id = event_id
        and public.is_community_manager(e.community_id)
    )
  );

-- Write: host/moderator only, after the meetup has started, and only
-- for someone who actually RSVP'd 'going'. The host cannot mark
-- themselves. Clearing a mark (delete) follows the same manager rule.
drop policy if exists "attendance manager insert" on public.event_attendance;
create policy "attendance manager insert" on public.event_attendance
  for insert to authenticated
  with check (
    auth.uid() = marked_by
    and user_id <> auth.uid()
    and exists (
      select 1 from public.community_events e
      join public.event_rsvps r on r.event_id = e.id
      where e.id = event_id
        and e.starts_at <= now()
        and r.user_id = user_id
        and r.status = 'going'
        and public.is_community_manager(e.community_id)
    )
  );

drop policy if exists "attendance manager update" on public.event_attendance;
create policy "attendance manager update" on public.event_attendance
  for update to authenticated
  using (
    exists (
      select 1 from public.community_events e
      where e.id = event_id
        and public.is_community_manager(e.community_id)
    )
  )
  with check (
    auth.uid() = marked_by
    and user_id <> auth.uid()
    and exists (
      select 1 from public.community_events e
      join public.event_rsvps r on r.event_id = e.id
      where e.id = event_id
        and e.starts_at <= now()
        and r.user_id = user_id
        and r.status = 'going'
        and public.is_community_manager(e.community_id)
    )
  );

drop policy if exists "attendance manager delete" on public.event_attendance;
create policy "attendance manager delete" on public.event_attendance
  for delete to authenticated
  using (
    exists (
      select 1 from public.community_events e
      where e.id = event_id
        and public.is_community_manager(e.community_id)
    )
  );

-- Admin dashboard connection: no-show totals next to report/sanction
-- stats. The private-read policy above already covers admins; this
-- re-asserts it under the dashboard's usual policy name.
drop policy if exists "admin read event attendance" on public.event_attendance;
create policy "admin read event attendance" on public.event_attendance
  for select
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin');

-- No-show limit: 3 marks in 90 days pause new 'going' RSVPs until the
-- oldest mark leaves the window. Cancelling (delete / status change
-- away from 'going') is always allowed, and re-marking attendance does
-- not re-trigger this. The client maps the message to a calm notice.
create or replace function public.enforce_no_show_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent_no_shows integer;
begin
  if new.status <> 'going' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = 'going' then
    return new;
  end if;
  select count(*) into recent_no_shows
  from public.event_attendance a
  join public.community_events e on e.id = a.event_id
  where a.user_id = new.user_id
    and a.status = 'no_show'
    and e.starts_at >= now() - interval '90 days';
  if recent_no_shows >= 3 then
    raise exception 'no-show-limit' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists event_rsvps_no_show_limit on public.event_rsvps;
create trigger event_rsvps_no_show_limit
  before insert or update of status on public.event_rsvps
  for each row execute function public.enforce_no_show_limit();

-- Public trust aggregate. Attended = past 'going' RSVPs not marked
-- no-show (unmarked counts as attended, so hosts only need to mark
-- exceptions). Reviews received = reviews on meetups this member
-- hosted. Completed challenges = every day checked in, same rule as
-- the profile badge. Blocked members see nothing, matching profile RLS.
create or replace function public.member_trust_stats(target_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  viewer uuid := auth.uid();
  is_admin boolean := coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin';
  result jsonb;
begin
  if viewer is null then
    return null;
  end if;
  if viewer <> target_user and not is_admin and exists (
    select 1 from public.blocks b
    where (b.blocker_id = viewer and b.blocked_id = target_user)
       or (b.blocker_id = target_user and b.blocked_id = viewer)
  ) then
    return null;
  end if;

  select jsonb_build_object(
    'hosted_count', (
      select count(*) from public.community_events e
      where e.created_by = target_user and e.starts_at <= now()
    ),
    'attended_count', (
      select count(*) from public.event_rsvps r
      join public.community_events e on e.id = r.event_id
      where r.user_id = target_user
        and r.status = 'going'
        and e.starts_at <= now()
        and not exists (
          select 1 from public.event_attendance a
          where a.event_id = r.event_id
            and a.user_id = r.user_id
            and a.status = 'no_show'
        )
    ),
    'review_average', (
      select avg(rv.rating) from public.event_reviews rv
      join public.community_events e on e.id = rv.event_id
      where e.created_by = target_user
    ),
    'review_count', (
      select count(*) from public.event_reviews rv
      join public.community_events e on e.id = rv.event_id
      where e.created_by = target_user
    ),
    'completed_challenges', (
      select count(*) from public.challenges c
      join public.challenge_participants p
        on p.challenge_id = c.id and p.user_id = target_user
      where (
        select count(*) from public.challenge_checkins k
        where k.challenge_id = c.id and k.user_id = target_user
      ) >= (c.ends_on - c.starts_on + 1)
    ),
    'no_show_count', case
      when viewer = target_user or is_admin then (
        select count(*) from public.event_attendance a
        join public.community_events e on e.id = a.event_id
        where a.user_id = target_user
          and a.status = 'no_show'
          and e.starts_at >= now() - interval '90 days'
      )
      else null
    end
  ) into result;
  return result;
end;
$$;

revoke all on function public.member_trust_stats(uuid) from public;
grant execute on function public.member_trust_stats(uuid) to authenticated;
