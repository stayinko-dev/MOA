-- Prepared for moa-development review only. Do not apply to production.
-- Keep the write ledger separate from content so deleting a post/comment does
-- not immediately erase the anti-spam history. It is intentionally not exposed
-- through the Data API.
create table if not exists private.user_write_rate_limit_events (
  actor_id uuid not null references auth.users(id) on delete cascade,
  target_table text not null check (target_table in ('posts', 'comments', 'community_posts', 'communities', 'community_events')),
  request_id uuid not null,
  occurred_at timestamptz not null,
  primary key (actor_id, target_table, request_id)
);
create index if not exists user_write_rate_limit_events_window_idx
  on private.user_write_rate_limit_events (actor_id, target_table, occurred_at desc);
revoke all on private.user_write_rate_limit_events from public, anon, authenticated;

-- Seed recent existing rows so users cannot bypass a just-enabled limit by
-- creating content before deployment or deleting it immediately afterward.
insert into private.user_write_rate_limit_events (actor_id, target_table, request_id, occurred_at)
  select user_id, 'posts', id, created_at from public.posts on conflict do nothing;
insert into private.user_write_rate_limit_events (actor_id, target_table, request_id, occurred_at)
  select user_id, 'comments', id, created_at from public.comments on conflict do nothing;
insert into private.user_write_rate_limit_events (actor_id, target_table, request_id, occurred_at)
  select user_id, 'community_posts', id, created_at from public.community_posts on conflict do nothing;
insert into private.user_write_rate_limit_events (actor_id, target_table, request_id, occurred_at)
  select created_by, 'communities', id, created_at from public.communities on conflict do nothing;
insert into private.user_write_rate_limit_events (actor_id, target_table, request_id, occurred_at)
  select created_by, 'community_events', id, created_at from public.community_events on conflict do nothing;

create or replace function private.enforce_user_write_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  actor_column text;
  write_limit integer;
  write_window interval;
  recent_writes bigint;
  is_same_request boolean;
  server_created_at timestamptz;
begin
  -- Trusted service-role operations and migrations have no end-user JWT.
  if v_actor_id is null then return new; end if;

  case tg_table_name
    when 'posts' then actor_column := 'user_id'; write_limit := 20; write_window := interval '1 hour';
    when 'comments' then actor_column := 'user_id'; write_limit := 60; write_window := interval '1 hour';
    when 'community_posts' then actor_column := 'user_id'; write_limit := 30; write_window := interval '1 hour';
    when 'communities' then actor_column := 'created_by'; write_limit := 5; write_window := interval '1 day';
    when 'community_events' then actor_column := 'created_by'; write_limit := 10; write_window := interval '1 day';
    else raise exception 'Rate-limit trigger is attached to an unsupported table.' using errcode = '22023';
  end case;

  if (to_jsonb(new) ->> actor_column)::uuid is distinct from v_actor_id then
    raise exception 'You can only create content for your own account.' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_actor_id::text || ':' || tg_table_name, 0)
  );

  -- All configured windows are at most one day. Prune expired entries for
  -- active users; account deletion cascades the remaining private history.
  delete from private.user_write_rate_limit_events
    where actor_id = v_actor_id
      and target_table = tg_table_name
      and occurred_at < pg_catalog.clock_timestamp() - interval '1 day';

  -- Exact retries keep reaching their unique constraint so the client can
  -- recover the row it already created, even when the user is at the limit.
  select exists (
    select 1 from private.user_write_rate_limit_events
    where actor_id = v_actor_id and target_table = tg_table_name and request_id = new.id
  ) into is_same_request;
  if is_same_request then
    execute pg_catalog.format(
      'select exists (select 1 from public.%I where id = $1 and %I = $2)',
      tg_table_name, actor_column
    ) into is_same_request using new.id, v_actor_id;
    if is_same_request then return new; end if;
    raise exception 'This write request was already processed.' using errcode = '23505';
  end if;

  select count(*) into recent_writes
    from private.user_write_rate_limit_events
    where actor_id = v_actor_id
      and target_table = tg_table_name
      and occurred_at >= pg_catalog.clock_timestamp() - write_window;

  if recent_writes >= write_limit then
    raise exception 'You are creating content too quickly. Please wait a few minutes and try again.'
      using errcode = 'P0001', detail = 'MOA_RATE_LIMITED';
  end if;

  -- Prevent clients from backdating rows to avoid the window check.
  server_created_at := pg_catalog.clock_timestamp();
  insert into private.user_write_rate_limit_events (actor_id, target_table, request_id, occurred_at)
    values (v_actor_id, tg_table_name, new.id, server_created_at);
  new.created_at := server_created_at;
  return new;
end;
$$;

revoke all on function private.enforce_user_write_rate_limit() from public, anon, authenticated;

drop trigger if exists posts_user_write_rate_limit on public.posts;
create trigger posts_user_write_rate_limit before insert on public.posts
  for each row execute function private.enforce_user_write_rate_limit();
drop trigger if exists comments_user_write_rate_limit on public.comments;
create trigger comments_user_write_rate_limit before insert on public.comments
  for each row execute function private.enforce_user_write_rate_limit();
drop trigger if exists community_posts_user_write_rate_limit on public.community_posts;
create trigger community_posts_user_write_rate_limit before insert on public.community_posts
  for each row execute function private.enforce_user_write_rate_limit();
drop trigger if exists communities_user_write_rate_limit on public.communities;
create trigger communities_user_write_rate_limit before insert on public.communities
  for each row execute function private.enforce_user_write_rate_limit();
drop trigger if exists community_events_user_write_rate_limit on public.community_events;
create trigger community_events_user_write_rate_limit before insert on public.community_events
  for each row execute function private.enforce_user_write_rate_limit();
