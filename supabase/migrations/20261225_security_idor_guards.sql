-- Security guards (batch 190): RLS decides which rows a member may
-- update; these triggers decide which columns may change. Without
-- them, a member could rewrite the linking IDs on a row they own
-- (or manage) and thereby reach another member's data (IDOR).
-- Idempotent: safe to run more than once.
--
-- Batch 191 fix: a first run reported
-- "relation public.household_members does not exist". That table is
-- not part of this app -- the member table is public.community_members
-- (see 20261208_moa_mvp_core.sql and every .from('community_members')
-- call in src/). The error can only come from a stale helper-function
-- body or SQL left over in the editor, so this file now (a) checks up
-- front that every table it touches exists in THIS project and stops
-- with a clear message if not, and (b) recreates the two helper
-- functions it relies on with bodies that read community_members.
--
-- Batch 192 fix: a run then reported a malformed array literal for
-- public.communities.owner_id. There is no owner_id column anywhere
-- in this schema: the community owner column is created_by
-- (20261208_moa_mvp_core.sql, communities table), and every guard and
-- helper below uses created_by. The precheck now also verifies every
-- column the guards touch -- created_by included, owner_id nowhere --
-- and builds its missing list with string_agg over an explicit VALUES
-- list instead of appending to an array, so no array literal is ever
-- constructed from text.

do $$
declare
  missing text;
begin
  -- Tables first, then every column the guards below read or write.
  -- Explicit VALUES lists only: nothing is appended to an array, so
  -- a missing name can never surface as a malformed array literal.
  select string_agg(name, ', ' order by name) into missing
  from (
    select 'public.' || t as name
    from (values
      ('community_members'), ('conversation_participants'),
      ('room_inquiries'), ('event_reviews'), ('challenge_checkins'),
      ('comments'), ('profiles'), ('communities'), ('challenges')
    ) as v(t)
    where to_regclass('public.' || t) is null
    union all
    select 'public.' || c.tbl || '.' || c.col
    from (values
      ('community_members', 'community_id'),
      ('community_members', 'user_id'),
      ('community_members', 'role'),
      ('community_members', 'status'),
      ('conversation_participants', 'conversation_id'),
      ('conversation_participants', 'user_id'),
      ('room_inquiries', 'id'),
      ('room_inquiries', 'community_id'),
      ('room_inquiries', 'requester_id'),
      ('room_inquiries', 'body'),
      ('room_inquiries', 'starts_on'),
      ('room_inquiries', 'ends_on'),
      ('room_inquiries', 'status'),
      ('room_inquiries', 'quote_amount'),
      ('room_inquiries', 'reply'),
      ('room_inquiries', 'created_at'),
      ('event_reviews', 'id'),
      ('event_reviews', 'event_id'),
      ('event_reviews', 'user_id'),
      ('event_reviews', 'created_at'),
      ('challenge_checkins', 'id'),
      ('challenge_checkins', 'challenge_id'),
      ('challenge_checkins', 'user_id'),
      ('challenge_checkins', 'checkin_date'),
      ('challenge_checkins', 'created_at'),
      ('comments', 'id'),
      ('comments', 'post_id'),
      ('comments', 'user_id'),
      ('comments', 'parent_id'),
      ('comments', 'created_at'),
      ('profiles', 'avatar_path'),
      ('communities', 'id'),
      ('communities', 'created_by'),
      ('communities', 'cover_path'),
      ('challenges', 'created_by'),
      ('challenges', 'cover_path')
    ) as c(tbl, col)
    where to_regclass('public.' || c.tbl) is not null
      and not exists (
        select 1 from information_schema.columns ic
        where ic.table_schema = 'public'
          and ic.table_name = c.tbl
          and ic.column_name = c.col
      )
  ) as missing_names(name);
  if missing is not null then
    raise exception
      'security guards: missing table(s)/column(s) in this project: %. Run in the moa-development project after the earlier migrations.',
      missing using errcode = '42P01';
  end if;
end;
$$;

-- Helpers, recreated so no stale body can reference a table this app
-- does not have. Definitions match 20261208_moa_mvp_core.sql
-- (is_community_manager) and 20261215_group_tools_unit.sql
-- (is_community_host, including the creator fallback).
create or replace function public.is_community_manager(target_community uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.community_members m where m.community_id = target_community and m.user_id = auth.uid() and m.status = 'active' and m.role in ('host', 'moderator')) $$;

create or replace function public.is_community_host(target_community uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (
  select 1 from public.community_members m
  where m.community_id = target_community
    and m.user_id = auth.uid()
    and m.status = 'active'
    and m.role = 'host'
) or exists (
  select 1 from public.communities c
  where c.id = target_community and c.created_by = auth.uid()
) $$;

-- 1) community_members: user_id / community_id are immutable.
--    Replaces the guard from 20261215_group_tools_unit.sql, keeping
--    its role/status rules and adding the identity check first.
create or replace function public.guard_community_member_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.user_id is distinct from old.user_id
     or new.community_id is distinct from old.community_id then
    raise exception 'community member identity cannot be changed'
      using errcode = '42501';
  end if;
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

-- 2) conversation_participants: conversation_id / user_id immutable.
--    Only last_read_at (and joined_at bookkeeping) may change.
create or replace function public.guard_conversation_participant_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.conversation_id is distinct from old.conversation_id
     or new.user_id is distinct from old.user_id then
    raise exception 'conversation participant identity cannot be changed'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists conversation_participants_update_guard
  on public.conversation_participants;
create trigger conversation_participants_update_guard
  before update on public.conversation_participants
  for each row execute function public.guard_conversation_participant_update();

-- 3) room_inquiries: identity/body/dates immutable. The requester
--    may only move status (cancel, or request a reservation after a
--    quote); a community manager may only move status and edit the
--    quote/reply. Status moves follow the documented flow.
create or replace function public.guard_room_inquiry_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_requester boolean := auth.uid() = old.requester_id;
  is_manager boolean := public.is_community_manager(old.community_id);
  requester_move boolean;
  manager_move boolean;
begin
  if new.id is distinct from old.id
     or new.community_id is distinct from old.community_id
     or new.requester_id is distinct from old.requester_id
     or new.body is distinct from old.body
     or new.starts_on is distinct from old.starts_on
     or new.ends_on is distinct from old.ends_on
     or new.created_at is distinct from old.created_at then
    raise exception 'room inquiry identity and request cannot be changed'
      using errcode = '42501';
  end if;

  -- Service-role / SQL-editor maintenance (no member session).
  if auth.uid() is null then
    return new;
  end if;

  requester_move := is_requester
    and new.quote_amount is not distinct from old.quote_amount
    and new.reply is not distinct from old.reply
    and (
      new.status = old.status
      or (old.status = 'quote_sent'
          and new.status = 'reservation_requested')
      or (old.status in ('received', 'reviewing', 'quote_sent',
                         'reservation_requested')
          and new.status = 'cancelled')
    );

  manager_move := is_manager
    and (
      new.status = old.status
      or (old.status = 'received'
          and new.status in ('reviewing', 'quote_sent', 'rejected'))
      or (old.status = 'reviewing'
          and new.status in ('quote_sent', 'rejected'))
      or (old.status = 'quote_sent'
          and new.status in ('reviewing', 'rejected'))
      or (old.status = 'reservation_requested'
          and new.status in ('confirmed', 'rejected'))
      or (old.status = 'confirmed'
          and new.status = 'completed')
    );

  if not (requester_move or manager_move) then
    raise exception 'room inquiry update is not allowed for this member'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists room_inquiries_update_guard on public.room_inquiries;
create trigger room_inquiries_update_guard
  before update on public.room_inquiries
  for each row execute function public.guard_room_inquiry_update();

-- 4) Reviews, check-ins, comments: the target they belong to (and
--    their author) cannot be rewritten after the fact.
create or replace function public.guard_event_review_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.id is distinct from old.id
     or new.event_id is distinct from old.event_id
     or new.user_id is distinct from old.user_id
     or new.created_at is distinct from old.created_at then
    raise exception 'event review identity cannot be changed'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists event_reviews_update_guard on public.event_reviews;
create trigger event_reviews_update_guard
  before update on public.event_reviews
  for each row execute function public.guard_event_review_update();

create or replace function public.guard_challenge_checkin_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.id is distinct from old.id
     or new.challenge_id is distinct from old.challenge_id
     or new.user_id is distinct from old.user_id
     or new.checkin_date is distinct from old.checkin_date
     or new.created_at is distinct from old.created_at then
    raise exception 'challenge check-in identity cannot be changed'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists challenge_checkins_update_guard
  on public.challenge_checkins;
create trigger challenge_checkins_update_guard
  before update on public.challenge_checkins
  for each row execute function public.guard_challenge_checkin_update();

create or replace function public.guard_comment_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.id is distinct from old.id
     or new.post_id is distinct from old.post_id
     or new.user_id is distinct from old.user_id
     or new.parent_id is distinct from old.parent_id
     or new.created_at is distinct from old.created_at then
    raise exception 'comment identity cannot be changed'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists comments_update_guard on public.comments;
create trigger comments_update_guard
  before update on public.comments
  for each row execute function public.guard_comment_update();

-- 4b) Community owner: created_by is the owner column (there is no
--     owner_id). It cannot be rewritten after creation, so a manager
--     cannot transfer ownership to themselves by updating the row.
create or replace function public.guard_community_owner_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.id is distinct from old.id
     or new.created_by is distinct from old.created_by then
    raise exception 'community owner cannot be changed'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists communities_owner_update_guard on public.communities;
create trigger communities_owner_update_guard
  before update on public.communities
  for each row execute function public.guard_community_owner_update();

-- 5) Avatar/cover paths must point into the uploader's own storage
--    folder (<auth.uid()>/...). The storage read policy trusts these
--    paths, so pointing one at another member's private photo would
--    re-issue a signed URL for it. Unchanged paths pass, so a
--    moderator editing other fields is not blocked by a cover the
--    host uploaded earlier.
create or replace function public.guard_own_media_path(path text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if path is null or auth.uid() is null then
    return;
  end if;
  if path not like auth.uid()::text || '/%'
     or path like '%..%'
     or path like '%\\%' then
    raise exception 'media path must be in your own folder'
      using errcode = '42501';
  end if;
end;
$$;

create or replace function public.guard_profile_avatar_path()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public.guard_own_media_path(new.avatar_path);
  elsif new.avatar_path is distinct from old.avatar_path then
    perform public.guard_own_media_path(new.avatar_path);
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_avatar_path_guard on public.profiles;
create trigger profiles_avatar_path_guard
  before insert or update of avatar_path on public.profiles
  for each row execute function public.guard_profile_avatar_path();

create or replace function public.guard_community_cover_path()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public.guard_own_media_path(new.cover_path);
  elsif new.cover_path is distinct from old.cover_path then
    perform public.guard_own_media_path(new.cover_path);
  end if;
  return new;
end;
$$;

drop trigger if exists communities_cover_path_guard on public.communities;
create trigger communities_cover_path_guard
  before insert or update of cover_path on public.communities
  for each row execute function public.guard_community_cover_path();

create or replace function public.guard_challenge_cover_path()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public.guard_own_media_path(new.cover_path);
  elsif new.cover_path is distinct from old.cover_path then
    perform public.guard_own_media_path(new.cover_path);
  end if;
  return new;
end;
$$;

drop trigger if exists challenges_cover_path_guard on public.challenges;
create trigger challenges_cover_path_guard
  before insert or update of cover_path on public.challenges
  for each row execute function public.guard_challenge_cover_path();

-- Verification: every value must read true.
select
  exists (select 1 from pg_trigger
    where tgname = 'community_members_update_guard'
      and not tgisinternal) as community_member_guard,
  exists (select 1 from pg_trigger
    where tgname = 'conversation_participants_update_guard'
      and not tgisinternal) as conversation_participant_guard,
  exists (select 1 from pg_trigger
    where tgname = 'room_inquiries_update_guard'
      and not tgisinternal) as room_inquiry_guard,
  exists (select 1 from pg_trigger
    where tgname = 'event_reviews_update_guard'
      and not tgisinternal) as event_review_guard,
  exists (select 1 from pg_trigger
    where tgname = 'challenge_checkins_update_guard'
      and not tgisinternal) as challenge_checkin_guard,
  exists (select 1 from pg_trigger
    where tgname = 'comments_update_guard'
      and not tgisinternal) as comment_guard,
  exists (select 1 from pg_trigger
    where tgname = 'communities_owner_update_guard'
      and not tgisinternal) as community_owner_guard,
  exists (select 1 from pg_trigger
    where tgname = 'profiles_avatar_path_guard'
      and not tgisinternal) as profile_avatar_guard,
  exists (select 1 from pg_trigger
    where tgname = 'communities_cover_path_guard'
      and not tgisinternal) as community_cover_guard,
  exists (select 1 from pg_trigger
    where tgname = 'challenges_cover_path_guard'
      and not tgisinternal) as challenge_cover_guard;
