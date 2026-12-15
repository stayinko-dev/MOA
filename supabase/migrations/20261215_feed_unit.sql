-- Feed unit: post pinning + hide / not-interested feedback.
--
-- NOT applied yet: apply manually in the Supabase SQL editor (project
-- moa-development) after this PR is merged. Until then:
--   * sort orders, hiding, not-interested down-weighting, and the
--     media viewer already work from the existing schema + device
--     storage;
--   * pinning shows "opens after the database update" and the feed
--     read falls back to the pre-pin select;
--   * feedback stays on the device and the admin feed counts read
--     "preparing" (null), never a fake zero.
--
-- Admin connection: aggregate counts only (hidden posts,
-- not-interested signals, pinned posts). Feedback rows are private
-- to their owner; admins never browse who hid what.
--
-- Idempotent: safe to run more than once.

create extension if not exists pgcrypto;

-- Profile pin (Instagram-style, max 3 per member).
alter table public.posts
  add column if not exists pinned_at timestamptz;

create index if not exists posts_pinned_idx
  on public.posts (user_id, pinned_at desc)
  where pinned_at is not null;

-- Enforce the cap against direct API writes too. Only the owner can
-- update a post at all ("post owner update" RLS), so this guard only
-- counts the author's own pins.
create or replace function public.guard_post_pin_limit()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.pinned_at is not null
     and (old.pinned_at is null or tg_op = 'INSERT') then
    if (select count(*) from public.posts
        where user_id = new.user_id
          and pinned_at is not null
          and id <> new.id) >= 3 then
      raise exception 'pin-limit';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists posts_guard_pin_limit on public.posts;
create trigger posts_guard_pin_limit
  before insert or update of pinned_at on public.posts
  for each row execute function public.guard_post_pin_limit();

-- Hide / not-interested signals. One row per signal: topic '' is the
-- post/author-level row, extra rows carry each muted topic.
create table if not exists public.post_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  kind text not null check (kind in ('hide', 'not_interested')),
  topic text not null default '',
  author_id uuid,
  created_at timestamptz not null default now(),
  unique (user_id, post_id, kind, topic)
);

create index if not exists post_feedback_user_idx
  on public.post_feedback (user_id, created_at desc);
create index if not exists post_feedback_kind_idx
  on public.post_feedback (kind, created_at desc);

alter table public.post_feedback enable row level security;

drop policy if exists "post feedback own" on public.post_feedback;
create policy "post feedback own" on public.post_feedback
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "admin read post feedback" on public.post_feedback;
create policy "admin read post feedback" on public.post_feedback
  for select using (
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
  );

-- Backfill nothing: existing posts start unpinned and feedback
-- starts empty; device copies merge in on the next feed load.
