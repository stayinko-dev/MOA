\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
do $$
declare
  community_id uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  other_community uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  request_id uuid := 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  token text := repeat('a', 64);
  returned_token text;
  returned_community uuid;
  rejected boolean := false;
  invite_number integer;
begin
  returned_token := public.create_community_invite(community_id, request_id, token);
  if returned_token is distinct from token then raise exception 'The first invite request returned a different token'; end if;

  returned_token := public.create_community_invite(community_id, request_id, token);
  if returned_token is distinct from token then raise exception 'An exact retry did not return the same token'; end if;

  begin
    perform public.create_community_invite(community_id, request_id, repeat('b', 64));
  exception when sqlstate '22023' then rejected := true;
  end;
  if not rejected then raise exception 'The same request key accepted a different token'; end if;

  rejected := false;
  begin
    perform public.create_community_invite(other_community, request_id, token);
  exception when sqlstate '22023' then rejected := true;
  end;
  if not rejected then raise exception 'The same request key accepted a different community'; end if;

  for invite_number in 1..9 loop
    perform public.create_community_invite(
      community_id,
      gen_random_uuid(),
      lpad(to_hex(invite_number), 64, '0')
    );
  end loop;
  returned_token := public.create_community_invite(community_id, request_id, token);
  if returned_token is distinct from token then raise exception 'An exact retry was rejected at the invite limit'; end if;
  rejected := false;
  begin
    perform public.create_community_invite(community_id, gen_random_uuid(), repeat('d', 64));
  exception when sqlstate 'P0001' then rejected := sqlerrm like 'You are creating invitation links too quickly%';
  end;
  if not rejected then raise exception 'The server did not enforce the 10-invites-per-day limit'; end if;

  rejected := false;
  begin
    perform public.create_community_invite(community_id, gen_random_uuid(), 'invalid-token');
  exception when sqlstate '22023' then rejected := true;
  end;
  if not rejected then raise exception 'The RPC accepted a malformed token'; end if;

  perform set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
  rejected := false;
  begin
    perform public.create_community_invite(community_id, gen_random_uuid(), repeat('c', 64));
  exception when insufficient_privilege then rejected := true;
  end;
  if not rejected then raise exception 'A non-manager created an invite'; end if;

  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  returned_community := public.redeem_community_invite(token);
  if returned_community is distinct from community_id then raise exception 'The returned invite was not redeemable'; end if;
  returned_community := public.redeem_community_invite(token);
  if returned_community is distinct from community_id then raise exception 'An exact redemption retry failed'; end if;
end;
$$;
reset role;
do $$
begin
  if not exists (
    select 1 from public.community_invites
    where community_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
      and created_by = '11111111-1111-4111-8111-111111111111'
      and request_key = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
      and token_hash = encode(extensions.digest(repeat('a', 64), 'sha256'), 'hex')
      and max_uses = 20
      and expires_at > now()
  ) then raise exception 'Invite row did not store the request key and SHA-256 hash'; end if;
  if (select count(*) from public.community_invites) <> 10 then raise exception 'Exact retries created duplicate invite rows or invite requests were lost'; end if;
end;
$$;
rollback;
