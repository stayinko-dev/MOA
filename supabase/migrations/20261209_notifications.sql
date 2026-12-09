-- Prepared locally for moa-development review only. Do not apply to production.
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  notification_type text not null check (notification_type in (
    'follow', 'follow_request', 'follow_accepted', 'post_like', 'post_comment',
    'community_join_request', 'community_join_approved', 'community_join_declined', 'event_rsvp'
  )),
  target_type text not null check (target_type in ('profile', 'post', 'community', 'event')),
  target_id uuid not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists notifications_recipient_created_idx on public.notifications (recipient_id, created_at desc, id desc);
create index if not exists notifications_recipient_unread_idx on public.notifications (recipient_id, created_at desc) where read_at is null;
alter table public.notifications enable row level security;
revoke all on table public.notifications from public, anon, authenticated;
grant select on table public.notifications to authenticated;
grant update (read_at) on table public.notifications to authenticated;

drop policy if exists "read own notifications" on public.notifications;
create policy "read own notifications" on public.notifications for select using (auth.uid() = recipient_id);
drop policy if exists "mark own notifications read" on public.notifications;
create policy "mark own notifications read" on public.notifications for update
using (auth.uid() = recipient_id)
with check (auth.uid() = recipient_id);

create or replace function public.create_moa_notification(
  target_user uuid,
  actor_user uuid,
  kind text,
  target_kind text,
  target_uuid uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if target_user is null or target_user = actor_user then return; end if;
  insert into public.notifications (recipient_id, actor_id, notification_type, target_type, target_id)
  values (target_user, actor_user, kind, target_kind, target_uuid);
end;
$$;

create or replace function public.notify_moa_like()
returns trigger language plpgsql security definer set search_path = public
as $$
declare owner_id uuid;
begin
  select user_id into owner_id from public.posts where id = new.post_id;
  perform public.create_moa_notification(owner_id, new.user_id, 'post_like', 'post', new.post_id);
  return new;
end;
$$;

create or replace function public.notify_moa_comment()
returns trigger language plpgsql security definer set search_path = public
as $$
declare owner_id uuid;
begin
  select user_id into owner_id from public.posts where id = new.post_id;
  perform public.create_moa_notification(owner_id, new.user_id, 'post_comment', 'post', new.post_id);
  return new;
end;
$$;

create or replace function public.notify_moa_follow()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  perform public.create_moa_notification(
    new.followed_id, new.follower_id,
    case when new.status = 'pending' then 'follow_request' else 'follow' end,
    'profile', new.follower_id
  );
  return new;
end;
$$;

create or replace function public.notify_moa_follow_accepted()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if old.status = 'pending' and new.status = 'active' then
    perform public.create_moa_notification(new.follower_id, new.followed_id, 'follow_accepted', 'profile', new.followed_id);
  end if;
  return new;
end;
$$;

create or replace function public.notify_moa_community_membership()
returns trigger language plpgsql security definer set search_path = public
as $$
declare host_id uuid;
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    select created_by into host_id from public.communities where id = new.community_id;
    perform public.create_moa_notification(host_id, new.user_id, 'community_join_request', 'community', new.community_id);
    insert into public.notifications (recipient_id, actor_id, notification_type, target_type, target_id)
    select m.user_id, new.user_id, 'community_join_request', 'community', new.community_id
    from public.community_members m
    where m.community_id = new.community_id and m.status = 'active' and m.role = 'moderator'
      and m.user_id <> new.user_id and m.user_id is distinct from host_id;
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = 'pending' and new.status in ('active', 'rejected') then
    perform public.create_moa_notification(
      new.user_id, auth.uid(),
      case when new.status = 'active' then 'community_join_approved' else 'community_join_declined' end,
      'community', new.community_id
    );
  end if;
  return new;
end;
$$;

create or replace function public.notify_moa_event_rsvp()
returns trigger language plpgsql security definer set search_path = public
as $$
declare host_id uuid;
begin
  if new.status = 'going' then
    if tg_op = 'INSERT' then
      select c.created_by into host_id
      from public.community_events e join public.communities c on c.id = e.community_id
      where e.id = new.event_id;
      perform public.create_moa_notification(host_id, new.user_id, 'event_rsvp', 'event', new.event_id);
    elsif old.status is distinct from 'going' then
      select c.created_by into host_id
      from public.community_events e join public.communities c on c.id = e.community_id
      where e.id = new.event_id;
      perform public.create_moa_notification(host_id, new.user_id, 'event_rsvp', 'event', new.event_id);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists moa_notify_like on public.likes;
create trigger moa_notify_like after insert on public.likes for each row execute function public.notify_moa_like();
drop trigger if exists moa_notify_comment on public.comments;
create trigger moa_notify_comment after insert on public.comments for each row execute function public.notify_moa_comment();
drop trigger if exists moa_notify_follow on public.follows;
create trigger moa_notify_follow after insert on public.follows for each row execute function public.notify_moa_follow();
drop trigger if exists moa_notify_follow_accepted on public.follows;
create trigger moa_notify_follow_accepted after update of status on public.follows for each row execute function public.notify_moa_follow_accepted();
drop trigger if exists moa_notify_community_membership on public.community_members;
create trigger moa_notify_community_membership after insert or update of status on public.community_members for each row execute function public.notify_moa_community_membership();
drop trigger if exists moa_notify_event_rsvp on public.event_rsvps;
create trigger moa_notify_event_rsvp after insert or update of status on public.event_rsvps for each row execute function public.notify_moa_event_rsvp();

revoke all on function public.create_moa_notification(uuid, uuid, text, text, uuid) from public, anon, authenticated;
revoke all on function public.notify_moa_like() from public, anon, authenticated;
revoke all on function public.notify_moa_comment() from public, anon, authenticated;
revoke all on function public.notify_moa_follow() from public, anon, authenticated;
revoke all on function public.notify_moa_follow_accepted() from public, anon, authenticated;
revoke all on function public.notify_moa_community_membership() from public, anon, authenticated;
revoke all on function public.notify_moa_event_rsvp() from public, anon, authenticated;
