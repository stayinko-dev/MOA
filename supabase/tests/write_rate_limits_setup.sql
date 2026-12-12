create schema if not exists auth;
create table auth.users (id uuid primary key);
insert into auth.users (id) values ('11111111-1111-4111-8111-111111111111');
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
end $$;

create or replace function auth.uid()
returns uuid language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to authenticated;
grant execute on function auth.uid() to authenticated;

create schema if not exists private;
create table public.posts (id uuid primary key, user_id uuid not null, created_at timestamptz not null default now());
create table public.comments (id uuid primary key, user_id uuid not null, created_at timestamptz not null default now());
create table public.community_posts (id uuid primary key, user_id uuid not null, created_at timestamptz not null default now());
create table public.communities (id uuid primary key, created_by uuid not null, created_at timestamptz not null default now());
create table public.community_events (id uuid primary key, created_by uuid not null, created_at timestamptz not null default now());
grant select, insert on public.posts, public.comments, public.community_posts, public.communities, public.community_events to authenticated;
