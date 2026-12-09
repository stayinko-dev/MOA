-- Prepared for moa-development review only. Do not apply to production.
-- Adds real, auditable post moderation and privacy-preserving daily view counts.

alter table public.posts add column if not exists moderation_status text not null default 'visible'
  check (moderation_status in ('visible', 'hidden'));

drop policy if exists "posts visible" on public.posts;
create policy "posts visible" on public.posts for select using (
  (moderation_status = 'visible' or auth.uid() = user_id or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  and not exists (select 1 from public.blocks b where (b.blocker_id = auth.uid() and b.blocked_id = user_id) or (b.blocker_id = user_id and b.blocked_id = auth.uid()))
  and (visibility = 'public' or auth.uid() = user_id or (visibility = 'followers' and exists (
    select 1 from public.follows f where f.follower_id = auth.uid() and f.followed_id = user_id and f.status = 'active'
  )) or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
);

alter table public.admin_audit_logs drop constraint if exists admin_audit_logs_action_check;
alter table public.admin_audit_logs add constraint admin_audit_logs_action_check
  check (action in ('report_status_updated', 'post_visibility_updated'));
alter table public.admin_audit_logs drop constraint if exists admin_audit_logs_previous_status_check;
alter table public.admin_audit_logs add constraint admin_audit_logs_previous_status_check
  check (previous_status in ('open', 'reviewing', 'resolved', 'dismissed', 'visible', 'hidden'));
alter table public.admin_audit_logs drop constraint if exists admin_audit_logs_new_status_check;
alter table public.admin_audit_logs add constraint admin_audit_logs_new_status_check
  check (new_status in ('open', 'reviewing', 'resolved', 'dismissed', 'visible', 'hidden'));
alter table public.admin_audit_logs add column if not exists subject_type text check (subject_type in ('report', 'post'));
alter table public.admin_audit_logs add column if not exists subject_id uuid;
update public.admin_audit_logs set subject_type = 'report', subject_id = report_id where subject_type is null;
alter table public.admin_audit_logs drop constraint if exists admin_audit_logs_action_check;
alter table public.admin_audit_logs add constraint admin_audit_logs_action_check
  check (action in ('report_status_updated', 'post_visibility_updated', 'member_status_updated'));
alter table public.admin_audit_logs drop constraint if exists admin_audit_logs_previous_status_check;
alter table public.admin_audit_logs add constraint admin_audit_logs_previous_status_check
  check (previous_status in ('open', 'reviewing', 'resolved', 'dismissed', 'visible', 'hidden', 'active', 'suspended'));
alter table public.admin_audit_logs drop constraint if exists admin_audit_logs_new_status_check;
alter table public.admin_audit_logs add constraint admin_audit_logs_new_status_check
  check (new_status in ('open', 'reviewing', 'resolved', 'dismissed', 'visible', 'hidden', 'active', 'suspended'));
alter table public.admin_audit_logs drop constraint if exists admin_audit_logs_subject_type_check;
alter table public.admin_audit_logs add constraint admin_audit_logs_subject_type_check
  check (subject_type in ('report', 'post', 'member'));

create or replace function public.update_moa_report_status(requested_report uuid, requested_status text)
returns void language plpgsql security definer set search_path = public as $$
declare actor uuid := auth.uid(); previous text;
begin
  if actor is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then raise exception 'Administrator access is required.' using errcode = '42501'; end if;
  if requested_report is null or requested_status not in ('open', 'reviewing', 'resolved', 'dismissed') then raise exception 'This moderation update is invalid.' using errcode = '22023'; end if;
  select r.status into previous from public.reports r where r.id = requested_report for update;
  if not found then raise exception 'Report not found.' using errcode = 'P0002'; end if;
  if previous = requested_status then return; end if;
  update public.reports set status = requested_status where id = requested_report;
  insert into public.admin_audit_logs (actor_id, action, report_id, subject_type, subject_id, previous_status, new_status)
    values (actor, 'report_status_updated', requested_report, 'report', requested_report, previous, requested_status);
end $$;
revoke all on function public.update_moa_report_status(uuid, text) from public, anon;
grant execute on function public.update_moa_report_status(uuid, text) to authenticated;

create or replace function public.admin_moderate_post(requested_post uuid, requested_status text)
returns void language plpgsql security definer set search_path = public as $$
declare actor uuid := auth.uid(); previous text;
begin
  if actor is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then raise exception 'Administrator access is required.' using errcode = '42501'; end if;
  if requested_post is null or requested_status not in ('visible', 'hidden') then raise exception 'This post moderation update is invalid.' using errcode = '22023'; end if;
  select p.moderation_status into previous from public.posts p where p.id = requested_post for update;
  if not found then raise exception 'Post not found.' using errcode = 'P0002'; end if;
  if previous = requested_status then return; end if;
  update public.posts set moderation_status = requested_status, updated_at = now() where id = requested_post;
  insert into public.admin_audit_logs (actor_id, action, subject_type, subject_id, previous_status, new_status)
    values (actor, 'post_visibility_updated', 'post', requested_post, previous, requested_status);
end $$;
revoke all on function public.admin_moderate_post(uuid, text) from public, anon;
grant execute on function public.admin_moderate_post(uuid, text) to authenticated;

create table if not exists public.post_views (
  post_id uuid not null references public.posts(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  viewed_on date not null default (now() at time zone 'utc')::date,
  primary key (post_id, viewer_id, viewed_on)
);
alter table public.post_views enable row level security;
revoke all on table public.post_views from public, anon, authenticated;
grant select on table public.post_views to authenticated;
create index if not exists post_views_post_idx on public.post_views(post_id);

create or replace function public.record_moa_post_view(requested_post uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.post_views (post_id, viewer_id)
  select p.id, auth.uid() from public.posts p
  where p.id = requested_post and p.visibility = 'public' and p.moderation_status = 'visible'
    and p.user_id <> auth.uid()
    and not exists (select 1 from public.blocks b where (b.blocker_id = auth.uid() and b.blocked_id = p.user_id) or (b.blocker_id = p.user_id and b.blocked_id = auth.uid()))
  on conflict do nothing;
end $$;
revoke all on function public.record_moa_post_view(uuid) from public, anon;
grant execute on function public.record_moa_post_view(uuid) to authenticated;

drop policy if exists "admin read post view totals" on public.post_views;
create policy "admin read post view totals" on public.post_views for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "admin read post media" on storage.objects;
create policy "admin read post media" on storage.objects for select to authenticated
  using (
    bucket_id = 'moa-media'
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    and exists (select 1 from public.post_media pm where pm.storage_path = name)
  );

create or replace function public.load_moa_admin_posts(requested_filter text default 'all', requested_sort text default 'recent', requested_limit integer default 100, requested_offset integer default 0)
returns table (
  id uuid, user_id uuid, body text, visibility text, moderation_status text, created_at timestamptz,
  author text, media jsonb, likes bigint, comments bigint, views bigint
)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then raise exception 'Administrator access is required.' using errcode = '42501'; end if;
  if requested_filter not in ('all', 'visible', 'hidden') or requested_sort not in ('recent', 'likes', 'views', 'comments') then raise exception 'Invalid content filter.' using errcode = '22023'; end if;
  return query
  with measured as (
    select p.id, p.user_id, p.body, p.visibility, p.moderation_status, p.created_at,
      coalesce(nullif(pr.display_name, ''), pr.username, left(p.user_id::text, 8)) as author,
      coalesce((select jsonb_agg(jsonb_build_object('storage_path', pm.storage_path, 'media_type', pm.media_type) order by pm.position) from public.post_media pm where pm.post_id = p.id), '[]'::jsonb) as media,
      (select count(*) from public.likes l where l.post_id = p.id) as likes,
      (select count(*) from public.comments c where c.post_id = p.id) as comments,
      (select count(*) from public.post_views v where v.post_id = p.id) as views
    from public.posts p left join public.profiles pr on pr.id = p.user_id
    where requested_filter = 'all' or p.moderation_status = requested_filter
  )
  select m.id,m.user_id,m.body,m.visibility,m.moderation_status,m.created_at,m.author,m.media,m.likes,m.comments,m.views
  from measured m
  order by case when requested_sort = 'likes' then m.likes end desc,
           case when requested_sort = 'views' then m.views end desc,
           case when requested_sort = 'comments' then m.comments end desc,
           m.created_at desc
  limit greatest(1, least(coalesce(requested_limit, 100), 100))
  offset greatest(coalesce(requested_offset, 0), 0);
end $$;
revoke all on function public.load_moa_admin_posts(text, text, integer, integer) from public, anon;
grant execute on function public.load_moa_admin_posts(text, text, integer, integer) to authenticated;

