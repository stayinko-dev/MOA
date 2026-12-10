\set ON_ERROR_STOP on

create schema if not exists auth;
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
grant usage on schema auth, public to authenticated;
grant execute on function auth.uid() to authenticated;

create table public.profiles (
  id uuid primary key,
  username text not null,
  display_name text not null default '',
  visibility text not null check (visibility in ('public', 'followers', 'private'))
);
create table public.follows (
  follower_id uuid not null,
  followed_id uuid not null,
  status text not null check (status in ('pending', 'active')),
  primary key (follower_id, followed_id)
);
create table public.blocks (
  blocker_id uuid not null,
  blocked_id uuid not null,
  primary key (blocker_id, blocked_id)
);
create table public.posts (
  id uuid primary key,
  user_id uuid not null,
  visibility text not null check (visibility in ('public', 'followers', 'private'))
);

alter table public.profiles enable row level security;
alter table public.follows enable row level security;
alter table public.blocks enable row level security;
alter table public.posts enable row level security;
grant select, update on public.profiles to authenticated;
grant select on public.posts to authenticated;
grant select, insert, delete on public.follows to authenticated;
grant select, insert, delete on public.blocks to authenticated;

create policy "profiles read" on public.profiles for select using (
  id = auth.uid() or
  (visibility = 'public' and not exists (
    select 1 from public.blocks b where (b.blocker_id = auth.uid() and b.blocked_id = id) or (b.blocker_id = id and b.blocked_id = auth.uid())
  )) or
  (visibility = 'followers' and exists (
    select 1 from public.follows f where f.follower_id = auth.uid() and f.followed_id = id and f.status = 'active'
  ))
);
create policy "posts visible" on public.posts for select using (
  not exists (
    select 1 from public.blocks b where (b.blocker_id = auth.uid() and b.blocked_id = user_id) or (b.blocker_id = user_id and b.blocked_id = auth.uid())
  ) and (visibility = 'public' or auth.uid() = user_id or (visibility = 'followers' and exists (
    select 1 from public.follows f where f.follower_id = auth.uid() and f.followed_id = user_id and f.status = 'active'
  )))
);
create policy "profile owner update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "follows read" on public.follows for select using (auth.uid() = follower_id or auth.uid() = followed_id);
create policy "follow as self" on public.follows for insert with check (auth.uid() = follower_id);
create policy "unfollow as self" on public.follows for delete using (auth.uid() = follower_id);
create policy "blocks private to blocker" on public.blocks for all using (auth.uid() = blocker_id) with check (auth.uid() = blocker_id);

-- Simulate a pre-existing blocked pair that still has an active follower edge.
insert into public.profiles (id, username, display_name, visibility) values
  ('11111111-1111-4111-8111-111111111111', 'viewer_one', 'Viewer One', 'public'),
  ('22222222-2222-4222-8222-222222222222', 'target_member', 'Target Member', 'followers'),
  ('33333333-3333-4333-8333-333333333333', 'viewer_two', 'Viewer Two', 'public');
insert into public.follows (follower_id, followed_id, status) values
  ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'active'),
  ('33333333-3333-4333-8333-333333333333', '22222222-2222-4222-8222-222222222222', 'active');
insert into public.blocks (blocker_id, blocked_id)
values ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222');
insert into public.posts (id, user_id, visibility) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'public'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'followers');

