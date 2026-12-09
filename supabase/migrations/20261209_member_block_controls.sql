-- Prepared for the development project. Review and apply to development only.
-- Existing profiles/posts SELECT policies already hide both sides of a block.
-- Clean up both follow directions atomically when a member is blocked.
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
