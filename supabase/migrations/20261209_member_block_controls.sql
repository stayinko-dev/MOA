-- Prepared for the development project. Review and apply to development only.
-- Existing profiles/posts SELECT policies already hide both sides of a block.
-- Clean up both follow directions atomically when a member is blocked.
grant insert, delete on table public.blocks to authenticated;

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

drop policy if exists "follow as self" on public.follows;
create policy "follow as self" on public.follows for insert with check (
  auth.uid() = follower_id and not exists (
    select 1 from public.blocks b
    where (b.blocker_id = follower_id and b.blocked_id = followed_id)
       or (b.blocker_id = followed_id and b.blocked_id = follower_id)
  ) and exists (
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
