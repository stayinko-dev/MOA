-- First-class challenges. Apply only after the ordered development schema has
-- been reviewed in the MOA development project; production must stay untouched.

create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 80),
  description text not null default '' check (char_length(description) <= 500),
  topic text not null check (char_length(topic) between 1 and 60),
  daily_goal text not null check (char_length(daily_goal) between 2 and 140),
  starts_on date not null,
  ends_on date not null,
  target_days integer not null check (target_days > 0),
  max_participants integer check (max_participants is null or max_participants between 2 and 1000),
  created_at timestamptz not null default now(),
  check (starts_on <= ends_on),
  check (target_days <= (ends_on - starts_on + 1))
);

create table if not exists public.challenge_members (
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'left', 'completed')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  completed_at timestamptz,
  badge_awarded_at timestamptz,
  primary key (challenge_id, user_id)
);

create table if not exists public.challenge_checkins (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null,
  user_id uuid not null,
  checkin_date date not null default (now() at time zone 'utc')::date,
  note text not null check (char_length(note) between 2 and 1000),
  media_path text,
  created_at timestamptz not null default now(),
  unique (challenge_id, user_id, checkin_date),
  foreign key (challenge_id, user_id) references public.challenge_members(challenge_id, user_id) on delete cascade,
  check (media_path is null or media_path like user_id::text || '/challenge-checkins/' || challenge_id::text || '/%')
);

create index if not exists challenges_dates_idx on public.challenges (starts_on, ends_on, created_at desc);
create index if not exists challenges_topic_idx on public.challenges (topic, starts_on);
create index if not exists challenge_members_user_status_idx on public.challenge_members (user_id, status, joined_at desc);
create index if not exists challenge_checkins_member_date_idx on public.challenge_checkins (challenge_id, user_id, checkin_date desc);

alter table public.challenges enable row level security;
alter table public.challenge_members enable row level security;
alter table public.challenge_checkins enable row level security;

drop policy if exists "challenges visible to authenticated users" on public.challenges;
create policy "challenges visible to authenticated users" on public.challenges
for select to authenticated using (true);

drop policy if exists "challenge members private to participant" on public.challenge_members;
create policy "challenge members private to participant" on public.challenge_members
for select to authenticated using (user_id = auth.uid());

drop policy if exists "challenge checkins private to participant" on public.challenge_checkins;
create policy "challenge checkins private to participant" on public.challenge_checkins
for select to authenticated using (user_id = auth.uid());

revoke all on table public.challenges from anon, authenticated;
revoke all on table public.challenge_members from anon, authenticated;
revoke all on table public.challenge_checkins from anon, authenticated;
grant select on table public.challenges to authenticated;
grant select on table public.challenge_members to authenticated;
grant select on table public.challenge_checkins to authenticated;

create or replace function public.list_challenge_cards()
returns table (
  id uuid, creator_id uuid, title text, description text, topic text, daily_goal text,
  starts_on date, ends_on date, target_days integer, max_participants integer,
  created_at timestamptz, active_members bigint, membership_status text
)
language sql stable security definer set search_path = public
as $$
  select c.id, c.creator_id, c.title, c.description, c.topic, c.daily_goal,
         c.starts_on, c.ends_on, c.target_days, c.max_participants, c.created_at,
         count(m.user_id) filter (where m.status = 'active'), mine.status
  from public.challenges c
  left join public.challenge_members m on m.challenge_id = c.id
  left join public.challenge_members mine on mine.challenge_id = c.id and mine.user_id = auth.uid()
  where auth.uid() is not null
  group by c.id, mine.status
  order by c.starts_on asc, c.created_at desc
  limit 100
$$;

create or replace function public.create_challenge(
  target_title text,
  target_description text,
  target_topic text,
  target_daily_goal text,
  target_starts_on date,
  target_ends_on date,
  target_days integer,
  target_max_participants integer default null
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare new_challenge uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if char_length(trim(target_title)) not between 2 and 80 then raise exception 'Challenge titles must be between 2 and 80 characters'; end if;
  if char_length(coalesce(target_description, '')) > 500 then raise exception 'Challenge description is too long'; end if;
  if char_length(trim(target_topic)) not between 1 and 60 then raise exception 'Choose a valid topic'; end if;
  if char_length(trim(target_daily_goal)) not between 2 and 140 then raise exception 'Add a daily goal'; end if;
  if target_starts_on > target_ends_on or target_starts_on < current_date then raise exception 'Choose valid future dates'; end if;
  if target_days < 1 or target_days > target_ends_on - target_starts_on + 1 then raise exception 'Target days must fit within the challenge dates'; end if;
  if target_max_participants is not null and target_max_participants not between 2 and 1000 then raise exception 'Invalid participant limit'; end if;

  insert into public.challenges (creator_id, title, description, topic, daily_goal, starts_on, ends_on, target_days, max_participants)
  values (auth.uid(), trim(target_title), trim(coalesce(target_description, '')), trim(target_topic), trim(target_daily_goal), target_starts_on, target_ends_on, target_days, target_max_participants)
  returning id into new_challenge;
  insert into public.challenge_members (challenge_id, user_id) values (new_challenge, auth.uid());
  return new_challenge;
end;
$$;

create or replace function public.join_challenge(target_challenge uuid)
returns text
language plpgsql security definer set search_path = public
as $$
declare challenge_row public.challenges%rowtype; member_status text; active_count integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into challenge_row from public.challenges where id = target_challenge for update;
  if not found then raise exception 'Challenge not found'; end if;
  if challenge_row.ends_on < current_date then raise exception 'This challenge has ended'; end if;
  select status into member_status from public.challenge_members where challenge_id = target_challenge and user_id = auth.uid();
  if member_status = 'active' or member_status = 'completed' then return member_status; end if;
  select count(*) into active_count from public.challenge_members where challenge_id = target_challenge and status = 'active';
  if challenge_row.max_participants is not null and active_count >= challenge_row.max_participants then raise exception 'This challenge is full'; end if;
  insert into public.challenge_members (challenge_id, user_id, status, joined_at, left_at)
  values (target_challenge, auth.uid(), 'active', now(), null)
  on conflict (challenge_id, user_id) do update set status = 'active', joined_at = now(), left_at = null
  where public.challenge_members.status = 'left';
  return 'active';
end;
$$;

create or replace function public.leave_challenge(target_challenge uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.challenge_members set status = 'left', left_at = now()
  where challenge_id = target_challenge and user_id = auth.uid() and status = 'active';
  if not found then raise exception 'Active challenge membership not found'; end if;
end;
$$;

create or replace function public.get_my_challenge_progress(target_challenge uuid)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare result jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.challenge_members m where m.challenge_id = target_challenge and m.user_id = auth.uid()) then
    raise exception 'Join this challenge to view progress';
  end if;
  with daily as (
    select distinct checkin_date from public.challenge_checkins
    where challenge_id = target_challenge and user_id = auth.uid()
  ), numbered as (
    select checkin_date, checkin_date - (row_number() over (order by checkin_date))::integer as streak_group from daily
  ), streaks as (
    select count(*)::integer as days from numbered group by streak_group
  ), totals as (
    select count(*)::integer as checkin_count, max(checkin_date) as last_date from daily
  ), membership as (
    select status, badge_awarded_at from public.challenge_members where challenge_id = target_challenge and user_id = auth.uid()
  )
  select jsonb_build_object(
    'checkin_count', totals.checkin_count,
    'current_streak', case when totals.last_date >= (now() at time zone 'utc')::date - 1 then coalesce((select days from numbered where streak_group = (select streak_group from numbered order by checkin_date desc limit 1)), 0) else 0 end,
    'best_streak', coalesce((select max(days) from streaks), 0),
    'is_complete', membership.status = 'completed',
    'badge_awarded_at', membership.badge_awarded_at
  ) into result
  from totals cross join membership;
  return coalesce(result, jsonb_build_object('checkin_count', 0, 'current_streak', 0, 'best_streak', 0, 'is_complete', false, 'badge_awarded_at', null));
end;
$$;

create or replace function public.record_challenge_checkin(target_challenge uuid, target_note text, target_media_path text default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare challenge_row public.challenges%rowtype; new_count integer; member_status text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into challenge_row from public.challenges where id = target_challenge;
  if not found then raise exception 'Challenge not found'; end if;
  if char_length(trim(target_note)) not between 2 and 1000 then raise exception 'Check-ins must be between 2 and 1,000 characters'; end if;
  if (now() at time zone 'utc')::date not between challenge_row.starts_on and challenge_row.ends_on then raise exception 'Check-ins are available during the challenge dates'; end if;
  select status into member_status from public.challenge_members
    where challenge_id = target_challenge and user_id = auth.uid() for update;
  if member_status is distinct from 'active' then raise exception 'Join this challenge to check in'; end if;
  if target_media_path is not null and target_media_path not like auth.uid()::text || '/challenge-checkins/' || target_challenge::text || '/%' then raise exception 'Invalid challenge photo path'; end if;

  insert into public.challenge_checkins (challenge_id, user_id, checkin_date, note, media_path)
  values (target_challenge, auth.uid(), (now() at time zone 'utc')::date, trim(target_note), target_media_path);
  select count(*)::integer into new_count from public.challenge_checkins where challenge_id = target_challenge and user_id = auth.uid();
  if new_count >= challenge_row.target_days then
    update public.challenge_members set status = 'completed', completed_at = coalesce(completed_at, now()), badge_awarded_at = coalesce(badge_awarded_at, now())
    where challenge_id = target_challenge and user_id = auth.uid() and status = 'active';
  end if;
  return public.get_my_challenge_progress(target_challenge);
end;
$$;

revoke all on function public.list_challenge_cards() from public, anon;
revoke all on function public.create_challenge(text, text, text, text, date, date, integer, integer) from public, anon;
revoke all on function public.join_challenge(uuid) from public, anon;
revoke all on function public.leave_challenge(uuid) from public, anon;
revoke all on function public.get_my_challenge_progress(uuid) from public, anon;
revoke all on function public.record_challenge_checkin(uuid, text, text) from public, anon;
grant execute on function public.list_challenge_cards() to authenticated;
grant execute on function public.create_challenge(text, text, text, text, date, date, integer, integer) to authenticated;
grant execute on function public.join_challenge(uuid) to authenticated;
grant execute on function public.leave_challenge(uuid) to authenticated;
grant execute on function public.get_my_challenge_progress(uuid) to authenticated;
grant execute on function public.record_challenge_checkin(uuid, text, text) to authenticated;

drop policy if exists "moa media read visible content" on storage.objects;
create policy "moa media read visible content" on storage.objects
for select to authenticated
-- User-owned folders allow challenge photo previews for their uploader.
using (
  bucket_id = 'moa-media' and (
    exists (select 1 from public.post_media pm where pm.storage_path = name) or
    exists (select 1 from public.profiles p where p.avatar_path = name) or
    exists (select 1 from public.communities c where c.cover_path = name) or
    (storage.foldername(name))[1] = auth.uid()::text
  )
);

