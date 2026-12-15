-- First-connection metrics for the admin dashboard. NOT applied yet:
-- apply manually in the Supabase SQL editor after review. Idempotent.
--
-- A "connection" is the earliest of a member's first meetup RSVP
-- (going), first post, and first sent message, derived from existing
-- tables. The function returns aggregates only (no message bodies, no
-- per-member rows) and refuses non-admin callers. Signup completion is
-- deliberately absent: no table records signup attempts yet, so the
-- dashboard shows it as preparing instead of inventing a rate.

create or replace function public.admin_first_connection_metrics()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false) is not true then
    raise exception 'admin only';
  end if;

  with events as (
    select user_id, 'meetup'::text as kind, created_at
      from public.event_rsvps where status = 'going'
    union all
    select user_id, 'post', created_at from public.posts
    union all
    select sender_id, 'message', created_at from public.messages
  ),
  joined as (
    select p.id, p.created_at as joined_at,
           min(e.created_at) filter (where e.created_at >= p.created_at) as first_at
      from public.profiles p
      left join events e on e.user_id = p.id
     group by p.id, p.created_at
  ),
  first_by_kind as (
    select p.id, e.kind,
           extract(epoch from (min(e.created_at) - p.created_at)) / 60.0 as minutes
      from public.profiles p
      join events e on e.user_id = p.id and e.created_at >= p.created_at
     group by p.id, p.created_at, e.kind
  ),
  day7 as (
    select p.id,
           exists (
             select 1 from events e
              where e.user_id = p.id
                and e.created_at >= p.created_at + interval '7 days'
                and e.created_at < p.created_at + interval '8 days'
           ) as returned
      from public.profiles p
     where p.created_at + interval '7 days' <= now()
  )
  select jsonb_build_object(
    'sample_size', (select count(*) from joined),
    'connected_count', (select count(*) from joined where first_at is not null),
    'median_minutes', (
      select percentile_cont(0.5) within group (
        order by extract(epoch from (first_at - joined_at)) / 60.0)
        from joined where first_at is not null),
    'median_meetup_minutes', (
      select percentile_cont(0.5) within group (order by minutes)
        from first_by_kind where kind = 'meetup'),
    'median_post_minutes', (
      select percentile_cont(0.5) within group (order by minutes)
        from first_by_kind where kind = 'post'),
    'median_message_minutes', (
      select percentile_cont(0.5) within group (order by minutes)
        from first_by_kind where kind = 'message'),
    'meetup_count', (select count(*) from first_by_kind where kind = 'meetup'),
    'post_count', (select count(*) from first_by_kind where kind = 'post'),
    'message_count', (select count(*) from first_by_kind where kind = 'message'),
    'first_day_eligible', (
      select count(*) from joined where joined_at + interval '1 day' <= now()),
    'first_day_rate', (
      select case when count(*) = 0 then null
             else count(*) filter (
               where first_at is not null
                 and first_at - joined_at <= interval '1 day')::double precision
               / count(*) end
        from joined where joined_at + interval '1 day' <= now()),
    'seven_day_eligible', (select count(*) from day7),
    'seven_day_return_rate', (
      select case when count(*) = 0 then null
             else count(*) filter (where returned)::double precision / count(*) end
        from day7)
  ) into result;

  return result;
end;
$$;

revoke all on function public.admin_first_connection_metrics() from public;
grant execute on function public.admin_first_connection_metrics() to authenticated;
