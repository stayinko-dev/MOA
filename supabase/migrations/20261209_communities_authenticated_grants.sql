-- Prepared for review only. Apply to moa-development after reviewing the existing
-- RLS policies; this grant is limited to authenticated community discovery,
-- creation, joining, and leaving. It is not applied to production.
grant select, insert, delete on table public.communities to authenticated;
grant select, insert, delete on table public.community_members to authenticated;
grant update (status) on table public.community_members to authenticated;
