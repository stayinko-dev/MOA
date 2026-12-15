-- Profile unit: featured (primary) interest on profiles.
--
-- NOT applied yet: apply manually in the Supabase SQL editor (project
-- moa-development) after this PR is merged. Until then:
--   * completeness, follow lists, and member activity tabs already
--     work from the existing schema;
--   * choosing a featured interest in the editor saves every other
--     field and the screen says the featured pick opens after this
--     update (the client retries without the column);
--   * admin profile-completeness aggregates read the base columns and
--     the featured-interest count stays "preparing" (null), not zero.
--
-- Admin connection: aggregate counts only (complete profiles, average
-- completeness, featured-interest adoption). The existing
-- "admin read profiles" policy (20261213_admin_reports.sql) covers
-- the rows; per-member profile contents are never browsed here.
--
-- Idempotent: safe to run more than once.

alter table public.profiles
  add column if not exists primary_interest text;

-- A featured interest must be one of the chosen interests. The client
-- normalizes stale values to null; this guard keeps direct API writes
-- honest too (clearing it instead of rejecting the whole save, so an
-- interest edit can never fail because of a stale featured pick).
create or replace function public.guard_profile_primary_interest()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.primary_interest is not null
     and not (new.primary_interest = any (coalesce(new.interests, '{}'))) then
    new.primary_interest := null;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_primary_interest on public.profiles;
create trigger profiles_guard_primary_interest
  before insert or update of primary_interest, interests on public.profiles
  for each row execute function public.guard_profile_primary_interest();

-- Backfill nothing: existing members pick a featured interest in the
-- editor; completeness counts it as missing until they do.
