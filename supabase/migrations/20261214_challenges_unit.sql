-- Challenges unit: challenges, participants, daily check-ins.
-- NOT applied yet: apply manually in the Supabase SQL editor (project
-- moa-development) after this PR is merged. Until then the Challenges
-- screen shows a calm "opens after the database update" note, Explore
-- challenge search returns no results, profile badges stay hidden, and
-- admin challenge counts show as unavailable. Nothing else breaks.
--
-- Design notes (Instagram/Facebook-standard, admin-connected):
--   * One check-in per member per challenge per day is enforced by a
--     unique constraint, not just the client, so duplicate daily
--     verification cannot slip through a race or a second device.
--   * Progress, streaks, and completion badges are derived from
--     check-in rows, so deleting a check-in or an account (cascade)
--     can never leave a stale badge or count behind.
--   * Reports gain 'challenge' / 'challenge_checkin' target types so
--     challenge content lands in the existing admin report queue with
--     its content_snapshot, same as posts and meetups.
--   * Admin read policies let the dashboard count all challenges,
--     participants, and check-ins, not only rows the admin can see.
--   * Cover/check-in photos live in the private moa-media bucket under
--     the uploader's own folder; the storage read policy is extended
--     to cover them (previous post/avatar/community rules kept).
--
-- Idempotent: safe to run more than once.

create extension if not exists pgcrypto;

create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 100),
  description text not null default '' check (char_length(description) <= 2000),
  topic text not null check (char_length(topic) between 1 and 60),
  daily_goal text not null check (char_length(daily_goal) between 2 and 200),
  cover_path text,
  starts_on date not null,
  ends_on date not null,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on >= starts_on),
  check (ends_on - starts_on <= 365)
);

create table if not exists public.challenge_participants (
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);

create table if not exists public.challenge_checkins (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  checkin_date date not null,
  body text not null default '' check (char_length(body) <= 1000),
  photo_path text,
  created_at timestamptz not null default now(),
  unique (challenge_id, user_id, checkin_date),
  check (char_length(trim(body)) > 0 or photo_path is not null)
);

create index if not exists challenges_starts_idx
  on public.challenges (starts_on, status);
create index if not exists challenges_topic_idx
  on public.challenges (topic, status);
create index if not exists challenge_participants_user_idx
  on public.challenge_participants (user_id);
create index if not exists challenge_checkins_challenge_idx
  on public.challenge_checkins (challenge_id, created_at desc);
create index if not exists challenge_checkins_user_idx
  on public.challenge_checkins (user_id, checkin_date desc);

alter table public.challenges enable row level security;
alter table public.challenge_participants enable row level security;
alter table public.challenge_checkins enable row level security;

-- The creator joins their own challenge automatically, mirroring the
-- community host trigger, so host progress/streak work from day one.
create or replace function public.add_challenge_host()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.challenge_participants (challenge_id, user_id)
  values (new.id, new.created_by)
  on conflict (challenge_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_challenge_created_moa on public.challenges;
create trigger on_challenge_created_moa
  after insert on public.challenges
  for each row execute function public.add_challenge_host();

-- Challenges are public to signed-in members; a block hides the
-- creator's challenges both ways, same as profiles/posts.
drop policy if exists "challenges visible" on public.challenges;
create policy "challenges visible" on public.challenges
  for select to authenticated
  using (
    created_by = auth.uid()
    or not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = created_by)
         or (b.blocker_id = created_by and b.blocked_id = auth.uid())
    )
  );

drop policy if exists "challenge create self" on public.challenges;
create policy "challenge create self" on public.challenges
  for insert to authenticated
  with check (auth.uid() = created_by);

drop policy if exists "challenge owner update" on public.challenges;
create policy "challenge owner update" on public.challenges
  for update to authenticated
  using (auth.uid() = created_by)
  with check (auth.uid() = created_by);

drop policy if exists "challenge owner delete" on public.challenges;
create policy "challenge owner delete" on public.challenges
  for delete to authenticated
  using (auth.uid() = created_by);

-- Participant rows drive the participant count and "joined" state.
-- Readable when the challenge itself is visible (the exists() runs
-- under challenges RLS); blocked members are hidden both ways.
drop policy if exists "challenge participants visible" on public.challenge_participants;
create policy "challenge participants visible" on public.challenge_participants
  for select to authenticated
  using (
    exists (select 1 from public.challenges c where c.id = challenge_id)
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = user_id)
         or (b.blocker_id = user_id and b.blocked_id = auth.uid())
    )
  );

-- Join only as yourself, only while the challenge has not ended.
drop policy if exists "challenge join self" on public.challenge_participants;
create policy "challenge join self" on public.challenge_participants
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.challenges c
      where c.id = challenge_id
        and c.status = 'active'
        and c.ends_on >= current_date - 1
    )
  );

drop policy if exists "challenge leave self" on public.challenge_participants;
create policy "challenge leave self" on public.challenge_participants
  for delete to authenticated
  using (auth.uid() = user_id);

-- Check-in feed: visible with the challenge, blocked authors hidden.
drop policy if exists "challenge checkins visible" on public.challenge_checkins;
create policy "challenge checkins visible" on public.challenge_checkins
  for select to authenticated
  using (
    exists (select 1 from public.challenges c where c.id = challenge_id)
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = user_id)
         or (b.blocker_id = user_id and b.blocked_id = auth.uid())
    )
  );

-- Check in only as a participant, only inside the challenge period.
-- The date window allows one day of timezone slack around the server
-- date (members check in on their local date); the unique constraint
-- still allows exactly one row per local date.
drop policy if exists "challenge checkin participant insert" on public.challenge_checkins;
create policy "challenge checkin participant insert" on public.challenge_checkins
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and checkin_date between current_date - 1 and current_date + 1
    and exists (
      select 1 from public.challenges c
      join public.challenge_participants p on p.challenge_id = c.id
      where c.id = challenge_id
        and c.status = 'active'
        and checkin_date between c.starts_on and c.ends_on
        and p.user_id = auth.uid()
    )
  );

drop policy if exists "challenge checkin owner update" on public.challenge_checkins;
create policy "challenge checkin owner update" on public.challenge_checkins
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "challenge checkin owner delete" on public.challenge_checkins;
create policy "challenge checkin owner delete" on public.challenge_checkins
  for delete to authenticated
  using (auth.uid() = user_id);

-- Reporting: challenge and check-in reports join the existing admin
-- queue. The snapshot keeps the reported content reviewable even if
-- the challenge or check-in is deleted afterwards.
alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports add constraint reports_target_type_check
  check (target_type in (
    'post', 'comment', 'profile', 'community', 'challenge', 'challenge_checkin'
  ));

-- Admin dashboard connection: full challenge / participant / check-in
-- counts. Same app_metadata.role check as "admin read reports".
drop policy if exists "admin read challenges" on public.challenges;
create policy "admin read challenges" on public.challenges for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "admin read challenge participants" on public.challenge_participants;
create policy "admin read challenge participants" on public.challenge_participants for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "admin read challenge checkins" on public.challenge_checkins;
create policy "admin read challenge checkins" on public.challenge_checkins for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Storage: challenge covers and check-in photos are readable through
-- signed URLs like post media, avatars, and community covers.
-- Uploads/deletes stay limited to the owner's folder (existing
-- policies in 20261208_moa_mvp_storage.sql, unchanged).
drop policy if exists "moa media read visible content" on storage.objects;
create policy "moa media read visible content" on storage.objects
for select to authenticated
using (
  bucket_id = 'moa-media' and (
    exists (select 1 from public.post_media pm where pm.storage_path = name) or
    exists (select 1 from public.profiles p where p.avatar_path = name) or
    exists (select 1 from public.communities c where c.cover_path = name) or
    exists (select 1 from public.challenges ch where ch.cover_path = name) or
    exists (select 1 from public.challenge_checkins ci where ci.photo_path = name)
  )
);
