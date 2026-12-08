-- Private storage for profile photos, post media, and community covers.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'moa-media',
  'moa-media',
  false,
  52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'video/mp4', 'video/quicktime', 'video/webm']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "moa media read visible content" on storage.objects;
create policy "moa media read visible content" on storage.objects
for select to authenticated
using (
  bucket_id = 'moa-media' and (
    exists (select 1 from public.post_media pm where pm.storage_path = name) or
    exists (select 1 from public.profiles p where p.avatar_path = name) or
    exists (select 1 from public.communities c where c.cover_path = name)
  )
);

drop policy if exists "moa media upload own folder" on storage.objects;
create policy "moa media upload own folder" on storage.objects
for insert to authenticated
with check (bucket_id = 'moa-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "moa media update own folder" on storage.objects;
create policy "moa media update own folder" on storage.objects
for update to authenticated
using (bucket_id = 'moa-media' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'moa-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "moa media delete own folder" on storage.objects;
create policy "moa media delete own folder" on storage.objects
for delete to authenticated
using (bucket_id = 'moa-media' and (storage.foldername(name))[1] = auth.uid()::text);

