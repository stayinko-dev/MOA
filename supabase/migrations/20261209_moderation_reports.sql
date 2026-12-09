-- Prepared for moa-development review only. Do not apply to production.
-- User reports capture a server-authored content snapshot at submission time.
alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports add constraint reports_target_type_check
  check (target_type in ('post', 'comment', 'profile', 'community', 'community_post', 'community_event'));

revoke all on table public.reports from public, anon, authenticated;
grant select on table public.reports to authenticated;

-- Account deletion anonymizes the reporter reference but keeps the original
-- report reason, content snapshot, review status, and evidence paths intact.
alter table public.reports alter column reporter_id drop not null;
alter table public.reports drop constraint if exists reports_reporter_id_fkey;
alter table public.reports add constraint reports_reporter_id_fkey
  foreign key (reporter_id) references public.profiles(id) on delete set null;

create or replace function public.moa_account_deletion_ready()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from information_schema.columns c
     where c.table_schema = 'public' and c.table_name = 'reports'
       and c.column_name = 'reporter_id' and c.is_nullable = 'YES'
  ) and exists (
    select 1 from pg_constraint c
     where c.conrelid = 'public.reports'::regclass
       and c.conname = 'reports_reporter_id_fkey'
       and c.contype = 'f' and c.confdeltype = 'n'
  );
$$;
revoke all on function public.moa_account_deletion_ready() from public, anon, authenticated;
grant execute on function public.moa_account_deletion_ready() to service_role;

drop policy if exists "reporter read own" on public.reports;
create policy "reporter read own" on public.reports for select
  using (auth.uid() = reporter_id);
drop policy if exists "admin read reports" on public.reports;
create policy "admin read reports" on public.reports for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "admin update report status" on public.reports;
create policy "admin update report status" on public.reports for update
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null check (action in ('report_status_updated', 'post_visibility_updated')),
  report_id uuid references public.reports(id) on delete set null,
  subject_type text check (subject_type in ('report', 'post')),
  subject_id uuid,
  previous_status text not null check (previous_status in ('open', 'reviewing', 'resolved', 'dismissed', 'visible', 'hidden')),
  new_status text not null check (new_status in ('open', 'reviewing', 'resolved', 'dismissed', 'visible', 'hidden')),
  created_at timestamptz not null default now()
);
alter table public.admin_audit_logs enable row level security;
revoke all on table public.admin_audit_logs from public, anon, authenticated;
grant select on table public.admin_audit_logs to authenticated;
drop policy if exists "admin read audit logs" on public.admin_audit_logs;
create policy "admin read audit logs" on public.admin_audit_logs for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create index if not exists admin_audit_logs_created_idx on public.admin_audit_logs (created_at desc);

drop policy if exists "admin update report status" on public.reports;

create or replace function public.update_moa_report_status(requested_report uuid, requested_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
  previous text;
begin
  if actor is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;
  if requested_report is null or requested_status not in ('open', 'reviewing', 'resolved', 'dismissed') then
    raise exception 'This moderation update is invalid.' using errcode = '22023';
  end if;
  select r.status into previous from public.reports r where r.id = requested_report for update;
  if not found then raise exception 'Report not found.' using errcode = 'P0002'; end if;
  if previous = requested_status then return; end if;
  update public.reports set status = requested_status where id = requested_report;
  insert into public.admin_audit_logs (actor_id, action, report_id, previous_status, new_status)
    values (actor, 'report_status_updated', requested_report, previous, requested_status);
end;
$$;
revoke all on function public.update_moa_report_status(uuid, text) from public, anon;
grant execute on function public.update_moa_report_status(uuid, text) to authenticated;

drop policy if exists "admin read reported original media" on storage.objects;
create policy "admin read reported original media" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'moa-media'
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    and exists (
      select 1 from public.reports r
      where (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
        and position(name in r.content_snapshot::text) > 0
    )
  );

create or replace function public.submit_moa_report(
  requested_type text,
  requested_id uuid,
  report_reason text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  reporter uuid := auth.uid();
  owner_id uuid;
  snapshot jsonb;
  created_report uuid;
begin
  if reporter is null then raise exception 'Sign in to report content.' using errcode = '42501'; end if;
  if requested_type is null or requested_type not in ('post', 'comment', 'profile', 'community', 'community_post', 'community_event') then
    raise exception 'This report type is not supported.' using errcode = '22023';
  end if;
  if requested_id is null or report_reason is null or char_length(btrim(report_reason)) not between 2 and 1000 then
    raise exception 'Add a reason with 2 to 1,000 characters.' using errcode = '22023';
  end if;

  -- Serialize a reporter's submissions to make the per-day ceiling race-safe.
  perform pg_advisory_xact_lock(hashtextextended(reporter::text, 0));
  if exists (
    select 1 from public.reports r
     where r.reporter_id = reporter and r.target_type = requested_type
       and r.target_id = requested_id and r.created_at >= now() - interval '24 hours'
  ) then
    raise exception 'You already reported this item in the past 24 hours.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.reports r where r.reporter_id = reporter and r.created_at >= now() - interval '24 hours') >= 10 then
    raise exception 'You have reached the limit of 10 reports per 24 hours.' using errcode = 'P0001';
  end if;

  case requested_type
    when 'post' then
      select p.user_id, jsonb_build_object(
        'post', to_jsonb(p),
        'topics', coalesce((select jsonb_agg(to_jsonb(pt) order by pt.topic) from public.post_topics pt where pt.post_id = p.id), '[]'::jsonb),
        'media', coalesce((select jsonb_agg(to_jsonb(pm) order by pm.position) from public.post_media pm where pm.post_id = p.id), '[]'::jsonb)
      ) into owner_id, snapshot from public.posts p where p.id = requested_id
        and not exists (select 1 from public.blocks b where (b.blocker_id = reporter and b.blocked_id = p.user_id) or (b.blocker_id = p.user_id and b.blocked_id = reporter))
        and (p.user_id = reporter or p.visibility = 'public' or (p.visibility = 'followers' and exists (select 1 from public.follows f where f.follower_id = reporter and f.followed_id = p.user_id and f.status = 'active')));
    when 'comment' then
      select c.user_id, jsonb_build_object('comment', to_jsonb(c), 'post', to_jsonb(p),
        'media', coalesce((select jsonb_agg(to_jsonb(pm) order by pm.position) from public.post_media pm where pm.post_id = p.id), '[]'::jsonb))
        into owner_id, snapshot from public.comments c join public.posts p on p.id = c.post_id where c.id = requested_id
          and not exists (select 1 from public.blocks b where (b.blocker_id = reporter and b.blocked_id = c.user_id) or (b.blocker_id = c.user_id and b.blocked_id = reporter))
          and (p.user_id = reporter or p.visibility = 'public' or (p.visibility = 'followers' and exists (select 1 from public.follows f where f.follower_id = reporter and f.followed_id = p.user_id and f.status = 'active')));
    when 'profile' then
      select p.id, jsonb_build_object('profile', jsonb_build_object('id',p.id,'username',p.username,'display_name',p.display_name,'bio',p.bio,'avatar_path',p.avatar_path,'visibility',p.visibility))
        into owner_id, snapshot from public.profiles p where p.id = requested_id
          and not exists (select 1 from public.blocks b where (b.blocker_id = reporter and b.blocked_id = p.id) or (b.blocker_id = p.id and b.blocked_id = reporter))
          and (p.visibility = 'public' or (p.visibility = 'followers' and exists (select 1 from public.follows f where f.follower_id = reporter and f.followed_id = p.id and f.status = 'active')));
    when 'community' then
      select c.created_by, jsonb_build_object('community', to_jsonb(c)) into owner_id, snapshot from public.communities c where c.id = requested_id
        and (c.visibility = 'public' or exists (select 1 from public.community_members m where m.community_id = c.id and m.user_id = reporter and m.status = 'active'));
    when 'community_post' then
      select cp.user_id, jsonb_build_object('community_post',to_jsonb(cp),'community',to_jsonb(c))
        into owner_id, snapshot from public.community_posts cp join public.communities c on c.id=cp.community_id where cp.id=requested_id
          and exists (select 1 from public.community_members m where m.community_id = c.id and m.user_id = reporter and m.status = 'active');
    when 'community_event' then
      select e.created_by, jsonb_build_object('event',to_jsonb(e),'community',to_jsonb(c))
        into owner_id, snapshot from public.community_events e join public.communities c on c.id=e.community_id where e.id=requested_id
          and exists (select 1 from public.community_members m where m.community_id = c.id and m.user_id = reporter and m.status = 'active');
  end case;

  if snapshot is null then raise exception 'This content is unavailable.' using errcode = 'P0002'; end if;
  if owner_id = reporter then raise exception 'You cannot report your own content.' using errcode = '22023'; end if;
  insert into public.reports (reporter_id,target_type,target_id,reason,content_snapshot)
    values (reporter,requested_type,requested_id,btrim(report_reason),snapshot)
    returning id into created_report;
  return created_report;
end;
$$;

revoke all on function public.submit_moa_report(text, uuid, text) from public, anon, authenticated;
grant execute on function public.submit_moa_report(text, uuid, text) to authenticated;

