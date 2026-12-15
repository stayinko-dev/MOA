-- Data export & account rights unit.
-- Records that a member downloaded their own data so the admin
-- dashboard can show export volume. The export file itself is built
-- in the browser from the member's own rows; nothing about its
-- contents is stored here. Idempotent: safe to re-run.

create table if not exists public.data_export_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  section_count integer not null default 0 check (section_count >= 0),
  row_count integer not null default 0 check (row_count >= 0),
  truncated boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists data_export_events_created_idx
  on public.data_export_events (created_at desc);
create index if not exists data_export_events_user_idx
  on public.data_export_events (user_id, created_at desc);

alter table public.data_export_events enable row level security;

-- A member records only their own export and reads only their own
-- history. Admins read totals for the dashboard; nobody updates or
-- deletes rows through the client.
drop policy if exists "data export insert own" on public.data_export_events;
create policy "data export insert own" on public.data_export_events
  for insert with check (auth.uid() = user_id);

drop policy if exists "data export read own" on public.data_export_events;
create policy "data export read own" on public.data_export_events
  for select using (auth.uid() = user_id);

drop policy if exists "admin read data exports" on public.data_export_events;
create policy "admin read data exports" on public.data_export_events
  for select using (
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
  );
