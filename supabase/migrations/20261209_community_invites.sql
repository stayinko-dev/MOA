-- Secure, one-time community invitations. Prepared locally; not applied to any DB.
create extension if not exists pgcrypto;

create table if not exists public.community_invites (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  max_uses integer not null check (max_uses between 1 and 100),
  use_count integer not null default 0 check (use_count >= 0),
  created_at timestamptz not null default now()
);

alter table public.community_invites enable row level security;
revoke all on table public.community_invites from anon, authenticated;

create or replace function public.create_community_invite(
  target_community uuid,
  valid_days integer default 7,
  invite_max_uses integer default 20
)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  raw_token text;
begin
  if auth.uid() is null then raise exception 'Authentication required.' using errcode = '42501'; end if;
  if not public.is_community_manager(target_community) then raise exception 'Only community hosts and moderators can create invitations.' using errcode = '42501'; end if;
  if valid_days not between 1 and 365 then raise exception 'Invitation expiry must be between 1 and 365 days.' using errcode = '22023'; end if;
  if invite_max_uses not between 1 and 100 then raise exception 'Invitation use limit must be between 1 and 100.' using errcode = '22023'; end if;

  raw_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.community_invites (community_id, created_by, token_hash, expires_at, max_uses)
  values (target_community, auth.uid(), encode(digest(raw_token, 'sha256'), 'hex'), now() + make_interval(days => valid_days), invite_max_uses);
  return raw_token;
end;
$$;

create or replace function public.redeem_community_invite(invite_token text)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  invite_row public.community_invites%rowtype;
  added_count integer;
begin
  if auth.uid() is null then raise exception 'Sign in before using a community invitation.' using errcode = '42501'; end if;
  if invite_token is null or invite_token !~ '^[a-f0-9]{64}$' then raise exception 'This invitation link is not valid.' using errcode = '22023'; end if;

  select ci.* into invite_row
  from public.community_invites ci
  join public.communities c on c.id = ci.community_id and c.status = 'active'
  where ci.token_hash = encode(digest(invite_token, 'sha256'), 'hex')
  for update of ci;
  if not found then raise exception 'This invitation link is invalid or expired.' using errcode = '22023'; end if;
  if invite_row.expires_at <= now() then raise exception 'This invitation link has expired.' using errcode = '22023'; end if;
  if invite_row.use_count >= invite_row.max_uses then raise exception 'This invitation has reached its use limit.' using errcode = '22023'; end if;

  insert into public.community_members (community_id, user_id, role, status)
  values (invite_row.community_id, auth.uid(), 'member', 'active')
  on conflict (community_id, user_id) do update
    set status = 'active'
    where public.community_members.role = 'member'
      and public.community_members.status in ('pending', 'rejected');
  get diagnostics added_count = row_count;
  if added_count = 1 then
    update public.community_invites set use_count = use_count + 1 where id = invite_row.id;
  end if;
  return invite_row.community_id;
end;
$$;

revoke all on function public.create_community_invite(uuid, integer, integer) from public, anon;
revoke all on function public.redeem_community_invite(text) from public, anon;
grant execute on function public.create_community_invite(uuid, integer, integer) to authenticated;
grant execute on function public.redeem_community_invite(text) to authenticated;
