\set ON_ERROR_STOP on
begin;

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
do $$ begin
  if not private.moa_is_blocked_from('22222222-2222-4222-8222-222222222222') then
    raise exception 'The private RLS helper did not detect a pre-existing block';
  end if;
  if exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222222') then
    raise exception 'A blocked follower can still read the followers-only profile';
  end if;
  if exists (select 1 from public.posts where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') then
    raise exception 'The blocker can still read a blocked member post';
  end if;
  if exists (select 1 from public.follows where follower_id = auth.uid() and followed_id = '22222222-2222-4222-8222-222222222222') then
    raise exception 'The migration did not remove a legacy follow edge for an existing block';
  end if;
end $$;

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
do $$ begin
  if exists (select 1 from public.profiles where id = '11111111-1111-4111-8111-111111111111') then
    raise exception 'The blocked member can still read the blocker profile';
  end if;
  if exists (select 1 from public.posts where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') then
    raise exception 'The blocked member can still read the blocker post';
  end if;
  begin
    insert into public.follows (follower_id, followed_id, status)
    values (auth.uid(), '11111111-1111-4111-8111-111111111111', 'active');
  exception when insufficient_privilege then
    return;
  end;
  raise exception 'The blocked member was able to create a follow relationship';
end $$;

select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
do $$ begin
  if not exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222222') then
    raise exception 'An unblocked active follower cannot read the followers-only profile';
  end if;
end $$;

insert into public.blocks (blocker_id, blocked_id)
values ('33333333-3333-4333-8333-333333333333', '22222222-2222-4222-8222-222222222222');
do $$ begin
  if exists (select 1 from public.follows where follower_id = auth.uid() and followed_id = '22222222-2222-4222-8222-222222222222') then
    raise exception 'Blocking did not remove the existing follow edge';
  end if;
  if exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222222') then
    raise exception 'A blocked member can still read the followers-only profile';
  end if;
end $$;

rollback;

