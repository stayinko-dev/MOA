-- Room spec (final development document, 2026-12-25).
-- Rooms reuse communities. The host picks features: board and/or chat,
-- plus optional service intro + inquiries for business rooms.
-- Turning a feature off hides its menu and blocks reads/writes in RLS;
-- records stay and come back when it is turned on again.
-- Idempotent: safe to re-run.

alter table public.communities
  add column if not exists board_enabled boolean not null default true,
  add column if not exists chat_enabled boolean not null default true,
  add column if not exists service_enabled boolean not null default false,
  add column if not exists inquiry_enabled boolean not null default false;

do $$
begin
  if not exists (select 1 from pg_constraint
    where conname = 'communities_room_feature_check'
      and conrelid = 'public.communities'::regclass) then
    alter table public.communities
      add constraint communities_room_feature_check
      check (board_enabled or chat_enabled);
  end if;
end $$;

alter table public.community_posts
  add column if not exists hidden_at timestamptz;

-- Board gate + hidden posts (author and managers still see hidden).
drop policy if exists "community posts member read" on public.community_posts;
create policy "community posts member read" on public.community_posts
  for select using (
    public.is_active_community_member(community_id)
    and exists (select 1 from public.communities c
      where c.id = community_id and c.board_enabled)
    and (hidden_at is null or auth.uid() = user_id
      or public.is_community_manager(community_id))
  );

drop policy if exists "community posts member create" on public.community_posts;
create policy "community posts member create" on public.community_posts
  for insert with check (
    auth.uid() = user_id
    and not public.is_suspended(auth.uid())
    and public.is_active_community_member(community_id)
    and exists (select 1 from public.communities c
      where c.id = community_id and c.board_enabled)
    and (kind = 'post' or public.is_community_manager(community_id))
  );

-- Chat gate: community conversations follow chat_enabled.
drop policy if exists "messages participant read" on public.messages;
create policy "messages participant read" on public.messages
  for select using (
    public.is_conversation_participant(conversation_id)
    and exists (select 1 from public.conversations cv
      left join public.communities c on c.id = cv.community_id
      where cv.id = conversation_id
        and (cv.community_id is null or c.chat_enabled))
  );

drop policy if exists "messages participant send" on public.messages;
create policy "messages participant send" on public.messages
  for insert with check (
    auth.uid() = sender_id
    and not public.is_suspended(auth.uid())
    and public.is_conversation_participant(conversation_id)
    and exists (
      select 1 from public.conversations cv
      left join public.communities c on c.id = cv.community_id
      where cv.id = conversation_id
        and (cv.community_id is null or c.chat_enabled)
        and (
          (cv.kind = 'community' and public.is_active_community_member(cv.community_id))
          or (cv.kind = 'direct' and not exists (
            select 1 from public.conversation_participants pp
            where pp.conversation_id = cv.id
              and pp.user_id <> auth.uid()
              and public.is_blocked_pair(auth.uid(), pp.user_id)
          ))
        )
    )
  );

-- Business room inquiries. Status flow:
-- received -> reviewing -> quote_sent -> reservation_requested
-- -> confirmed -> completed (cancelled / rejected end it early).
create table if not exists public.room_inquiries (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  requester_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 2 and 2000),
  starts_on date,
  ends_on date,
  status text not null default 'received' check (status in (
    'received','reviewing','quote_sent','reservation_requested',
    'confirmed','completed','cancelled','rejected')),
  quote_amount integer check (quote_amount is null or quote_amount >= 0),
  reply text not null default '' check (char_length(reply) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
create index if not exists room_inquiries_community_idx
  on public.room_inquiries (community_id, created_at desc);
alter table public.room_inquiries enable row level security;

drop policy if exists "room inquiries involved read" on public.room_inquiries;
create policy "room inquiries involved read" on public.room_inquiries
  for select using (
    auth.uid() = requester_id
    or public.is_community_manager(community_id)
  );

drop policy if exists "room inquiries requester create" on public.room_inquiries;
create policy "room inquiries requester create" on public.room_inquiries
  for insert with check (
    auth.uid() = requester_id
    and not public.is_suspended(auth.uid())
    and exists (select 1 from public.communities c
      where c.id = community_id and c.inquiry_enabled
        and c.status = 'active')
  );

drop policy if exists "room inquiries manager update" on public.room_inquiries;
create policy "room inquiries manager update" on public.room_inquiries
  for update using (public.is_community_manager(community_id))
  with check (public.is_community_manager(community_id));

drop policy if exists "room inquiries requester cancel" on public.room_inquiries;
create policy "room inquiries requester cancel" on public.room_inquiries
  for update using (
    auth.uid() = requester_id and status <> 'confirmed'
      and status <> 'completed')
  with check (auth.uid() = requester_id
    and status in ('cancelled','reservation_requested'));

drop policy if exists "admin read room inquiries" on public.room_inquiries;
create policy "admin read room inquiries" on public.room_inquiries
  for select using (
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin');

-- Verification: every value must read true.
select
  exists (select 1 from information_schema.columns
    where table_schema='public' and table_name='communities'
      and column_name='board_enabled') as board_enabled_column,
  exists (select 1 from information_schema.columns
    where table_schema='public' and table_name='communities'
      and column_name='chat_enabled') as chat_enabled_column,
  exists (select 1 from information_schema.columns
    where table_schema='public' and table_name='community_posts'
      and column_name='hidden_at') as hidden_at_column,
  to_regclass('public.room_inquiries') is not null as room_inquiries_table;
