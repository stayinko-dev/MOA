create schema if not exists auth;
create schema if not exists storage;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin;
  end if;
end $$;

create or replace function auth.uid()
returns uuid
language sql
stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

create or replace function storage.foldername(object_name text)
returns text[]
language sql
immutable
as $$ select string_to_array(object_name, '/') $$;
grant usage on schema auth, storage to authenticated;
grant execute on function auth.uid() to authenticated;
grant execute on function storage.foldername(text) to authenticated;

create table public.profiles (
  id uuid primary key default gen_random_uuid()
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  content_snapshot jsonb not null
);

create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null,
  name text not null unique
);
alter table storage.objects enable row level security;
grant select, delete on storage.objects to authenticated;

-- This deliberately broad policy represents an accidental permissive rule.
-- The migration's restrictive guard must still prevent evidence deletion.
create policy fixture_overbroad_delete on storage.objects
  for delete to authenticated using (true);
create policy fixture_select_own_folder on storage.objects
  for select to authenticated
  using ((storage.foldername(name))[1] = auth.uid()::text);
