-- Challenge detail unit: cheer comments on check-ins, check-in author
-- notifications, report/admin connection.
--
-- NOT applied yet: apply manually in the Supabase SQL editor (project
-- moa-development) after this PR is merged. Until then:
--   * the detail info block, ranking, and check-in photo feed already
--     work on the existing schema;
--   * cheer comments show an "opens after the database update" note
--     and no comment form is offered;
--   * the admin cheer-comment count reads unavailable (null), while
--     active / today / photo / completion metrics still connect.
--
-- Design notes (Instagram/Facebook-standard, admin-connected):
--   * A cheer is a short comment on one check-in, the encouragement
--     pattern members know from Instagram/Facebook comments. Anyone
--     who can see the challenge may cheer; blocks hide both ways.
--   * A guard trigger keeps challenge_id honest (it must match the
--     check-in), applies the same personal-data and rate limits as
--     post comments, and stops suspended members when the sanctions
--     table exists.
--   * The check-in author is notified through the preference-aware
--     create_notification_ext path when it exists, so notification
--     settings and blocks keep working. The new type falls into the
--     challenges category.
--   * Reports gain 'challenge_checkin_comment' so cheer reports land
--     in the existing admin queue with a content snapshot; admins can
--     count volume and delete reported cheers, never browse bodies
--     from the dashboard.
--
-- Idempotent: safe to run more than once.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------
-- Cheer comments on check-ins
-- ------------------------------------------------------------------
create table if not exists public.challenge_checkin_comments (
  id uuid primary key default gen_random_uuid(),
  checkin_id uuid not null
    references public.challenge_checkins(id) on delete cascade,
  challenge_id uuid not null
    references public.challenges(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists challenge_checkin_comments_checkin_idx
  on public.challenge_checkin_comments (checkin_id, created_at);
create index if not exists challenge_checkin_comments_challenge_idx
  on public.challenge_checkin_comments (challenge_id, created_at);
create index if not exists challenge_checkin_comments_user_idx
  on public.challenge_checkin_comments (user_id, created_at desc);

alter table public.challenge_checkin_comments enable row level security;

revoke all on public.challenge_checkin_comments from anon, authenticated;
grant select, insert, delete on public.challenge_checkin_comments to authenticated;

-- Visible with the challenge (the exists() runs under challenges RLS,
-- so blocked creators stay hidden both ways); blocked cheer authors
-- are hidden too, same as the check-in feed.
drop policy if exists "challenge cheer comments visible"
  on public.challenge_checkin_comments;
create policy "challenge cheer comments visible"
  on public.challenge_checkin_comments
  for select to authenticated
  using (
    exists (select 1 from public.challenges c where c.id = challenge_id)
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = user_id)
         or (b.blocker_id = user_id and b.blocked_id = auth.uid())
    )
  );

-- Cheer only as yourself, only on a check-in of a visible challenge,
-- and never across a block with the check-in author.
drop policy if exists "challenge cheer comment insert"
  on public.challenge_checkin_comments;
create policy "challenge cheer comment insert"
  on public.challenge_checkin_comments
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1
        from public.challenge_checkins ci
        join public.challenges c on c.id = ci.challenge_id
       where ci.id = checkin_id
         and ci.challenge_id = challenge_id
         and not exists (
           select 1 from public.blocks b
           where (b.blocker_id = auth.uid() and b.blocked_id = ci.user_id)
              or (b.blocker_id = ci.user_id and b.blocked_id = auth.uid())
         )
    )
  );

drop policy if exists "challenge cheer comment owner delete"
  on public.challenge_checkin_comments;
create policy "challenge cheer comment owner delete"
  on public.challenge_checkin_comments
  for delete to authenticated
  using (auth.uid() = user_id);

-- Guard: challenge_id must match the check-in, personal data stays
-- out of public text, cheer volume is rate-limited like comments,
-- and suspended members cannot write when sanctions exist.
create or replace function public.guard_challenge_cheer_comment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  checkin_challenge uuid;
  suspended boolean := false;
begin
  select ci.challenge_id into checkin_challenge
    from public.challenge_checkins ci where ci.id = new.checkin_id;
  if checkin_challenge is null or checkin_challenge <> new.challenge_id then
    raise exception 'cheer comment challenge does not match check-in';
  end if;
  if to_regclass('public.member_sanctions') is not null then
    execute
      'select exists (
         select 1 from public.member_sanctions s
          where s.user_id = $1
            and s.revoked_at is null
            and (s.suspended_until is null or s.suspended_until > now())
       )'
      into suspended
      using new.user_id;
    if suspended then
      raise exception 'member suspended';
    end if;
  end if;
  if new.body ~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'
     or new.body ~ '(01[016789]|02|0[3-6][1-5])[-. ]?[0-9]{3,4}[-. ]?[0-9]{4}'
     or new.body ~ '\m[0-9]{2,6}[- ][0-9]{2,6}[- ][0-9]{4,7}([- ][0-9]{1,7})?\M'
     or new.body ~ '\m[0-9]{12,}\M' then
    raise exception 'personal data is not allowed in public posts';
  end if;
  if (select count(*) from public.challenge_checkin_comments
       where user_id = new.user_id
         and created_at > now() - interval '10 minutes') >= 20 then
    raise exception 'rate limit exceeded';
  end if;
  return new;
end;
$$;

drop trigger if exists challenge_checkin_comments_guard
  on public.challenge_checkin_comments;
create trigger challenge_checkin_comments_guard
  before insert on public.challenge_checkin_comments
  for each row execute function public.guard_challenge_cheer_comment();

revoke execute on function public.guard_challenge_cheer_comment()
  from public, anon, authenticated;

-- ------------------------------------------------------------------
-- Notification type (full superset of every earlier unit)
-- ------------------------------------------------------------------
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in (
    'like', 'comment', 'follow', 'rsvp',
    'community_approved', 'community_rejected',
    'challenge_joined', 'challenge_checkin', 'challenge_completed',
    'meetup_reminder', 'challenge_reminder',
    'meetup_announcement', 'waitlist_promoted',
    'meetup_rescheduled', 'review_request',
    'challenge_announcement', 'challenge_checkin_approved',
    'challenge_checkin_rejected', 'challenge_checkin_comment'
  ));

-- Notify the check-in author. Skipped silently until the activities
-- unit's preference-aware insert path exists, so cheer comments never
-- fail just because notifications are not switched on yet.
create or replace function public.notify_challenge_cheer_comment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  author uuid;
begin
  if to_regprocedure(
    'public.create_notification_ext(uuid,uuid,text,uuid,uuid)'
  ) is null then
    return new;
  end if;
  select ci.user_id into author
    from public.challenge_checkins ci where ci.id = new.checkin_id;
  if author is not null then
    execute 'select public.create_notification_ext($1, $2, $3, $4, $5)'
      using author, new.user_id, 'challenge_checkin_comment',
            null::uuid, new.challenge_id;
  end if;
  return new;
end;
$$;

drop trigger if exists challenge_checkin_comments_notify
  on public.challenge_checkin_comments;
create trigger challenge_checkin_comments_notify
  after insert on public.challenge_checkin_comments
  for each row execute function public.notify_challenge_cheer_comment();

revoke execute on function public.notify_challenge_cheer_comment()
  from public, anon, authenticated;

-- ------------------------------------------------------------------
-- Reporting + admin dashboard connection
-- ------------------------------------------------------------------
alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports add constraint reports_target_type_check
  check (target_type in (
    'post', 'comment', 'profile', 'community',
    'challenge', 'challenge_checkin', 'challenge_checkin_comment',
    'message'
  ));

drop policy if exists "admin read challenge cheer comments"
  on public.challenge_checkin_comments;
create policy "admin read challenge cheer comments"
  on public.challenge_checkin_comments
  for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "admin delete challenge cheer comments"
  on public.challenge_checkin_comments;
create policy "admin delete challenge cheer comments"
  on public.challenge_checkin_comments
  for delete
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
