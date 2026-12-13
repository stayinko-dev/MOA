-- Admin dashboard policies. NOT applied yet: apply manually in the
-- Supabase SQL editor after review. The admin account must have
-- app_metadata.role = 'admin' (same check as "admin read reports").

-- Allow admins to change report status (reviewing / resolved / dismissed).
-- Without this, the dashboard can read reports but updates affect 0 rows.
drop policy if exists "admin update reports" on public.reports;
create policy "admin update reports" on public.reports for update
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Allow admins to read all rows for dashboard statistics and report
-- context. Without these, counts only cover rows visible to the admin
-- account under the member policies and will under-report.
drop policy if exists "admin read profiles" on public.profiles;
create policy "admin read profiles" on public.profiles for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "admin read posts" on public.posts;
create policy "admin read posts" on public.posts for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "admin read comments" on public.comments;
create policy "admin read comments" on public.comments for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "admin read community events" on public.community_events;
create policy "admin read community events" on public.community_events for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
