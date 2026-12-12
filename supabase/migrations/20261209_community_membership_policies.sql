-- Allow an account to submit a fresh request after a host declined an earlier one.
-- This policy still restricts the new state to the community's configured join policy.
drop policy if exists "rejoin community after rejection" on public.community_members;
create policy "rejoin community after rejection" on public.community_members
for update
using (auth.uid() = user_id and status = 'rejected')
with check (
  auth.uid() = user_id and role = 'member' and exists (
    select 1 from public.communities c
    where c.id = community_id and c.status = 'active' and
    ((c.join_policy = 'open' and status = 'active') or (c.join_policy = 'approval' and status = 'pending'))
  )
);
