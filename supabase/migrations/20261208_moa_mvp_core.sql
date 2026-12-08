-- MOA MVP foundation: profiles, feed, relationships, and topic communities.
-- Apply only to the dedicated development project first.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  display_name text not null default '',
  avatar_path text,
  bio text not null default '',
  country_code text,
  city text,
  language text not null default 'en' check (language in ('en', 'ko')),
  interests text[] not null default '{}',
  visibility text not null default 'public' check (visibility in ('public', 'followers', 'private')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (char_length(username) between 3 and 30),
  check (username ~ '^[a-zA-Z0-9_.]+$'),
  check (cardinality(interests) <= 10)
);
create unique index if not exists profiles_username_lower_unique on public.profiles (lower(username));

create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followed_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('pending', 'active')),
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);

create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '',
  language text not null default 'en' check (language in ('en', 'ko')),
  visibility text not null default 'public' check (visibility in ('public', 'followers', 'private')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (char_length(body) <= 5000)
);

create table if not exists public.post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null unique,
  media_type text not null check (media_type in ('image', 'video')),
  position smallint not null default 0 check (position between 0 and 9),
  created_at timestamptz not null default now(),
  unique (post_id, position)
);

create table if not exists public.post_topics (
  post_id uuid not null references public.posts(id) on delete cascade,
  topic text not null check (char_length(topic) between 1 and 60),
  primary key (post_id, topic)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.saved_posts (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.reposts (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '',
  created_at timestamptz not null default now(),
  unique (post_id, user_id),
  check (char_length(body) <= 1000)
);

create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  description text not null default '',
  topic text not null check (char_length(topic) between 1 and 60),
  cover_path text,
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  join_policy text not null default 'open' check (join_policy in ('open', 'approval', 'invite')),
  max_members integer check (max_members is null or max_members > 0),
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.community_members (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('host', 'moderator', 'member')),
  status text not null default 'pending' check (status in ('pending', 'active', 'rejected')),
  created_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);

create table if not exists public.community_events (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 100),
  starts_at timestamptz not null,
  timezone text not null,
  location text,
  capacity integer check (capacity is null or capacity > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.event_rsvps (
  event_id uuid not null references public.community_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'going' check (status in ('going', 'cancelled', 'waitlisted')),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'profile', 'community')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 2 and 1000),
  content_snapshot jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

create index if not exists posts_created_idx on public.posts (created_at desc);
create index if not exists posts_user_created_idx on public.posts (user_id, created_at desc);
create index if not exists comments_post_created_idx on public.comments (post_id, created_at);
create index if not exists follows_followed_idx on public.follows (followed_id, status);
create index if not exists communities_topic_idx on public.communities (topic, status);
create index if not exists community_events_start_idx on public.community_events (starts_at);

create or replace function public.is_active_community_member(target_community uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.community_members m where m.community_id = target_community and m.user_id = auth.uid() and m.status = 'active') $$;

create or replace function public.is_community_manager(target_community uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.community_members m where m.community_id = target_community and m.user_id = auth.uid() and m.status = 'active' and m.role in ('host', 'moderator')) $$;

create or replace function public.handle_new_moa_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username, display_name)
  values (new.id,
    coalesce(nullif(new.raw_user_meta_data->>'username', ''), 'member_' || left(new.id::text, 8)),
    coalesce(new.raw_user_meta_data->>'display_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function public.add_community_host()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.community_members (community_id, user_id, role, status)
  values (new.id, new.created_by, 'host', 'active')
  on conflict (community_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_moa on auth.users;
create trigger on_auth_user_created_moa after insert on auth.users for each row execute function public.handle_new_moa_user();
drop trigger if exists on_community_created_moa on public.communities;
create trigger on_community_created_moa after insert on public.communities for each row execute function public.add_community_host();

do $$ declare t text; begin
  foreach t in array array['profiles','follows','blocks','posts','post_media','post_topics','comments','likes','saved_posts','reposts','communities','community_members','community_posts','community_events','event_rsvps','reports'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Profiles are publicly readable only when the owner chose public visibility.
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select using (
  id = auth.uid() or
  (visibility = 'public' and not exists (select 1 from public.blocks b where (b.blocker_id = auth.uid() and b.blocked_id = id) or (b.blocker_id = id and b.blocked_id = auth.uid()))) or
  (visibility = 'followers' and exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followed_id = id and f.status = 'active'))
);
drop policy if exists "profile owner update" on public.profiles;
create policy "profile owner update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "follows read" on public.follows;
create policy "follows read" on public.follows for select using (auth.uid() = follower_id or auth.uid() = followed_id);
drop policy if exists "follow as self" on public.follows;
create policy "follow as self" on public.follows for insert with check (
  auth.uid() = follower_id and exists (
    select 1 from public.profiles p where p.id = followed_id and
    ((p.visibility <> 'private' and status = 'active') or (p.visibility = 'private' and status = 'pending'))
  )
);
drop policy if exists "unfollow as self" on public.follows;
create policy "unfollow as self" on public.follows for delete using (auth.uid() = follower_id);
drop policy if exists "blocks private to blocker" on public.blocks;
create policy "blocks private to blocker" on public.blocks for all using (auth.uid() = blocker_id) with check (auth.uid() = blocker_id);

drop policy if exists "posts visible" on public.posts;
create policy "posts visible" on public.posts for select using (
  not exists (select 1 from public.blocks b where (b.blocker_id = auth.uid() and b.blocked_id = user_id) or (b.blocker_id = user_id and b.blocked_id = auth.uid())) and
  (visibility = 'public' or auth.uid() = user_id or (visibility = 'followers' and exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followed_id = user_id and f.status = 'active')))
);
drop policy if exists "post owner insert" on public.posts;
create policy "post owner insert" on public.posts for insert with check (auth.uid() = user_id);
drop policy if exists "post owner update" on public.posts;
create policy "post owner update" on public.posts for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "post owner delete" on public.posts;
create policy "post owner delete" on public.posts for delete using (auth.uid() = user_id);

drop policy if exists "post media visible" on public.post_media;
create policy "post media visible" on public.post_media for select using (exists (select 1 from public.posts p where p.id = post_id));
drop policy if exists "post media owner insert" on public.post_media;
create policy "post media owner insert" on public.post_media for insert with check (auth.uid() = user_id and exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid()));
drop policy if exists "post media owner update" on public.post_media;
create policy "post media owner update" on public.post_media for update using (auth.uid() = user_id and exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid())) with check (auth.uid() = user_id and exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid()));
drop policy if exists "post media owner delete" on public.post_media;
create policy "post media owner delete" on public.post_media for delete using (auth.uid() = user_id and exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid()));

drop policy if exists "post topics visible" on public.post_topics;
create policy "post topics visible" on public.post_topics for select using (exists (select 1 from public.posts p where p.id = post_id));
drop policy if exists "post topics owner write" on public.post_topics;
create policy "post topics owner write" on public.post_topics for all using (exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid())) with check (exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid()));

drop policy if exists "comments visible" on public.comments;
create policy "comments visible" on public.comments for select using (exists (select 1 from public.posts p where p.id = post_id));
drop policy if exists "comment insert self" on public.comments;
create policy "comment insert self" on public.comments for insert with check (auth.uid() = user_id and exists (select 1 from public.posts p where p.id = post_id));
drop policy if exists "comment owner update" on public.comments;
create policy "comment owner update" on public.comments for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "comment owner delete" on public.comments;
create policy "comment owner delete" on public.comments for delete using (auth.uid() = user_id);

drop policy if exists "likes visible" on public.likes;
create policy "likes visible" on public.likes for select using (exists (select 1 from public.posts p where p.id = post_id));
drop policy if exists "like as self" on public.likes;
create policy "like as self" on public.likes for insert with check (auth.uid() = user_id and exists (select 1 from public.posts p where p.id = post_id));
drop policy if exists "unlike as self" on public.likes;
create policy "unlike as self" on public.likes for delete using (auth.uid() = user_id);

drop policy if exists "saved posts private" on public.saved_posts;
create policy "saved posts private" on public.saved_posts for all using (auth.uid() = user_id) with check (auth.uid() = user_id and exists (select 1 from public.posts p where p.id = post_id));
drop policy if exists "reposts visible" on public.reposts;
create policy "reposts visible" on public.reposts for select using (exists (select 1 from public.posts p where p.id = post_id));
drop policy if exists "repost as self" on public.reposts;
create policy "repost as self" on public.reposts for insert with check (auth.uid() = user_id and exists (select 1 from public.posts p where p.id = post_id));
drop policy if exists "repost owner delete" on public.reposts;
create policy "repost owner delete" on public.reposts for delete using (auth.uid() = user_id);

create or replace function public.is_active_community_member(target_community uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.community_members m where m.community_id = target_community and m.user_id = auth.uid() and m.status = 'active') $$;
create or replace function public.is_community_manager(target_community uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.community_members m where m.community_id = target_community and m.user_id = auth.uid() and m.status = 'active' and m.role in ('host', 'moderator')) $$;

drop policy if exists "communities public or member" on public.communities;
create policy "communities public or member" on public.communities for select using (visibility = 'public' or public.is_active_community_member(id));
drop policy if exists "community create self" on public.communities;
create policy "community create self" on public.communities for insert with check (auth.uid() = created_by);
drop policy if exists "community manager update" on public.communities;
create policy "community manager update" on public.communities for update using (public.is_community_manager(id)) with check (public.is_community_manager(id));
drop policy if exists "community manager delete" on public.communities;
create policy "community manager delete" on public.communities for delete using (public.is_community_manager(id));

drop policy if exists "community members visible" on public.community_members;
create policy "community members visible" on public.community_members for select using (auth.uid() = user_id or public.is_active_community_member(community_id));
drop policy if exists "request community membership" on public.community_members;
create policy "request community membership" on public.community_members for insert with check (
  auth.uid() = user_id and role = 'member' and exists (
    select 1 from public.communities c where c.id = community_id and c.status = 'active' and
    ((c.join_policy = 'open' and status = 'active') or (c.join_policy = 'approval' and status = 'pending'))
  )
);
drop policy if exists "community manager updates membership" on public.community_members;
create policy "community manager updates membership" on public.community_members for update using (public.is_community_manager(community_id)) with check (public.is_community_manager(community_id));
drop policy if exists "leave community or manager remove" on public.community_members;
create policy "leave community or manager remove" on public.community_members for delete using (auth.uid() = user_id or public.is_community_manager(community_id));

drop policy if exists "community posts member read" on public.community_posts;
create policy "community posts member read" on public.community_posts for select using (public.is_active_community_member(community_id));
drop policy if exists "community posts member create" on public.community_posts;
create policy "community posts member create" on public.community_posts for insert with check (auth.uid() = user_id and public.is_active_community_member(community_id));
drop policy if exists "community posts owner or manager update" on public.community_posts;
create policy "community posts owner or manager update" on public.community_posts for update using (auth.uid() = user_id or public.is_community_manager(community_id)) with check (auth.uid() = user_id or public.is_community_manager(community_id));
drop policy if exists "community posts owner or manager delete" on public.community_posts;
create policy "community posts owner or manager delete" on public.community_posts for delete using (auth.uid() = user_id or public.is_community_manager(community_id));

drop policy if exists "community events member read" on public.community_events;
create policy "community events member read" on public.community_events for select using (public.is_active_community_member(community_id));
drop policy if exists "community events manager write" on public.community_events;
create policy "community events manager write" on public.community_events for all using (public.is_community_manager(community_id)) with check (public.is_community_manager(community_id) and auth.uid() = created_by);
drop policy if exists "event rsvps member read" on public.event_rsvps;
create policy "event rsvps member read" on public.event_rsvps for select using (exists (select 1 from public.community_events e where e.id = event_id and public.is_active_community_member(e.community_id)));
drop policy if exists "rsvp self write" on public.event_rsvps;
create policy "rsvp self write" on public.event_rsvps for all using (auth.uid() = user_id) with check (auth.uid() = user_id and exists (select 1 from public.community_events e where e.id = event_id and public.is_active_community_member(e.community_id)));

drop policy if exists "report as self" on public.reports;
create policy "report as self" on public.reports for insert with check (auth.uid() = reporter_id);
drop policy if exists "reporter read own" on public.reports;
create policy "reporter read own" on public.reports for select using (auth.uid() = reporter_id);
drop policy if exists "admin read reports" on public.reports;
create policy "admin read reports" on public.reports for select using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');


