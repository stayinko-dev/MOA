-- Prepared locally for moa-development review only. Do not apply to production.
-- Community posts and event writes remain restricted by the core RLS policies.
revoke all on table public.community_posts, public.community_events, public.event_rsvps from public, anon, authenticated;
grant select, insert, delete on table public.community_posts to authenticated;
grant update (body) on table public.community_posts to authenticated;
grant select, insert, delete on table public.community_events to authenticated;
grant select on table public.event_rsvps to authenticated;
revoke insert, update, delete on table public.event_rsvps from anon, authenticated;

-- RSVP mutations go through these functions so event capacity is checked while
-- holding a lock on the event row. The browser cannot claim someone else's RSVP.
create or replace function public.set_community_event_rsvp(target_event uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  event_row public.community_events%rowtype;
  current_status text;
  active_count integer;
  next_status text;
begin
  if auth.uid() is null then raise exception 'Sign in to RSVP.' using errcode = '42501'; end if;

  select * into event_row from public.community_events where id = target_event for update;
  if not found then raise exception 'This event is unavailable.' using errcode = 'P0002'; end if;
  if event_row.starts_at <= now() then raise exception 'This event has already started.' using errcode = '22023'; end if;
  if not public.is_active_community_member(event_row.community_id) then
    raise exception 'Join the community before RSVPing.' using errcode = '42501';
  end if;

  select status into current_status from public.event_rsvps
    where event_id = target_event and user_id = auth.uid();
  if current_status in ('going', 'waitlisted') then return current_status; end if;

  select count(*) into active_count from public.event_rsvps
    where event_id = target_event and status = 'going';
  next_status := case when event_row.capacity is not null and active_count >= event_row.capacity then 'waitlisted' else 'going' end;

  insert into public.event_rsvps (event_id, user_id, status)
  values (target_event, auth.uid(), next_status)
  on conflict (event_id, user_id) do update set status = excluded.status;
  return next_status;
end;
$$;

create or replace function public.cancel_community_event_rsvp(target_event uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  event_row public.community_events%rowtype;
  current_status text;
  next_user uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to manage your RSVP.' using errcode = '42501'; end if;
  select * into event_row from public.community_events where id = target_event for update;
  if not found then raise exception 'This event is unavailable.' using errcode = 'P0002'; end if;

  select status into current_status from public.event_rsvps
    where event_id = target_event and user_id = auth.uid() for update;
  if current_status is null or current_status = 'cancelled' then return; end if;

  update public.event_rsvps set status = 'cancelled'
    where event_id = target_event and user_id = auth.uid();
  if current_status = 'going' and event_row.capacity is not null then
    select user_id into next_user from public.event_rsvps
      where event_id = target_event and status = 'waitlisted'
      order by created_at asc, user_id asc limit 1 for update;
    if next_user is not null then
      update public.event_rsvps set status = 'going'
        where event_id = target_event and user_id = next_user and status = 'waitlisted';
    end if;
  end if;
end;
$$;

revoke all on function public.set_community_event_rsvp(uuid) from public, anon;
revoke all on function public.cancel_community_event_rsvp(uuid) from public, anon;
grant execute on function public.set_community_event_rsvp(uuid) to authenticated;
grant execute on function public.cancel_community_event_rsvp(uuid) to authenticated;
