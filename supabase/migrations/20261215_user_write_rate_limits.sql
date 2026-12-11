-- Prepared for moa-development review only. Do not apply to production.
-- Serialize per-user writes so parallel requests cannot race the limits.
create index if not exists posts_user_created_rate_limit_idx
  on public.posts (user_id, created_at desc);
create index if not exists comments_user_created_rate_limit_idx
  on public.comments (user_id, created_at desc);
create index if not exists community_posts_user_created_rate_limit_idx
  on public.community_posts (user_id, created_at desc);
create index if not exists communities_creator_created_rate_limit_idx
  on public.communities (created_by, created_at desc);
create index if not exists community_events_creator_created_rate_limit_idx
  on public.community_events (created_by, created_at desc);

create or replace function private.enforce_user_write_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  actor_column text;
  write_limit integer;
  write_window interval;
  recent_writes bigint;
  is_same_request boolean;
begin
  -- Trusted service-role operations and migrations have no end-user JWT.
  if actor_id is null then return new; end if;

  case tg_table_name
    when 'posts' then actor_column := 'user_id'; write_limit := 20; write_window := interval '1 hour';
    when 'comments' then actor_column := 'user_id'; write_limit := 60; write_window := interval '1 hour';
    when 'community_posts' then actor_column := 'user_id'; write_limit := 30; write_window := interval '1 hour';
    when 'communities' then actor_column := 'created_by'; write_limit := 5; write_window := interval '1 day';
    when 'community_events' then actor_column := 'created_by'; write_limit := 10; write_window := interval '1 day';
    else raise exception 'Rate-limit trigger is attached to an unsupported table.' using errcode = '22023';
  end case;

  if (to_jsonb(new) ->> actor_column)::uuid is distinct from actor_id then
    raise exception 'You can only create content for your own account.' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(actor_id::text || ':' || tg_table_name, 0)
  );

  -- Exact retries keep reaching their unique constraint so the client can
  -- recover the row it already created, even when the user is at the limit.
  execute pg_catalog.format(
    'select exists (select 1 from public.%I where id = $1 and %I = $2)',
    tg_table_name, actor_column
  ) into is_same_request using new.id, actor_id;
  if is_same_request then return new; end if;

  execute pg_catalog.format(
    'select count(*) from public.%I where %I = $1 and created_at >= now() - $2',
    tg_table_name, actor_column
  ) into recent_writes using actor_id, write_window;

  if recent_writes >= write_limit then
    raise exception 'You are creating content too quickly. Please wait a few minutes and try again.'
      using errcode = 'P0001', detail = 'MOA_RATE_LIMITED';
  end if;

  -- Prevent clients from backdating rows to avoid the window check.
  new.created_at := pg_catalog.clock_timestamp();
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
