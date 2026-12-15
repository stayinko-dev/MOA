-- Compose unit: device+server drafts, scheduled publishing,
-- hashtags/mentions indexing with mention notifications, free-text
-- place tags, and admin compose metrics.
--
-- NOT applied yet: apply manually in the Supabase SQL editor
-- (project moa-development) after this PR is merged. Until then:
--   * drafts autosave on the device and restore in the composer
--     (photos are never in a draft); the server copy below syncs
--     text fields across devices once applied;
--   * hashtags/mentions already parse, render as links, and land
--     in Explore search; mention notifications and the admin
--     hashtag/mention counts open with this migration;
--   * place tags typed in the composer publish without the tag
--     (the post itself is never blocked by the missing column);
--   * scheduling shows "opens after the database update" and the
--     text stays as a draft — nothing is ever posted early;
--   * admin compose metrics read preparing (null), never fake zero.
--
-- Scheduling also needs a publisher: publish_due_scheduled_posts()
-- below flips due posts live and must be called on a schedule
-- (pg_cron every minute, or an Edge Function cron). Until that job
-- runs, scheduled posts stay author-only — they never leak early.
-- Example once pg_cron is enabled:
--   select cron.schedule('moa-publish-scheduled', '* * * * *',
--     $$select public.publish_due_scheduled_posts()$$);
--
-- Design notes (Instagram/Facebook-standard, admin-connected):
--   * Drafts are private to the author (RLS). Admins only ever see
--     aggregate counts from admin_compose_metrics(); draft and
--     scheduled bodies are never browsable in the dashboard.
--   * Scheduled posts are author-only rows until published: the
--     posts-visible policy gains a status gate, so followers/public
--     (and likes/comments/saves through their post-visibility
--     policies) cannot reach them early.
--   * Hashtags/mentions are indexed by trigger from the body (the
--     body stays the source of truth). Mention notifications use
--     the existing preference/block-aware create_notification path
--     and follow the comments switch.
--   * Place tags are labels only. No coordinates are collected.
--
-- Idempotent: safe to run more than once.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------
-- Post columns: status / schedule / place tag
-- ------------------------------------------------------------------
alter table public.posts
  add column if not exists status text not null default 'published';
alter table public.posts
  add column if not exists scheduled_at timestamptz;
alter table public.posts
  add column if not exists location_tag text;

alter table public.posts drop constraint if exists posts_status_check;
alter table public.posts add constraint posts_status_check
  check (status in ('published', 'scheduled'));
alter table public.posts drop constraint if exists posts_location_tag_check;
alter table public.posts add constraint posts_location_tag_check
  check (location_tag is null
    or char_length(trim(location_tag)) between 1 and 60);
alter table public.posts drop constraint if exists posts_schedule_check;
alter table public.posts add constraint posts_schedule_check
  check (
    (status = 'published')
    or (status = 'scheduled' and scheduled_at is not null)
  );

create index if not exists posts_scheduled_idx
  on public.posts (scheduled_at) where status = 'scheduled';
create index if not exists posts_location_tag_idx
  on public.posts (location_tag) where location_tag is not null;

-- Scheduled posts are visible to the author only. This replaces the
-- core policy with the same block/visibility rules plus the status
-- gate; dependent policies (media/topics/comments/likes/saves)
-- already check post visibility, so they inherit the gate.
drop policy if exists "posts visible" on public.posts;
create policy "posts visible" on public.posts for select using (
  (status = 'published' or auth.uid() = user_id)
  and not exists (
    select 1 from public.blocks b
    where (b.blocker_id = auth.uid() and b.blocked_id = user_id)
       or (b.blocker_id = user_id and b.blocked_id = auth.uid())
  )
  and (
    visibility = 'public'
    or auth.uid() = user_id
    or (visibility = 'followers' and exists (
      select 1 from public.follows f
      where f.follower_id = auth.uid()
        and f.followed_id = user_id
        and f.status = 'active'
    ))
  )
);

-- Guard: schedule sanity (future, at most 75 days out — the
-- Facebook cap), place-tag cleanup, and no un-publishing a live
-- post back into scheduled by direct API use.
create or replace function public.guard_compose_post()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.location_tag is not null then
    new.location_tag := nullif(
      trim(regexp_replace(new.location_tag, '\s+', ' ', 'g')), '');
  end if;
  if tg_op = 'UPDATE'
     and old.status = 'published' and new.status = 'scheduled' then
    raise exception 'published posts cannot be rescheduled';
  end if;
  if new.status = 'scheduled' then
    if new.scheduled_at is null or new.scheduled_at <= now() then
      raise exception 'scheduled_at must be in the future';
    end if;
    if new.scheduled_at > now() + interval '75 days' then
      raise exception 'scheduled_at is too far ahead';
    end if;
  else
    new.scheduled_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists posts_compose_guard on public.posts;
create trigger posts_compose_guard
  before insert or update on public.posts
  for each row execute function public.guard_compose_post();

revoke execute on function public.guard_compose_post()
  from public, anon, authenticated;

-- Publisher: flips due scheduled posts live. Call from pg_cron or
-- an Edge Function schedule (see header). Returns how many went
-- live; mention indexing/notifications fire from the update path
-- below, so a scheduled mention notifies at publish time.
create or replace function public.publish_due_scheduled_posts()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  published_count integer;
begin
  update public.posts
     set status = 'published', scheduled_at = null,
         created_at = now(), updated_at = now()
   where status = 'scheduled' and scheduled_at <= now();
  get diagnostics published_count = row_count;
  return published_count;
end;
$$;

revoke execute on function public.publish_due_scheduled_posts()
  from public, anon, authenticated;

-- ------------------------------------------------------------------
-- Server draft (one per member, text fields only)
-- ------------------------------------------------------------------
create table if not exists public.post_drafts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 500),
  topics text[] not null default '{}',
  visibility text not null default 'public'
    check (visibility in ('public', 'followers')),
  location_tag text check (
    location_tag is null
    or char_length(trim(location_tag)) between 1 and 60
  ),
  scheduled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.post_drafts enable row level security;

revoke all on public.post_drafts from anon, authenticated;
grant select, insert, update, delete on public.post_drafts to authenticated;

-- Drafts are private to the author. There is deliberately no admin
-- read policy: the dashboard gets counts only.
drop policy if exists "post drafts own" on public.post_drafts;
create policy "post drafts own"
  on public.post_drafts
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ------------------------------------------------------------------
-- Hashtag / mention index (derived from the body by trigger)
-- ------------------------------------------------------------------
create table if not exists public.post_hashtags (
  post_id uuid not null references public.posts(id) on delete cascade,
  tag text not null check (char_length(tag) between 1 and 30),
  primary key (post_id, tag)
);

create table if not exists public.post_mentions (
  post_id uuid not null references public.posts(id) on delete cascade,
  mentioned_user_id uuid not null
    references public.profiles(id) on delete cascade,
  primary key (post_id, mentioned_user_id)
);

create index if not exists post_hashtags_tag_idx
  on public.post_hashtags (lower(tag));
create index if not exists post_mentions_user_idx
  on public.post_mentions (mentioned_user_id);

alter table public.post_hashtags enable row level security;
alter table public.post_mentions enable row level security;

revoke all on public.post_hashtags from anon, authenticated;
revoke all on public.post_mentions from anon, authenticated;
grant select on public.post_hashtags to authenticated;
grant select on public.post_mentions to authenticated;

-- Index rows follow post visibility; writes happen only through
-- the security-definer trigger below.
drop policy if exists "post hashtags visible" on public.post_hashtags;
create policy "post hashtags visible"
  on public.post_hashtags
  for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id));

drop policy if exists "post mentions visible" on public.post_mentions;
create policy "post mentions visible"
  on public.post_mentions
  for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id));

-- Notification type + preference gate (mention follows the comments
-- switch). Full superset of every earlier unit.
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in (
    'like', 'comment', 'follow', 'rsvp',
    'community_approved', 'community_rejected',
    'challenge_joined', 'challenge_checkin', 'challenge_completed',
    'meetup_reminder', 'challenge_reminder',
    'meetup_announcement', 'waitlist_promoted',
    'meetup_rescheduled', 'review_request',
    'challenge_announcement', 'challenge_checkin_approved',
    'challenge_checkin_rejected', 'challenge_checkin_comment',
    'mention'
  ));

-- Keep the split likes/comments columns present so the gate below
-- is exact even if this runs before the notifications unit.
alter table public.notification_preferences
  add column if not exists likes_enabled boolean;
alter table public.notification_preferences
  add column if not exists comments_enabled boolean;
update public.notification_preferences
set likes_enabled = coalesce(likes_enabled, social_enabled),
    comments_enabled = coalesce(comments_enabled, social_enabled)
where likes_enabled is null or comments_enabled is null;

create or replace function public.notification_category_enabled(
  recipient uuid, notification_type text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select case
      when notification_type = 'like' then p.likes_enabled
      when notification_type in ('comment', 'mention')
        then p.comments_enabled
      when notification_type = 'follow' then p.follows_enabled
      when notification_type in (
        'rsvp', 'community_approved', 'community_rejected',
        'meetup_announcement', 'waitlist_promoted', 'meetup_rescheduled'
      ) then p.meetups_enabled
      when notification_type in (
        'meetup_reminder', 'challenge_reminder', 'review_request'
      ) then p.reminders_enabled
      else p.challenges_enabled
    end
    from public.notification_preferences p
    where p.user_id = recipient
  ), true);
$$;

revoke execute on function public.notification_category_enabled(uuid, text)
  from public, anon, authenticated;

-- Rebuild the index for one post and notify newly mentioned members
-- (published posts only; scheduled posts notify when they go live).
create or replace function public.index_post_tags()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  mentioned uuid;
begin
  delete from public.post_hashtags where post_id = new.id;
  insert into public.post_hashtags (post_id, tag)
  select new.id, tag
  from (
    select distinct (regexp_matches(
      new.body, '#([[:alnum:]_]{1,30})', 'g'))[1] as tag
  ) tags
  limit 10
  on conflict do nothing;

  -- Remember who was already mentioned so edits only notify new
  -- mentions, then rebuild.
  create temporary table if not exists tmp_prev_mentions (
    mentioned_user_id uuid
  ) on commit drop;
  delete from tmp_prev_mentions;
  -- Going live from scheduled counts every mention as new, so the
  -- notification lands at publish time, not at scheduling time.
  if not (tg_op = 'UPDATE' and old.status = 'scheduled'
          and new.status = 'published') then
    insert into tmp_prev_mentions
      select mentioned_user_id from public.post_mentions
       where post_id = new.id;
  end if;
  delete from public.post_mentions where post_id = new.id;
  insert into public.post_mentions (post_id, mentioned_user_id)
  select new.id, p.id
  from (
    select distinct lower((regexp_matches(
      new.body, '(?:^|[^[:alnum:]_.])@([a-zA-Z0-9_.]{3,30})', 'g'))[1])
      as username
  ) names
  join public.profiles p on lower(p.username) = names.username
  limit 10
  on conflict do nothing;

  if new.status = 'published'
     and to_regprocedure(
       'public.create_notification(uuid,uuid,text,uuid,uuid,uuid)'
     ) is not null then
    for mentioned in
      select m.mentioned_user_id
        from public.post_mentions m
       where m.post_id = new.id
         and m.mentioned_user_id <> new.user_id
         and not exists (
           select 1 from tmp_prev_mentions prev
            where prev.mentioned_user_id = m.mentioned_user_id
         )
    loop
      perform public.create_notification(
        mentioned, new.user_id, 'mention', new.id, null, null);
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists posts_index_tags on public.posts;
create trigger posts_index_tags
  after insert or update of body, status on public.posts
  for each row execute function public.index_post_tags();

revoke execute on function public.index_post_tags()
  from public, anon, authenticated;

-- ------------------------------------------------------------------
-- Admin aggregate metrics (counts only)
-- ------------------------------------------------------------------
create or replace function public.admin_compose_metrics()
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
    'drafts', (select count(*) from public.post_drafts),
    'scheduled_posts', (select count(*) from public.posts
                         where status = 'scheduled'),
    'hashtag_posts', (select count(distinct post_id)
                        from public.post_hashtags),
    'mention_posts', (select count(distinct post_id)
                        from public.post_mentions),
    'location_posts', (select count(*) from public.posts
                        where location_tag is not null)
  );
end;
$$;

revoke execute on function public.admin_compose_metrics() from public, anon;
grant execute on function public.admin_compose_metrics() to authenticated;
