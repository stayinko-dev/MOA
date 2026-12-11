\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
do $$
declare
  actor uuid := auth.uid();
  old_created_at timestamptz;
  denied boolean := false;
  duplicate_reached_unique_index boolean := false;
  spoof_denied boolean := false;
  first_post uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
begin
  insert into public.posts (id, user_id, created_at) values (first_post, actor, '2000-01-01 UTC');
  select created_at into old_created_at from public.posts where id = first_post;
  if old_created_at < now() - interval '1 hour' then raise exception 'The client can backdate posts to evade rate limits'; end if;
  insert into public.posts (id, user_id) select gen_random_uuid(), actor from generate_series(1, 19);
  denied := false;
  begin
    insert into public.posts (id, user_id) values (gen_random_uuid(), actor);
  exception when sqlstate 'P0001' then denied := sqlerrm like 'You are creating content too quickly%';
  end;
  if not denied then raise exception 'Expected a server-side post rate limit after 20 posts/hour'; end if;

  begin
    insert into public.posts (id, user_id) values (first_post, actor);
  exception when unique_violation then duplicate_reached_unique_index := true;
  end;
  if not duplicate_reached_unique_index then raise exception 'An exact post retry was rate-limited before idempotency recovery'; end if;

  begin
    insert into public.posts (id, user_id) values (gen_random_uuid(), '22222222-2222-4222-8222-222222222222');
  exception when insufficient_privilege then spoof_denied := true;
  end;
  if not spoof_denied then raise exception 'A user could write posts under another member ID'; end if;

  insert into public.comments (id, user_id) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', actor);
  insert into public.comments (id, user_id) select gen_random_uuid(), actor from generate_series(1, 59);
  denied := false;
  begin
    insert into public.comments (id, user_id) values (gen_random_uuid(), actor);
  exception when sqlstate 'P0001' then denied := sqlerrm like 'You are creating content too quickly%';
  end;
  if not denied then raise exception 'Expected a server-side comment rate limit after 60 comments/hour'; end if;
  duplicate_reached_unique_index := false;
  begin
    insert into public.comments (id, user_id) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', actor);
  exception when unique_violation then duplicate_reached_unique_index := true;
  end;
  if not duplicate_reached_unique_index then raise exception 'An exact comment retry was rate-limited before idempotency recovery'; end if;

  insert into public.community_posts (id, user_id) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', actor);
  insert into public.community_posts (id, user_id) select gen_random_uuid(), actor from generate_series(1, 29);
  denied := false;
  begin
    insert into public.community_posts (id, user_id) values (gen_random_uuid(), actor);
  exception when sqlstate 'P0001' then denied := sqlerrm like 'You are creating content too quickly%';
  end;
  if not denied then raise exception 'Expected a server-side community-post rate limit after 30 posts/hour'; end if;
  duplicate_reached_unique_index := false;
  begin
    insert into public.community_posts (id, user_id) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', actor);
  exception when unique_violation then duplicate_reached_unique_index := true;
  end;
  if not duplicate_reached_unique_index then raise exception 'An exact community-post retry was rate-limited before idempotency recovery'; end if;

  insert into public.communities (id, created_by) values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', actor);
  insert into public.communities (id, created_by) select gen_random_uuid(), actor from generate_series(1, 4);
  denied := false;
  begin
    insert into public.communities (id, created_by) values (gen_random_uuid(), actor);
  exception when sqlstate 'P0001' then denied := sqlerrm like 'You are creating content too quickly%';
  end;
  if not denied then raise exception 'Expected a server-side community-creation rate limit after 5/day'; end if;
  duplicate_reached_unique_index := false;
  begin
    insert into public.communities (id, created_by) values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', actor);
  exception when unique_violation then duplicate_reached_unique_index := true;
  end;
  if not duplicate_reached_unique_index then raise exception 'An exact community-creation retry was rate-limited before idempotency recovery'; end if;

  insert into public.community_events (id, created_by) values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', actor);
  insert into public.community_events (id, created_by) select gen_random_uuid(), actor from generate_series(1, 9);
  denied := false;
  begin
    insert into public.community_events (id, created_by) values (gen_random_uuid(), actor);
  exception when sqlstate 'P0001' then denied := sqlerrm like 'You are creating content too quickly%';
  end;
  if not denied then raise exception 'Expected a server-side event-creation rate limit after 10/day'; end if;
  duplicate_reached_unique_index := false;
  begin
    insert into public.community_events (id, created_by) values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', actor);
  exception when unique_violation then duplicate_reached_unique_index := true;
  end;
  if not duplicate_reached_unique_index then raise exception 'An exact event-creation retry was rate-limited before idempotency recovery'; end if;
end;
$$;
reset role;
commit;

-- Removing visible content must not erase its committed rate-limit history.
delete from public.posts;
delete from public.comments;
delete from public.community_posts;
delete from public.communities;
delete from public.community_events;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
do $$
declare
  actor uuid := auth.uid();
  denied boolean;
begin
  denied := false;
  begin insert into public.posts (id, user_id) values (gen_random_uuid(), actor);
  exception when sqlstate 'P0001' then denied := sqlerrm like 'You are creating content too quickly%'; end;
  if not denied then raise exception 'Deleting posts cleared the server-side write history'; end if;
  denied := false;
  begin insert into public.comments (id, user_id) values (gen_random_uuid(), actor);
  exception when sqlstate 'P0001' then denied := sqlerrm like 'You are creating content too quickly%'; end;
  if not denied then raise exception 'Deleting comments cleared the server-side write history'; end if;
  denied := false;
  begin insert into public.community_posts (id, user_id) values (gen_random_uuid(), actor);
  exception when sqlstate 'P0001' then denied := sqlerrm like 'You are creating content too quickly%'; end;
  if not denied then raise exception 'Deleting community posts cleared the server-side write history'; end if;
  denied := false;
  begin insert into public.communities (id, created_by) values (gen_random_uuid(), actor);
  exception when sqlstate 'P0001' then denied := sqlerrm like 'You are creating content too quickly%'; end;
  if not denied then raise exception 'Deleting communities cleared the server-side write history'; end if;
  denied := false;
  begin insert into public.community_events (id, created_by) values (gen_random_uuid(), actor);
  exception when sqlstate 'P0001' then denied := sqlerrm like 'You are creating content too quickly%'; end;
  if not denied then raise exception 'Deleting events cleared the server-side write history'; end if;
end;
$$;
reset role;
rollback;

delete from auth.users where id = '11111111-1111-4111-8111-111111111111';
do $$ begin
  if exists (select 1 from private.user_write_rate_limit_events where actor_id = '11111111-1111-4111-8111-111111111111') then
    raise exception 'Account deletion left private rate-limit history behind';
  end if;
end $$;
