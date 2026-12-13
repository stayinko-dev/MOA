-- MOA Shorts video support. Idempotent; safe to run more than once.
-- Apply manually in the Supabase SQL Editor after merging the Shorts PR.
--
-- post_media.media_type already allows 'video' in the core schema
-- (20261208_moa_mvp_core.sql), so no table change is strictly required.
-- This migration only guarantees that state on the live project and makes
-- sure the private moa-media bucket accepts video uploads (it may have
-- been created image-only for photo posts). Existing bucket settings are
-- widened, never narrowed: mime types are unioned and the size limit is
-- only raised. Storage object policies are untouched.

-- 1. Guarantee the post_media media_type check allows 'video'.
do $$
declare
  constraint_name text;
  has_video_check boolean;
begin
  select exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public' and t.relname = 'post_media'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%media_type%'
      and pg_get_constraintdef(c.oid) ilike '%video%'
  ) into has_video_check;

  if not has_video_check then
    for constraint_name in
      select c.conname
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
      where n.nspname = 'public' and t.relname = 'post_media'
        and c.contype = 'c'
        and pg_get_constraintdef(c.oid) ilike '%media_type%'
    loop
      execute format('alter table public.post_media drop constraint %I', constraint_name);
    end loop;
    alter table public.post_media
      add constraint post_media_media_type_check
      check (media_type in ('image', 'video'));
  end if;
end $$;

-- 2. Ensure the moa-media bucket exists and accepts Shorts videos
--    (mp4/webm/mov, up to the client's 50 MB limit) alongside images.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'moa-media', 'moa-media', false, 52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif',
        'video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do update set
  allowed_mime_types = case
    when storage.buckets.allowed_mime_types is null then null
    else (
      select array_agg(distinct mime)
      from unnest(
        storage.buckets.allowed_mime_types
        || array['video/mp4', 'video/webm', 'video/quicktime']
      ) as mime
    )
  end,
  file_size_limit = case
    when storage.buckets.file_size_limit is null then null
    when storage.buckets.file_size_limit < 52428800 then 52428800
    else storage.buckets.file_size_limit
  end;
