-- Meetups unit: event reviews + admin read policies for communities.
-- NOT applied yet: apply manually in the Supabase SQL editor (project
-- moa-development) after this PR is merged. Until then the Meetups screen
-- works as before; the reviews section shows a calm "opens after the
-- database update" note and admin community counts may under-report.
--
-- What already exists and is reused (no change needed):
--   * communities.cover_path / visibility / join_policy ('open' |
--     'approval' | 'invite'), community_members.role
--     ('host' | 'moderator' | 'member') / status
--     ('pending' | 'active' | 'rejected'), community_posts.
--   * RLS: "request community membership" (open -> active, approval ->
--     pending), "community manager updates membership" (approve /
--     decline / promote), "community posts member read/create",
--     storage policy "moa media read visible content" already covers
--     communities.cover_path, uploads go to the user's own folder.
--   * reports.target_type already includes 'community', so reporting a
--     meetup files against its host community with an event snapshot;
--     the admin dashboard needs no new target type.
--
-- Idempotent: safe to run more than once.

-- One review per attendee per meetup. Rating is required (1-5), body is
-- optional text. Deleting the event or the account removes the review.
create table if not exists public.event_reviews (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.community_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  body text not null default '' check (char_length(body) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, user_id)
);

create index if not exists event_reviews_event_idx
  on public.event_reviews (event_id, created_at desc);

alter table public.event_reviews enable row level security;

-- Read: anyone who can see the meetup can read its reviews. The exists()
-- subquery runs under community_events RLS, so member meetups stay
-- member-only and public open meetups follow the public discovery
-- policies. Blocked authors' reviews are hidden both ways.
drop policy if exists "event reviews visible" on public.event_reviews;
create policy "event reviews visible" on public.event_reviews
  for select to authenticated
  using (
    exists (select 1 from public.community_events e where e.id = event_id)
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = user_id)
         or (b.blocker_id = user_id and b.blocked_id = auth.uid())
    )
  );

-- Write: only attendees (a 'going' RSVP) of a meetup that has already
-- started can review it, and only as themselves. Upsert covers editing
-- your own review; the update policy keeps the same guard.
drop policy if exists "event review attendee insert" on public.event_reviews;
create policy "event review attendee insert" on public.event_reviews
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.community_events e
      join public.event_rsvps r on r.event_id = e.id
      where e.id = event_id
        and e.starts_at <= now()
        and r.user_id = auth.uid()
        and r.status = 'going'
    )
  );

drop policy if exists "event review owner update" on public.event_reviews;
create policy "event review owner update" on public.event_reviews
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "event review owner delete" on public.event_reviews;
create policy "event review owner delete" on public.event_reviews
  for delete to authenticated
  using (auth.uid() = user_id);

-- Admin dashboard connection: community / membership / board / RSVP /
-- review counts and report context. Same app_metadata.role check as
-- "admin read reports" (20261213_admin_reports.sql). Without these the
-- dashboard counts only cover rows the admin account can already see.
drop policy if exists "admin read communities" on public.communities;
create policy "admin read communities" on public.communities for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "admin read community members" on public.community_members;
create policy "admin read community members" on public.community_members for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "admin read community posts" on public.community_posts;
create policy "admin read community posts" on public.community_posts for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "admin read event rsvps" on public.event_rsvps;
create policy "admin read event rsvps" on public.event_rsvps for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "admin read event reviews" on public.event_reviews;
create policy "admin read event reviews" on public.event_reviews for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
