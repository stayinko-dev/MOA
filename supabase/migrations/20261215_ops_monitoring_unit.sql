-- Ops monitoring unit: client error collection for the admin dashboard.
--
-- NOT applied yet: apply manually in the Supabase SQL editor (project
-- moa-development) after this PR is merged. Until then the client
-- reporter fails silently and the Operations tab reads "preparing".
--
-- Design notes:
--   * Anyone (anon or signed in) may INSERT a scrubbed error row so
--     crashes on the login screen are captured too. Payloads are
--     scrubbed client-side (emails, tokens, phone-like numbers, URL
--     query strings) and length-capped again here.
--   * Only admins can SELECT. There is no update/delete policy, so
--     rows are append-only from the client; prune old rows in SQL.
--   * kind='server' is reserved for future Edge Functions writing
--     server errors into the same table (service role bypasses RLS).
--
-- Idempotent: safe to run more than once.

create extension if not exists pgcrypto;

create table if not exists public.client_errors (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('error', 'unhandledrejection', 'render', 'server')),
  message text not null check (char_length(message) <= 2000),
  stack text check (stack is null or char_length(stack) <= 4000),
  route text not null default '' check (char_length(route) <= 200),
  app_version text not null default 'dev' check (char_length(app_version) <= 100),
  user_agent text not null default '' check (char_length(user_agent) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists client_errors_created_idx
  on public.client_errors (created_at desc);

alter table public.client_errors enable row level security;

drop policy if exists "anyone reports client errors" on public.client_errors;
create policy "anyone reports client errors" on public.client_errors
  for insert to anon, authenticated
  with check (kind <> 'server');

drop policy if exists "admin read client errors" on public.client_errors;
create policy "admin read client errors" on public.client_errors
  for select to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
