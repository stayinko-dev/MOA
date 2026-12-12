-- Enable self-managed follow relationships. The row policies remain owner-only;
-- the trigger checks visibility with a narrowly scoped SECURITY DEFINER function.
grant select, insert, delete on table public.follows to authenticated;

create or replace function public.validate_moa_follow_relationship()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_visibility text;
begin
  if auth.uid() is null or new.follower_id <> auth.uid() or new.follower_id = new.followed_id then
    raise exception 'Follow relationship is not allowed' using errcode = '42501';
  end if;

  select p.visibility into target_visibility
  from public.profiles p
  where p.id = new.followed_id;

  if target_visibility is null then
    raise exception 'Account is unavailable for following' using errcode = '42501';
  end if;

  if target_visibility = 'private' and new.status <> 'pending' then
    raise exception 'Private accounts require a follow request' using errcode = '42501';
  end if;

  if target_visibility <> 'private' and new.status <> 'active' then
    raise exception 'Public accounts can be followed directly' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.validate_moa_follow_relationship() from public, anon, authenticated;

drop trigger if exists validate_moa_follow_relationship_before_insert on public.follows;
create trigger validate_moa_follow_relationship_before_insert
before insert on public.follows
for each row execute function public.validate_moa_follow_relationship();

drop policy if exists "follow as self" on public.follows;
create policy "follow as self" on public.follows
for insert to authenticated
with check (auth.uid() = follower_id and follower_id <> followed_id);
