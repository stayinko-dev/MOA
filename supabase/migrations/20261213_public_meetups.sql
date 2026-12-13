-- Public meetup discovery policies. NOT applied yet: apply manually in the
-- Supabase SQL editor after this PR is merged and deployed. Order relative
-- to 20261213_admin_reports.sql / 20261213_notifications.sql does not
-- matter; this file has no dependency on them. Until it is applied the
-- Meetups screen keeps working as before (member meetups + sample
-- fallback), because the client already tolerates RLS-filtered results.
--
-- Goal: a signed-in non-member can read meetups of communities that are
-- public, open to join, and active, plus their RSVP rows (for the going
-- count and "you are going"). Everything else stays hidden:
--   * private communities, approval/invite join policies, archived
--     communities: events remain member-only;
--   * block relationships (either direction) hide the meetup, and hide
--     individual RSVP rows of blocked members;
--   * writes are unchanged: RSVP still requires active membership
--     ("rsvp self write"), so the client joins the open community first
--     ("request community membership" allows status='active' for
--     join_policy='open') and then writes the RSVP.
--
-- These are ADDITIONAL permissive policies; no existing policy is
-- modified. `communities` needs no new policy: "communities public or
-- member" already exposes public communities (name/topic/join_policy)
-- to everyone, which is what the meetup list embeds. Member lists
-- (community_members) and community posts stay member-only.
--
-- Idempotent: safe to run more than once.
-- Rollback: drop the two "public open" policies below (and optionally
-- the two helper functions); member access is unaffected.

-- True when the viewer and `other` have blocked each other, in either
-- direction. Security definer because the blocks table itself is only
-- readable by the blocker ("blocks private to blocker"), so a plain
-- subquery in a policy could never see "they blocked me".
create or replace function public.is_blocked_with(other uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null and other is not null and exists (
    select 1 from public.blocks b
    where (b.blocker_id = auth.uid() and b.blocked_id = other)
       or (b.blocker_id = other and b.blocked_id = auth.uid())
  )
$$;

-- True when the community is discoverable: public, open to join, active,
-- and its creator is not in a block relationship with the viewer.
-- Security definer so policy evaluation does not depend on (or recurse
-- into) the communities/blocks RLS policies.
create or replace function public.is_public_open_community(target_community uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.communities c
    where c.id = target_community
      and c.visibility = 'public'
      and c.join_policy = 'open'
      and c.status = 'active'
      and not public.is_blocked_with(c.created_by)
  )
$$;

revoke all on function public.is_blocked_with(uuid) from public;
revoke all on function public.is_public_open_community(uuid) from public;
grant execute on function public.is_blocked_with(uuid) to authenticated;
grant execute on function public.is_public_open_community(uuid) to authenticated;

-- Non-members may read meetups of public open communities, unless the
-- meetup host is in a block relationship with the viewer. Signed-in
-- only: anonymous visitors keep seeing the guest landing examples.
drop policy if exists "community events public open read" on public.community_events;
create policy "community events public open read" on public.community_events
  for select to authenticated
  using (
    public.is_public_open_community(community_id)
    and not public.is_blocked_with(created_by)
  );

-- Non-members may read RSVP rows of those same meetups so the list can
-- show going counts and whether the viewer already RSVPed. This exposes
-- attendee user ids/status for public open meetups to signed-in members
-- (same as member read does inside the community); rows of members in a
-- block relationship with the viewer are hidden, which can make the
-- displayed count slightly lower than the true count for that viewer.
drop policy if exists "event rsvps public open read" on public.event_rsvps;
create policy "event rsvps public open read" on public.event_rsvps
  for select to authenticated
  using (
    exists (
      select 1 from public.community_events e
      where e.id = event_id
        and public.is_public_open_community(e.community_id)
        and not public.is_blocked_with(e.created_by)
    )
    and not public.is_blocked_with(user_id)
  );
