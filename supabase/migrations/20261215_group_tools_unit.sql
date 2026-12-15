-- Group tools unit: pinned announcements, member removal guard,
-- host-only archive/role changes, admin group counts.
--
-- NOT applied yet: apply manually in the Supabase SQL editor (project
-- moa-development) after this PR is merged. Until then:
--   * group stats, member removal, duplicate, and archive/restore
--     already work on the core schema (communities.status and the
--     "leave community or manager remove" delete policy are core);
--   * pinning an announcement reports "opens after the database
--     update" instead of saving;
--   * the admin pinned-announcement count reads unavailable (null),
--     while archived-group / member / board counts already work.
--
-- Permission split (Facebook-group standard), enforced here so the
-- API cannot do what the UI hides:
--   host      — moderator roles, removing moderators and members,
--               duplicating and archiving the group.
--   moderator — announcements + pinning, join requests, removing
--               plain members, creating meetups, board cleanup.
--   member    — board posts and participation only.
--
-- Idempotent: safe to run more than once.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------
-- Pinned announcements
-- ------------------------------------------------------------------
alter table public.community_posts
  add column if not exists pinned_at timestamptz;

create index if not exists community_posts_pinned_idx
  on public.community_posts (community_id, pinned_at desc)
  where pinned_at is not null;

-- ------------------------------------------------------------------
-- Host check helper (manager check already exists in core schema)
-- ------------------------------------------------------------------
create or replace function public.is_community_host(target_community uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (
  select 1 from public.community_members m
  where m.community_id = target_community
    and m.user_id = auth.uid()
    and m.status = 'active'
    and m.role = 'host'
) or exists (
  -- Creator fallback for groups made before the host trigger existed.
  select 1 from public.communities c
  where c.id = target_community and c.created_by = auth.uid()
) $$;

-- ------------------------------------------------------------------
-- Guard: only managers pin, and only announcements can be pinned.
-- RLS "community posts owner or manager update" alone would let an
-- announcement author pin their own post.
-- ------------------------------------------------------------------
create or replace function public.guard_community_post_pin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    -- Announcements start unpinned; pinning is a separate manager act.
    new.pinned_at := null;
    return new;
  end if;
  if new.pinned_at is distinct from old.pinned_at then
    if not public.is_community_manager(new.community_id) then
      raise exception 'only group managers can pin announcements'
        using errcode = '42501';
    end if;
    if new.pinned_at is not null and new.kind <> 'announcement' then
      raise exception 'only announcements can be pinned'
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists community_posts_pin_guard on public.community_posts;
create trigger community_posts_pin_guard
  before insert or update on public.community_posts
  for each row execute function public.guard_community_post_pin();

-- ------------------------------------------------------------------
-- Guard: archive/restore and ownership are host-only. The core
-- "community manager update" policy lets moderators edit the group;
-- status changes additionally require the host.
-- ------------------------------------------------------------------
create or replace function public.guard_community_archive()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.created_by is distinct from old.created_by then
    raise exception 'group ownership cannot be transferred here'
      using errcode = '42501';
  end if;
  if new.status is distinct from old.status
     and auth.uid() is not null
     and not public.is_community_host(new.id) then
    raise exception 'only the group host can archive or restore'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists communities_archive_guard on public.communities;
create trigger communities_archive_guard
  before update on public.communities
  for each row execute function public.guard_community_archive();

-- ------------------------------------------------------------------
-- Guard: role changes are host-only; moderators cannot change the
-- status or role of host/moderator rows. Join approval for plain
-- pending members stays a manager action.
-- ------------------------------------------------------------------
create or replace function public.guard_community_member_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.role is distinct from old.role
     and not public.is_community_host(new.community_id) then
    raise exception 'only the group host can change member roles'
      using errcode = '42501';
  end if;
  if old.role = 'host' and (new.role is distinct from old.role
     or new.status is distinct from old.status) then
    raise exception 'the group host row cannot be changed'
      using errcode = '42501';
  end if;
  if old.role = 'moderator'
     and not public.is_community_host(new.community_id)
     and (new.role is distinct from old.role
       or new.status is distinct from old.status) then
    raise exception 'moderators cannot change other moderators'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists community_members_update_guard on public.community_members;
create trigger community_members_update_guard
  before update on public.community_members
  for each row execute function public.guard_community_member_update();

-- ------------------------------------------------------------------
-- Guard: member removal follows the same split. Leaving (deleting
-- your own row) stays allowed; the host row cannot be removed by
-- anyone else; moderators remove plain members only. Account
-- deletion cascades run without auth.uid() and pass through.
-- ------------------------------------------------------------------
create or replace function public.guard_community_member_remove()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or auth.uid() = old.user_id then
    return old;
  end if;
  if old.role = 'host' then
    raise exception 'the group host cannot be removed'
      using errcode = '42501';
  end if;
  if old.role = 'moderator'
     and not public.is_community_host(old.community_id) then
    raise exception 'only the group host can remove moderators'
      using errcode = '42501';
  end if;
  if not public.is_community_manager(old.community_id) then
    raise exception 'only group managers can remove members'
      using errcode = '42501';
  end if;
  return old;
end;
$$;

drop trigger if exists community_members_remove_guard on public.community_members;
create trigger community_members_remove_guard
  before delete on public.community_members
  for each row execute function public.guard_community_member_remove();

-- ------------------------------------------------------------------
-- Admin connection: archived groups, pinned announcements, group
-- members, and board volume connect group operations to the
-- dashboard. Re-assert admin read access (idempotent; first added
-- in 20261214_meetups_unit.sql / 20261215_groups_meetups_unit.sql).
-- ------------------------------------------------------------------
drop policy if exists "admin read communities" on public.communities;
create policy "admin read communities" on public.communities for select
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin');

drop policy if exists "admin read community members" on public.community_members;
create policy "admin read community members" on public.community_members for select
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin');

drop policy if exists "admin read community posts" on public.community_posts;
create policy "admin read community posts" on public.community_posts for select
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin');
