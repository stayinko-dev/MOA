-- Notifications unit: bundling/filtering is client-side; this migration
-- only splits the grouped social preference into likes/comments and
-- keeps the category gate exact for every notification type.
--
-- NOT applied yet: apply manually in the Supabase SQL editor (project
-- moa-development) after this PR is merged. Until then:
--   * bundling, category filters, and unread-only already work on the
--     loaded rows; likes/comments switches filter the list and badge
--     exactly on the client, and the legacy social_enabled column is
--     kept in sync (on when either switch is on) so rows are still
--     created for the enabled kind;
--   * admin unread / 7-day / preference-row counts already read from
--     the existing tables (full coverage needs the admin read policy
--     in 20261214_activities_unit.sql).
--
-- Admin connection: aggregate counts only. Notification bodies and
-- per-member preferences are never browsed in the dashboard.
--
-- Idempotent: safe to run more than once.

-- ------------------------------------------------------------------
-- Split social preference into likes / comments
-- ------------------------------------------------------------------
alter table public.notification_preferences
  add column if not exists likes_enabled boolean;
alter table public.notification_preferences
  add column if not exists comments_enabled boolean;

-- Seed both switches from the legacy grouped value once.
update public.notification_preferences
set likes_enabled = coalesce(likes_enabled, social_enabled),
    comments_enabled = coalesce(comments_enabled, social_enabled)
where likes_enabled is null or comments_enabled is null;

alter table public.notification_preferences
  alter column likes_enabled set default true;
alter table public.notification_preferences
  alter column comments_enabled set default true;
alter table public.notification_preferences
  alter column likes_enabled set not null;
alter table public.notification_preferences
  alter column comments_enabled set not null;

-- ------------------------------------------------------------------
-- Category gate: exact per type, including the newer meetup/challenge
-- announcement types (they previously fell into the challenges else
-- branch only by accident for challenge_*, and meetup types were
-- already listed in the host-tools redefinition).
-- ------------------------------------------------------------------
create or replace function public.notification_category_enabled(
  recipient uuid, notification_type text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select case
      when notification_type = 'like' then p.likes_enabled
      when notification_type = 'comment' then p.comments_enabled
      when notification_type = 'follow' then p.follows_enabled
      when notification_type in (
        'rsvp', 'community_approved', 'community_rejected',
        'meetup_announcement', 'waitlist_promoted', 'meetup_rescheduled'
      ) then p.meetups_enabled
      when notification_type in (
        'meetup_reminder', 'challenge_reminder', 'review_request'
      ) then p.reminders_enabled
      else p.challenges_enabled
    end
    from public.notification_preferences p
    where p.user_id = recipient
  ), true);
$$;

revoke execute on function public.notification_category_enabled(uuid, text)
  from public, anon, authenticated;
