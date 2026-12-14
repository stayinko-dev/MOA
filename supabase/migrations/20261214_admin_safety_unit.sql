-- MOA admin & safety unit. NOT applied yet: apply manually in the
-- Supabase SQL editor after review. Idempotent: safe to re-run.
--
-- Connects the admin dashboard to real enforcement:
--   * member_sanctions      - suspensions an admin can impose/lift
--   * admin_audit_log       - every admin action, readable in dashboard
--   * post_media.moderation_status - blur/remove reported images
--   * rate-limit + personal-data + duplicate-report triggers
--   * suspended members cannot write (posts/comments/community posts)
-- Admin = app_metadata.role = 'admin' (same check as "admin read reports").

create or replace function public.is_admin()
returns boolean language sql stable
as $$ select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false) $$;

-- ---------------------------------------------------------------- sanctions
create table if not exists public.member_sanctions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  admin_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 1000),
  report_id uuid references public.reports(id) on delete set null,
  suspended_until timestamptz, -- null = until an admin lifts it
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references public.profiles(id) on delete set null
);
create index if not exists member_sanctions_user_idx
  on public.member_sanctions (user_id, created_at desc);

alter table public.member_sanctions enable row level security;
drop policy if exists "admin manage sanctions" on public.member_sanctions;
create policy "admin manage sanctions" on public.member_sanctions for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "member read own sanctions" on public.member_sanctions;
create policy "member read own sanctions" on public.member_sanctions for select
  using (auth.uid() = user_id);

create or replace function public.is_suspended(target uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.member_sanctions s
    where s.user_id = target
      and s.revoked_at is null
      and (s.suspended_until is null or s.suspended_until > now())
  )
$$;

-- ---------------------------------------------------------------- audit log
create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.profiles(id) on delete cascade,
  action text not null check (char_length(action) between 2 and 60),
  target_type text not null default '',
  target_id uuid,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_log_created_idx
  on public.admin_audit_log (created_at desc);

alter table public.admin_audit_log enable row level security;
drop policy if exists "admin read audit log" on public.admin_audit_log;
create policy "admin read audit log" on public.admin_audit_log for select
  using (public.is_admin());
drop policy if exists "admin write own audit log" on public.admin_audit_log;
create policy "admin write own audit log" on public.admin_audit_log for insert
  with check (public.is_admin() and auth.uid() = admin_id);

-- ------------------------------------------------------- image moderation
alter table public.post_media
  add column if not exists moderation_status text not null default 'visible'
  check (moderation_status in ('visible', 'blurred', 'removed'));

-- Blurred/removed media disappears from everyone except its owner and
-- admins (the dashboard still needs to see what was reported).
drop policy if exists "post media visible" on public.post_media;
create policy "post media visible" on public.post_media for select using (
  exists (select 1 from public.posts p where p.id = post_id)
  and (moderation_status = 'visible' or auth.uid() = user_id or public.is_admin())
);
drop policy if exists "admin moderate post media" on public.post_media;
create policy "admin moderate post media" on public.post_media for update
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin read post media" on public.post_media;
create policy "admin read post media" on public.post_media for select
  using (public.is_admin());

-- ------------------------------------------------- admin content deletion
drop policy if exists "admin delete posts" on public.posts;
create policy "admin delete posts" on public.posts for delete using (public.is_admin());
drop policy if exists "admin delete comments" on public.comments;
create policy "admin delete comments" on public.comments for delete using (public.is_admin());
drop policy if exists "admin delete community posts" on public.community_posts;
create policy "admin delete community posts" on public.community_posts for delete
  using (public.is_admin());

do $$ begin
  if to_regclass('public.challenges') is not null then
    execute 'drop policy if exists "admin delete challenges" on public.challenges';
    execute 'create policy "admin delete challenges" on public.challenges for delete using (public.is_admin())';
  end if;
  if to_regclass('public.challenge_checkins') is not null then
    execute 'drop policy if exists "admin delete challenge checkins" on public.challenge_checkins';
    execute 'create policy "admin delete challenge checkins" on public.challenge_checkins for delete using (public.is_admin())';
  end if;
end $$;

-- ------------------------------------------- suspended members cannot write
drop policy if exists "post owner insert" on public.posts;
create policy "post owner insert" on public.posts for insert
  with check (auth.uid() = user_id and not public.is_suspended(auth.uid()));
drop policy if exists "comment insert self" on public.comments;
create policy "comment insert self" on public.comments for insert
  with check (
    auth.uid() = user_id
    and not public.is_suspended(auth.uid())
    and exists (select 1 from public.posts p where p.id = post_id)
  );
drop policy if exists "community posts member create" on public.community_posts;
create policy "community posts member create" on public.community_posts for insert
  with check (
    auth.uid() = user_id
    and not public.is_suspended(auth.uid())
    and public.is_active_community_member(community_id)
  );

-- ------------------------------------------------------------ spam guards
-- Personal-data patterns mirror src/features/safety/contentGuard.ts.
create or replace function public.guard_public_text()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if public.is_suspended(new.user_id) then
    raise exception 'member suspended';
  end if;
  if new.body ~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'
     or new.body ~ '(01[016789]|02|0[3-6][1-5])[-. ]?[0-9]{3,4}[-. ]?[0-9]{4}'
     or new.body ~ '\m[0-9]{2,6}[- ][0-9]{2,6}[- ][0-9]{4,7}([- ][0-9]{1,7})?\M'
     or new.body ~ '\m[0-9]{12,}\M' then
    raise exception 'personal data is not allowed in public posts';
  end if;
  return new;
end $$;

create or replace function public.guard_post_rate()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if (select count(*) from public.posts
      where user_id = new.user_id and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'rate limit exceeded';
  end if;
  return new;
end $$;

create or replace function public.guard_comment_rate()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if (select count(*) from public.comments
      where user_id = new.user_id and created_at > now() - interval '10 minutes') >= 20 then
    raise exception 'rate limit exceeded';
  end if;
  return new;
end $$;

-- One open report per reporter+target, and at most 10 reports an hour.
create or replace function public.guard_report_rate()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if exists (
    select 1 from public.reports
    where reporter_id = new.reporter_id
      and target_type = new.target_type
      and target_id = new.target_id
      and status in ('open', 'reviewing')
  ) then
    raise exception 'duplicate report';
  end if;
  if (select count(*) from public.reports
      where reporter_id = new.reporter_id and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'rate limit exceeded';
  end if;
  return new;
end $$;

drop trigger if exists guard_posts_text on public.posts;
create trigger guard_posts_text before insert on public.posts
  for each row execute function public.guard_public_text();
drop trigger if exists guard_posts_rate on public.posts;
create trigger guard_posts_rate before insert on public.posts
  for each row execute function public.guard_post_rate();
drop trigger if exists guard_comments_text on public.comments;
create trigger guard_comments_text before insert on public.comments
  for each row execute function public.guard_public_text();
drop trigger if exists guard_comments_rate on public.comments;
create trigger guard_comments_rate before insert on public.comments
  for each row execute function public.guard_comment_rate();
drop trigger if exists guard_reports_rate on public.reports;
create trigger guard_reports_rate before insert on public.reports
  for each row execute function public.guard_report_rate();
