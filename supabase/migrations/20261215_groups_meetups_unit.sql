-- Groups vs meetups unit.
--
-- A group is the persistent space (communities + community_members +
-- community_posts + group chat). A meetup is one dated event inside a
-- group (community_events + event_rsvps + event_reviews). The group
-- survives after a meetup ends; managers create the next occurrence,
-- optionally as a weekly series of real event rows.
--
-- Existing schema already covers groups, membership roles/status,
-- board posts, events, RSVPs, reviews, and group reports
-- (reports.target_type = 'community', admin stats count communities).
-- This migration only adds:
--   * community_events.description: per-meetup description, so a
--     meetup inside a group no longer borrows the group description.
--   * community_events.series_id: links weekly occurrences created
--     together from the group detail.
--   * community_posts.kind: 'announcement' posts pinned in the group
--     detail; only managers may write them.
--   * admin read policies re-asserted for group tables (idempotent;
--     first added in 20261214_meetups_unit.sql).
--
-- Client behaviour before this is applied: groups, join, board,
-- members, and group meetup creation (including weekly occurrences as
-- plain event rows) already work; event descriptions fall back to the
-- group description, series badges are hidden, and announcement
-- posting reports that announcements open after the update instead of
-- silently downgrading to a plain post.
--
-- Idempotent: safe to re-run.

alter table public.community_events
  add column if not exists description text not null default '';

alter table public.community_events
  add column if not exists series_id uuid;

create index if not exists community_events_series_idx
  on public.community_events (series_id)
  where series_id is not null;

create index if not exists community_events_community_start_idx
  on public.community_events (community_id, starts_at);

alter table public.community_posts
  add column if not exists kind text not null default 'post';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'community_posts_kind_check'
      and conrelid = 'public.community_posts'::regclass
  ) then
    alter table public.community_posts
      add constraint community_posts_kind_check
      check (kind in ('post', 'announcement'));
  end if;
end $$;

-- Announcements are manager-written. Replace the member-create policy
-- with one that keeps plain posts member-writable and gates
-- announcements to host/moderator. The suspended-member guard from
-- 20261214_admin_safety_unit.sql is preserved when present.
drop policy if exists "community posts member create" on public.community_posts;
create policy "community posts member create" on public.community_posts
  for insert with check (
    auth.uid() = user_id
    and not public.is_suspended(auth.uid())
    and public.is_active_community_member(community_id)
    and (kind = 'post' or public.is_community_manager(community_id))
  );

-- Admin connection: group count in the dashboard reads communities;
-- group reports arrive as target_type 'community'. Re-assert admin
-- read access so stats and report review see every group.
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
