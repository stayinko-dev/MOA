-- Seed & empty-states unit: labeled sample data an admin can create
-- from the dashboard so a fresh MOA never opens blank.
--
-- NOT applied yet: apply manually in the Supabase SQL editor (project
-- moa-development) after this PR is merged. Until then the seed tool
-- still works — seed rows carry a "[Sample]"/"[샘플]" title prefix and
-- the client tracks them by that prefix — and this migration upgrades
-- the marker to a real is_seed flag the dashboard statistics split on.
--
-- Design:
--   * is_seed on communities / community_events / challenges. Seed
--     rows are real rows (joinable, RSVP-able, check-in-able); the flag
--     only drives the sample label and the seed-vs-real statistics
--     split, never fake counts.
--   * Only admins may set or clear is_seed (guard trigger), so a
--     member cannot disguise their content as official sample data or
--     hide seed data from the statistics. Direct SQL-editor/service
--     writes (no auth uid) are allowed for operations.
--   * Admins may delete seed rows even when another admin created
--     them, so cleanup never dead-ends on ownership.
--   * Existing prefix-labeled rows are backfilled to is_seed = true.
--
-- Idempotent: safe to re-run.

alter table public.communities
  add column if not exists is_seed boolean not null default false;
alter table public.community_events
  add column if not exists is_seed boolean not null default false;

do $$
begin
  if to_regclass('public.challenges') is not null then
    execute 'alter table public.challenges
      add column if not exists is_seed boolean not null default false';
  end if;
end $$;

create index if not exists communities_seed_idx
  on public.communities (is_seed) where is_seed;
create index if not exists community_events_seed_idx
  on public.community_events (is_seed) where is_seed;

do $$
begin
  if to_regclass('public.challenges') is not null then
    execute 'create index if not exists challenges_seed_idx
      on public.challenges (is_seed) where is_seed';
  end if;
end $$;

-- Guard: only admins (or direct service/SQL writes with no auth uid)
-- may mark or unmark seed data.
create or replace function public.guard_seed_flag()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_admin boolean := coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin';
begin
  if auth.uid() is not null and not is_admin then
    if tg_op = 'INSERT' and new.is_seed then
      raise exception 'seed-admin-only' using errcode = 'P0001';
    end if;
    if tg_op = 'UPDATE' and new.is_seed is distinct from old.is_seed then
      raise exception 'seed-admin-only' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists communities_guard_seed on public.communities;
create trigger communities_guard_seed
  before insert or update of is_seed on public.communities
  for each row execute function public.guard_seed_flag();

drop trigger if exists community_events_guard_seed on public.community_events;
create trigger community_events_guard_seed
  before insert or update of is_seed on public.community_events
  for each row execute function public.guard_seed_flag();

do $$
begin
  if to_regclass('public.challenges') is not null then
    execute 'drop trigger if exists challenges_guard_seed on public.challenges';
    execute 'create trigger challenges_guard_seed
      before insert or update of is_seed on public.challenges
      for each row execute function public.guard_seed_flag()';
  end if;
end $$;

-- Backfill rows the seed tool created before this migration (title
-- prefix was the marker). Runs as the SQL editor user, so the guard
-- above lets it through.
update public.communities set is_seed = true
where not is_seed and (name ilike '[Sample]%' or name ilike '[샘플]%');
update public.community_events set is_seed = true
where not is_seed and (title ilike '[Sample]%' or title ilike '[샘플]%');

do $$
begin
  if to_regclass('public.challenges') is not null then
    execute 'update public.challenges set is_seed = true
      where not is_seed and (title ilike ''[Sample]%'' or title ilike ''[샘플]%'')';
  end if;
end $$;

-- Admin cleanup: any admin can delete seed rows, whoever created them.
-- Member-created rows keep their existing owner/manager delete rules.
drop policy if exists "admin delete seed communities" on public.communities;
create policy "admin delete seed communities" on public.communities
  for delete to authenticated
  using (
    is_seed
    and coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
  );

drop policy if exists "admin delete seed events" on public.community_events;
create policy "admin delete seed events" on public.community_events
  for delete to authenticated
  using (
    is_seed
    and coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
  );

do $$
begin
  if to_regclass('public.challenges') is not null then
    execute 'drop policy if exists "admin delete seed challenges" on public.challenges';
    execute 'create policy "admin delete seed challenges" on public.challenges
      for delete to authenticated
      using (
        is_seed
        and coalesce(auth.jwt() -> ''app_metadata'' ->> ''role'', '''') = ''admin''
      )';
  end if;
end $$;

-- Verification (all true after a successful run):
-- select
--   exists (select 1 from information_schema.columns
--     where table_schema = 'public' and table_name = 'communities'
--       and column_name = 'is_seed') as communities_is_seed,
--   exists (select 1 from information_schema.columns
--     where table_schema = 'public' and table_name = 'community_events'
--       and column_name = 'is_seed') as events_is_seed,
--   exists (select 1 from information_schema.columns
--     where table_schema = 'public' and table_name = 'challenges'
--       and column_name = 'is_seed') as challenges_is_seed,
--   exists (select 1 from pg_trigger where tgname = 'communities_guard_seed')
--     as seed_guard;
