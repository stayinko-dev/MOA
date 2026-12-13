-- MOA in-app notifications.
--
-- The notifications table does not exist in the applied core migration
-- (20261208_moa_mvp_core.sql). An older draft shape (recipient_id/kind/post_id)
-- exists only in supabase/schema.sql, which diverges from the applied schema,
-- so this migration defines the table the app actually queries:
--   user_id  = recipient, actor_id = who acted,
--   type     = 'like' | 'comment' | 'follow' | 'rsvp',
--   post_id / comment_id / event_id = target reference (nullable by type).
--
-- Apply manually in the Supabase SQL Editor after merging. Until it is
-- applied the app hides the unread badge and shows an empty notification
-- list instead of erroring.
--
-- Rows are created only by the security-definer triggers below. There is no
-- INSERT policy, so clients cannot forge notifications for other members.

create extension if not exists pgcrypto;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null check (type in ('like', 'comment', 'follow', 'rsvp')),
  post_id uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  event_id uuid references public.community_events(id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check (actor_id is null or actor_id <> user_id)
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
create index if not exists notifications_user_unread_idx
  on public.notifications (user_id) where read_at is null;

alter table public.notifications enable row level security;

-- Recipients can read only their own notifications and mark them read.
-- Column privileges below limit UPDATE to read_at, so a client cannot
-- rewrite the type, actor, or target of a notification it received.
drop policy if exists "notifications read own" on public.notifications;
create policy "notifications read own" on public.notifications
  for select using (auth.uid() = user_id);
drop policy if exists "notifications mark read own" on public.notifications;
create policy "notifications mark read own" on public.notifications
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Shared insert path for the triggers. Skips self-actions and any pair with
-- a block in either direction. For like/follow/rsvp, an earlier notification
-- from the same actor about the same target is replaced, so toggling a like
-- or RSVP off and on refreshes one row instead of stacking duplicates.
-- Comments keep one row per comment.
create or replace function public.create_notification(
  recipient uuid,
  actor uuid,
  notification_type text,
  target_post uuid default null,
  target_comment uuid default null,
  target_event uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if recipient is null or actor is null or recipient = actor then
    return;
  end if;
  if exists (
    select 1 from public.blocks b
    where (b.blocker_id = recipient and b.blocked_id = actor)
       or (b.blocker_id = actor and b.blocked_id = recipient)
  ) then
    return;
  end if;
  if notification_type in ('like', 'follow', 'rsvp') then
    delete from public.notifications n
    where n.user_id = recipient
      and n.actor_id = actor
      and n.type = notification_type
      and n.post_id is not distinct from target_post
      and n.event_id is not distinct from target_event;
  end if;
  insert into public.notifications (user_id, actor_id, type, post_id, comment_id, event_id)
  values (recipient, actor, notification_type, target_post, target_comment, target_event);
end;
$$;

-- Like: notify the post author.
create or replace function public.notify_post_like()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recipient uuid;
begin
  select p.user_id into recipient from public.posts p where p.id = new.post_id;
  perform public.create_notification(recipient, new.user_id, 'like', new.post_id);
  return new;
end;
$$;
drop trigger if exists on_like_notify on public.likes;
create trigger on_like_notify
  after insert on public.likes
  for each row execute function public.notify_post_like();

-- Comment: notify the post author, and the parent comment author for a
-- reply when that is a different member.
create or replace function public.notify_post_comment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  post_author uuid;
  parent_author uuid;
begin
  select p.user_id into post_author from public.posts p where p.id = new.post_id;
  perform public.create_notification(post_author, new.user_id, 'comment', new.post_id, new.id);
  if new.parent_id is not null then
    select c.user_id into parent_author from public.comments c where c.id = new.parent_id;
    if parent_author is distinct from post_author then
      perform public.create_notification(parent_author, new.user_id, 'comment', new.post_id, new.id);
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists on_comment_notify on public.comments;
create trigger on_comment_notify
  after insert on public.comments
  for each row execute function public.notify_post_comment();

-- Follow: notify the followed member once the follow is active. A pending
-- follow of a private profile notifies when it becomes active.
create or replace function public.notify_follow()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status is distinct from 'active') then
    perform public.create_notification(new.followed_id, new.follower_id, 'follow');
  end if;
  return new;
end;
$$;
drop trigger if exists on_follow_notify on public.follows;
create trigger on_follow_notify
  after insert or update of status on public.follows
  for each row execute function public.notify_follow();

-- RSVP: notify the meetup host (community_events.created_by) when a member
-- RSVPs as going, including an upsert that flips a cancelled row back.
create or replace function public.notify_event_rsvp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  host uuid;
begin
  if new.status = 'going' and (tg_op = 'INSERT' or old.status is distinct from 'going') then
    select e.created_by into host from public.community_events e where e.id = new.event_id;
    perform public.create_notification(host, new.user_id, 'rsvp', null, null, new.event_id);
  end if;
  return new;
end;
$$;
drop trigger if exists on_event_rsvp_notify on public.event_rsvps;
create trigger on_event_rsvp_notify
  after insert or update of status on public.event_rsvps
  for each row execute function public.notify_event_rsvp();

-- These helpers must not be callable as RPCs: create_notification is
-- security definer, so a client calling it directly could forge
-- notifications. Revoking EXECUTE does not stop the triggers above.
revoke execute on function public.create_notification(uuid, uuid, text, uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.notify_post_like() from public, anon, authenticated;
revoke execute on function public.notify_post_comment() from public, anon, authenticated;
revoke execute on function public.notify_follow() from public, anon, authenticated;
revoke execute on function public.notify_event_rsvp() from public, anon, authenticated;
