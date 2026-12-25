-- Room feature ON/OFF expansion (2026-12-25).
-- One jsonb flag set keeps the logic simple for a non-developer owner:
-- board/chat/products/reservation mirror the existing boolean columns,
-- the rest are menu switches. Records stay when a menu is turned off.
-- Idempotent: safe to re-run.

alter table public.communities
  add column if not exists feature_flags jsonb not null default '{}'::jsonb,
  add column if not exists accent_color text not null default '#c9a45c';

do $$
begin
  if not exists (select 1 from pg_constraint
    where conname = 'communities_feature_flags_object'
      and conrelid = 'public.communities'::regclass) then
    alter table public.communities
      add constraint communities_feature_flags_object
      check (jsonb_typeof(feature_flags) = 'object');
  end if;
  if not exists (select 1 from pg_constraint
    where conname = 'communities_accent_color_format'
      and conrelid = 'public.communities'::regclass) then
    alter table public.communities
      add constraint communities_accent_color_format
      check (accent_color ~ '^#[0-9a-fA-F]{6}$');
  end if;
end $$;

-- Integrated feed connection: public-room board posts are readable so
-- public content can surface and bring in new members. Private rooms
-- stay member-only, and hidden posts stay hidden.
drop policy if exists "community posts member read" on public.community_posts;
create policy "community posts member read" on public.community_posts
  for select using (
    exists (select 1 from public.communities c
      where c.id = community_id and c.board_enabled
        and (c.visibility = 'public'
          or public.is_active_community_member(community_id)))
    and (hidden_at is null or auth.uid() = user_id
      or public.is_community_manager(community_id))
  );

-- Verification: every value must read true.
select
  exists (select 1 from information_schema.columns
    where table_schema='public' and table_name='communities'
      and column_name='feature_flags') as feature_flags_column,
  exists (select 1 from information_schema.columns
    where table_schema='public' and table_name='communities'
      and column_name='accent_color') as accent_color_column,
  exists (select 1 from pg_policies
    where schemaname='public' and tablename='community_posts'
      and policyname='community posts member read') as public_room_read_policy;
