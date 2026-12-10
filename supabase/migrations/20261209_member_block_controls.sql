-- Prepared for the development project. Review and apply to development only.
-- Profiles/posts must hide both sides of a block, including legacy follow rows.
-- Clean up both follow directions atomically when a member is blocked.
grant insert, delete on table public.blocks to authenticated;

create schema if not exists private;
create or replace function private.moa_is_blocked_from(target_member uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.blocks b
    where (b.blocker_id = auth.uid() and b.blocked_id = target_member)
       or (b.blocker_id = target_member and b.blocked_id = auth.uid())
  );
$$;
revoke all on function private.moa_is_blocked_from(uuid) from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.moa_is_blocked_from(uuid) to authenticated;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select using (
  id = auth.uid() or (
    not private.moa_is_blocked_from(id) and (
      visibility = 'public' or
      (visibility = 'followers' and exists (
        select 1 from public.follows f
        where f.follower_id = auth.uid() and f.followed_id = id and f.status = 'active'
      ))
    )
  )
);

drop policy if exists "posts visible" on public.posts;
create policy "posts visible" on public.posts for select using (
  not private.moa_is_blocked_from(user_id) and
  (visibility = 'public' or auth.uid() = user_id or (visibility = 'followers' and exists (
    select 1 from public.follows f
    where f.follower_id = auth.uid() and f.followed_id = user_id and f.status = 'active'
  )))
);

create or replace function public.moa_remove_follows_on_block()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.follows
   where (follower_id = new.blocker_id and followed_id = new.blocked_id)
      or (follower_id = new.blocked_id and followed_id = new.blocker_id);
  return new;
end;
$$;

revoke all on function public.moa_remove_follows_on_block() from public, anon, authenticated;

drop trigger if exists moa_remove_follows_after_block on public.blocks;
create trigger moa_remove_follows_after_block
  after insert on public.blocks
  for each row execute function public.moa_remove_follows_on_block();

-- Remove stale relationships left by blocks created before this migration.
delete from public.follows f
using public.blocks b
where (f.follower_id = b.blocker_id and f.followed_id = b.blocked_id)
   or (f.follower_id = b.blocked_id and f.followed_id = b.blocker_id);

drop policy if exists "follow as self" on public.follows;
create policy "follow as self" on public.follows for insert with check (
  auth.uid() = follower_id and not private.moa_is_blocked_from(followed_id) and exists (
    select 1 from public.profiles p where p.id = followed_id and
    ((p.visibility <> 'private' and status = 'active') or (p.visibility = 'private' and status = 'pending'))
  )
);

-- Return only the caller's blocked accounts. This exposes names for the caller's
-- own block list despite the normal profile policy hiding blocked profiles.
create or replace function public.list_moa_blocked_members()
returns table (blocked_id uuid, username text, display_name text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.username, p.display_name
    from public.blocks b
    join public.profiles p on p.id = b.blocked_id
   where b.blocker_id = auth.uid()
   order by p.username;
$$;

revoke all on function public.list_moa_blocked_members() from public, anon;
grant execute on function public.list_moa_blocked_members() to authenticated;

