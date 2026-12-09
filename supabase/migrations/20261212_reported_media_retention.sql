-- Retain original media referenced by safety reports, even after the source
-- post/profile/community is deleted. Apply to the dedicated development DB first.

create table if not exists public.moa_reported_media_evidence (
  storage_path text primary key,
  owner_id uuid not null,
  retained_at timestamptz not null default now()
);
alter table public.moa_reported_media_evidence enable row level security;
revoke all on table public.moa_reported_media_evidence from public, anon, authenticated;

create or replace function public.capture_moa_reported_media_evidence(snapshot jsonb)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  with recursive json_tree(value) as (
    select coalesce(snapshot, '{}'::jsonb)
    union all
    select child.value
      from json_tree node
      cross join lateral (
        select item.value
          from jsonb_array_elements(
            case when jsonb_typeof(node.value) = 'array' then node.value else '[]'::jsonb end
          ) as item(value)
        union all
        select property.value
          from jsonb_each(
            case when jsonb_typeof(node.value) = 'object' then node.value else '{}'::jsonb end
          ) as property(key, value)
      ) child
  ), evidence_paths as (
    select distinct property.value as storage_path
      from json_tree node
      cross join lateral jsonb_each_text(
        case when jsonb_typeof(node.value) = 'object' then node.value else '{}'::jsonb end
      ) as property(key, value)
     where property.key in ('storage_path', 'avatar_path', 'cover_path', 'cover_image_path', 'image_path', 'video_path')
       and property.value like '%/%'
       and split_part(property.value, '/', 1) ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  )
  insert into public.moa_reported_media_evidence (storage_path, owner_id)
  select storage_path, split_part(storage_path, '/', 1)::uuid
    from evidence_paths
  on conflict (storage_path) do nothing;
$$;
revoke all on function public.capture_moa_reported_media_evidence(jsonb) from public, anon, authenticated;

create or replace function public.capture_moa_reported_media_evidence_on_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.capture_moa_reported_media_evidence(new.content_snapshot);
  return new;
end;
$$;
revoke all on function public.capture_moa_reported_media_evidence_on_insert() from public, anon, authenticated;

drop trigger if exists moa_capture_reported_media_evidence on public.reports;
create trigger moa_capture_reported_media_evidence
  after insert on public.reports
  for each row execute function public.capture_moa_reported_media_evidence_on_insert();

-- Preserve media from reports submitted before this migration is installed.
select public.capture_moa_reported_media_evidence(r.content_snapshot)
  from public.reports r;

create or replace function public.moa_is_own_reported_media(requested_path text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and exists (
    select 1
      from public.moa_reported_media_evidence evidence
     where evidence.owner_id = auth.uid()
       and evidence.storage_path = requested_path
  );
$$;
revoke all on function public.moa_is_own_reported_media(text) from public, anon, authenticated;
grant execute on function public.moa_is_own_reported_media(text) to authenticated;

drop policy if exists "moa media delete own folder" on storage.objects;
create policy "moa media delete own folder" on storage.objects
for delete to authenticated
using (
  bucket_id = 'moa-media'
  and (storage.foldername(name))[1] = auth.uid()::text
  and not public.moa_is_own_reported_media(name)
);

-- A restrictive policy keeps another permissive DELETE policy from creating
-- a bypass on the evidence bucket. It does not change delete rules for buckets
-- outside MOA media.
drop policy if exists "moa reported media retention guard" on storage.objects;
create policy "moa reported media retention guard" on storage.objects
as restrictive for delete to authenticated
using (
  bucket_id <> 'moa-media'
  or (
    (storage.foldername(name))[1] = auth.uid()::text
    and not public.moa_is_own_reported_media(name)
  )
);
