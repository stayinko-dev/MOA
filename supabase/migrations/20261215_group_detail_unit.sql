-- Group detail unit: board categories, board photos + gallery, and
-- admin group-detail metrics.
--
-- NOT applied yet: apply manually in the Supabase SQL editor (project
-- moa-development) after this PR is merged. Until then:
--   * detail info, member search/grouping, activity summary, and the
--     cover photo in the gallery already work on the core schema;
--   * every board post reads as category 'general' with no photo,
--     and posting with a non-general category or a photo reports
--     "opens after the database update" instead of silently
--     dropping them;
--   * admin categorized/photo board counts read unavailable (null),
--     while active-group / pending-join / upcoming-group counts
--     already connect.
--
-- Photos live in the private moa-media bucket under the author's own
-- folder (<user_id>/community-posts/<community_id>/...), compressed
-- and EXIF-stripped by the client like post/challenge photos.
--
-- Idempotent: safe to run more than once.

-- ------------------------------------------------------------------
-- Board category + photo columns
-- ------------------------------------------------------------------
alter table public.community_posts
  add column if not exists category text not null default 'general';

alter table public.community_posts
  add column if not exists photo_path text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'community_posts_category_check'
      and conrelid = 'public.community_posts'::regclass
  ) then
    alter table public.community_posts
      add constraint community_posts_category_check
      check (category in ('general', 'question', 'review', 'photo'));
  end if;
end $$;

create index if not exists community_posts_community_category_idx
  on public.community_posts (community_id, category, created_at desc);

create index if not exists community_posts_photo_idx
  on public.community_posts (community_id, created_at desc)
  where photo_path is not null;

-- ------------------------------------------------------------------
-- Guard: announcements stay uncategorized, photo paths stay inside
-- the author's own community-posts folder for this group, and the
-- author/group of a post cannot be rewritten. RLS already limits
-- writes to active members (insert) and owner/manager (update);
-- this stops a manager edit from re-pointing someone else's photo
-- or moving a post between groups.
-- ------------------------------------------------------------------
create or replace function public.guard_community_post_detail()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and auth.uid() is not null then
    if new.user_id is distinct from old.user_id
       or new.community_id is distinct from old.community_id then
      raise exception 'board post author and group cannot be changed'
        using errcode = '42501';
    end if;
    if (new.category is distinct from old.category
        or new.photo_path is distinct from old.photo_path)
       and auth.uid() <> old.user_id
       and not public.is_community_manager(old.community_id) then
      raise exception 'only the author or group managers can edit board details'
        using errcode = '42501';
    end if;
  end if;
  if new.kind = 'announcement' then
    new.category := 'general';
  end if;
  if new.photo_path is not null then
    if new.photo_path not like
         new.user_id::text || '/community-posts/' || new.community_id::text || '/%.jpg'
       or char_length(new.photo_path) > 300 then
      raise exception 'board photo path is outside the author folder'
        using errcode = '23514';
    end if;
    if new.kind = 'post' and new.category = 'general' then
      -- A photo post belongs in the photo category unless the author
      -- deliberately filed it as a question/review.
      new.category := 'photo';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists community_posts_detail_guard on public.community_posts;
create trigger community_posts_detail_guard
  before insert or update on public.community_posts
  for each row execute function public.guard_community_post_detail();

revoke execute on function public.guard_community_post_detail()
  from public, anon, authenticated;

-- ------------------------------------------------------------------
-- Storage: board photos are readable (signed URLs) by active group
-- members and admins, alongside the existing visible-content paths.
-- Uploads/deletes stay limited to the owner's folder (existing
-- policies in 20261208_moa_mvp_storage.sql, unchanged). The
-- challenges clauses are re-asserted so re-running this file after
-- 20261214_challenges_unit.sql never narrows that policy.
-- ------------------------------------------------------------------
drop policy if exists "moa media read visible content" on storage.objects;
create policy "moa media read visible content" on storage.objects
for select to authenticated
using (
  bucket_id = 'moa-media' and (
    exists (select 1 from public.post_media pm where pm.storage_path = name) or
    exists (select 1 from public.profiles p where p.avatar_path = name) or
    exists (select 1 from public.communities c where c.cover_path = name) or
    exists (select 1 from public.challenges ch where ch.cover_path = name) or
    exists (select 1 from public.challenge_checkins ci where ci.photo_path = name) or
    exists (
      select 1 from public.community_posts cp
      where cp.photo_path = name
        and (
          public.is_active_community_member(cp.community_id)
          or coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
        )
    )
  )
);

-- ------------------------------------------------------------------
-- Admin connection: active groups, categorized/photo board volume,
-- pending joins, and groups with upcoming meetups connect the group
-- detail to the dashboard. Re-assert admin read access (idempotent;
-- first added in 20261214_meetups_unit.sql /
-- 20261215_groups_meetups_unit.sql). Counts only; post bodies are
-- reviewed through report snapshots, never browsed for metrics.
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

drop policy if exists "admin read community events" on public.community_events;
create policy "admin read community events" on public.community_events for select
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin');
