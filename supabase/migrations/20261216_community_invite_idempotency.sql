-- Prepared for moa-development review only. Do not apply to production.
-- Keep raw invite tokens client-side and store only their SHA-256 hash.
alter table public.community_invites
  add column if not exists request_key uuid,
  add column if not exists valid_days integer;

create unique index if not exists community_invites_creator_request_key_unique
  on public.community_invites (created_by, request_key)
  where request_key is not null;

alter function public.create_community_invite(uuid, integer, integer)
  rename to create_community_invite_legacy;
revoke all on function public.create_community_invite_legacy(uuid, integer, integer) from public, anon, authenticated;

create function public.create_community_invite(
  target_community uuid,
  request_key uuid,
  invite_token text,
  valid_days integer default 7,
  invite_max_uses integer default 20
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_request_key uuid := request_key;
  v_valid_days integer := valid_days;
  v_max_uses integer := invite_max_uses;
  v_existing public.community_invites%rowtype;
  v_token_hash text;
  v_recent_invites integer;
begin
  if v_actor_id is null then raise exception 'Authentication required.' using errcode = '42501'; end if;
  if target_community is null or v_request_key is null then
    raise exception 'A community and request key are required.' using errcode = '22023';
  end if;
  if invite_token is null or invite_token !~ '^[a-f0-9]{64}$' then
    raise exception 'The invitation token is invalid.' using errcode = '22023';
  end if;
  if v_valid_days is null or v_valid_days not between 1 and 365 then
    raise exception 'Invitation expiry must be between 1 and 365 days.' using errcode = '22023';
  end if;
  if v_max_uses is null or v_max_uses not between 1 and 100 then
    raise exception 'Invitation use limit must be between 1 and 100.' using errcode = '22023';
  end if;
  if not public.is_community_manager(target_community) then
    raise exception 'Only community hosts and moderators can create invitations.' using errcode = '42501';
  end if;

  -- Serialize all invite creates by this actor so distinct request keys cannot race the daily cap.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_actor_id::text || ':community_invite', 0)
  );
  v_token_hash := encode(extensions.digest(invite_token, 'sha256'), 'hex');

  select ci.* into v_existing
  from public.community_invites ci
  where ci.created_by = v_actor_id and ci.request_key = v_request_key
  for update;
  if found then
    if v_existing.community_id is distinct from target_community
      or v_existing.token_hash is distinct from v_token_hash
      or v_existing.valid_days is distinct from v_valid_days
      or v_existing.max_uses is distinct from v_max_uses then
      raise exception 'This invite request key was already used for a different request.' using errcode = '22023';
    end if;
    return invite_token;
  end if;

  select count(*)::integer into v_recent_invites
  from public.community_invites ci
  where ci.created_by = v_actor_id
    and ci.created_at >= pg_catalog.now() - interval '1 day';
  if v_recent_invites >= 10 then
    raise exception 'You are creating invitation links too quickly. Please try again tomorrow.'
      using errcode = 'P0001', detail = 'MOA_RATE_LIMITED';
  end if;

  insert into public.community_invites (
    community_id, created_by, token_hash, expires_at, max_uses, request_key, valid_days
  ) values (
    target_community,
    v_actor_id,
    v_token_hash,
    pg_catalog.now() + pg_catalog.make_interval(days => v_valid_days),
    v_max_uses,
    v_request_key,
    v_valid_days
  );
  return invite_token;
end;
$$;

revoke all on function public.create_community_invite(uuid, uuid, text, integer, integer) from public, anon;
grant execute on function public.create_community_invite(uuid, uuid, text, integer, integer) to authenticated;
notify pgrst, 'reload schema';
