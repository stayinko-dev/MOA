-- MY unit: help & contact (support requests), admin support queue,
-- and aggregate MY metrics for the dashboard.
--
-- NOT applied yet: apply manually in the Supabase SQL editor (project
-- moa-development) after this PR is merged. Until then:
--   * the MY menu, activity summary, settings group, and FAQ already
--     work on the existing schema;
--   * sending a support request shows the "opens after the database
--     update" note and keeps the member's text;
--   * the admin support tab and the MY metrics (support volume,
--     saved posts, blocks) read unavailable (null / preparing),
--     never a fake zero or an empty queue.
--
-- Design notes (Instagram/Facebook-standard, admin-connected):
--   * Support is the in-app help-center pattern: category, subject,
--     details, status, and a team reply the member reads in MY.
--     Members only ever see their own requests (RLS).
--   * A guard trigger keeps status/reply admin-owned, caps new
--     requests per day, and stops suspended members when the
--     sanctions table exists.
--   * Dashboard numbers come from admin_my_metrics(), a
--     security-definer aggregate that checks the admin role and
--     returns counts only. Who saved or blocked whom is never
--     exposed; support bodies are read only in the support queue,
--     where answering them is the point.
--
-- Idempotent: safe to run more than once.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------
-- Support requests
-- ------------------------------------------------------------------
create table if not exists public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in (
    'account', 'meetup', 'challenge', 'group', 'safety', 'other'
  )),
  subject text not null check (char_length(trim(subject)) between 2 and 120),
  body text not null check (char_length(trim(body)) between 5 and 2000),
  status text not null default 'open' check (status in (
    'open', 'reviewing', 'answered', 'closed'
  )),
  admin_reply text check (
    admin_reply is null or char_length(trim(admin_reply)) between 1 and 2000
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists support_requests_user_idx
  on public.support_requests (user_id, created_at desc);
create index if not exists support_requests_status_idx
  on public.support_requests (status, created_at);

alter table public.support_requests enable row level security;

revoke all on public.support_requests from anon, authenticated;
grant select, insert, update on public.support_requests to authenticated;

-- Members read only their own requests and replies.
drop policy if exists "support own read" on public.support_requests;
create policy "support own read"
  on public.support_requests
  for select to authenticated
  using (auth.uid() = user_id);

-- Members file only as themselves, always starting open with no
-- reply; the guard trigger re-checks this on every write.
drop policy if exists "support own insert" on public.support_requests;
create policy "support own insert"
  on public.support_requests
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and status = 'open'
    and admin_reply is null
  );

-- No member update/delete policy: status and reply are admin-owned,
-- and requests stay as the support record. Account deletion removes
-- them through the profiles cascade.

drop policy if exists "admin read support requests" on public.support_requests;
create policy "admin read support requests"
  on public.support_requests
  for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "admin update support requests" on public.support_requests;
create policy "admin update support requests"
  on public.support_requests
  for update
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Guard: identity fields are immutable, members cannot touch status
-- or reply even if a future policy slips, new requests are capped
-- per day, suspended members are paused when sanctions exist, and
-- updated_at always moves.
create or replace function public.guard_support_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_admin boolean :=
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin';
  suspended boolean := false;
begin
  if tg_op = 'INSERT' then
    if not is_admin then
      new.status := 'open';
      new.admin_reply := null;
      if to_regclass('public.member_sanctions') is not null then
        execute
          'select exists (
             select 1 from public.member_sanctions s
              where s.user_id = $1
                and s.revoked_at is null
                and (s.suspended_until is null or s.suspended_until > now())
           )'
          into suspended
          using new.user_id;
        if suspended then
          raise exception 'member suspended';
        end if;
      end if;
      if (select count(*) from public.support_requests
           where user_id = new.user_id
             and created_at > now() - interval '1 day') >= 5 then
        raise exception 'rate limit exceeded';
      end if;
    end if;
    new.created_at := coalesce(new.created_at, now());
    new.updated_at := now();
    return new;
  end if;

  -- UPDATE
  if new.user_id <> old.user_id
     or new.category <> old.category
     or new.subject <> old.subject
     or new.body <> old.body
     or new.created_at <> old.created_at then
    raise exception 'support request identity is immutable';
  end if;
  if not is_admin
     and (new.status <> old.status
       or new.admin_reply is distinct from old.admin_reply) then
    raise exception 'support status and reply are admin-owned';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists support_requests_guard on public.support_requests;
create trigger support_requests_guard
  before insert or update on public.support_requests
  for each row execute function public.guard_support_request();

revoke execute on function public.guard_support_request()
  from public, anon, authenticated;

-- ------------------------------------------------------------------
-- Admin aggregate metrics (counts only)
-- ------------------------------------------------------------------
create or replace function public.admin_my_metrics()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'admin' then
    raise exception 'admin only';
  end if;
  return jsonb_build_object(
    'support_total', (select count(*) from public.support_requests),
    'support_open', (select count(*) from public.support_requests
                      where status in ('open', 'reviewing')),
    'support_answered', (select count(*) from public.support_requests
                          where status = 'answered'),
    'saved_posts', (select count(*) from public.saved_posts),
    'blocks', (select count(*) from public.blocks)
  );
end;
$$;

revoke execute on function public.admin_my_metrics() from public, anon;
grant execute on function public.admin_my_metrics() to authenticated;
