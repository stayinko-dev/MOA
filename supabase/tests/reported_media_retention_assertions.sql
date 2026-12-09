\set ON_ERROR_STOP on

begin;
insert into public.reports (content_snapshot) values (
  '{
    "post":{"body":"reported text"},
    "media":[{"storage_path":"11111111-1111-4111-8111-111111111111/posts/reported.webp"}],
    "profile":{"avatar_path":"11111111-1111-4111-8111-111111111111/profile/avatar.webp"},
    "community":{"cover_path":"11111111-1111-4111-8111-111111111111/community/cover.webp"}
  }'::jsonb
);

insert into storage.objects (bucket_id, name) values
  ('moa-media', '11111111-1111-4111-8111-111111111111/posts/reported.webp'),
  ('moa-media', '11111111-1111-4111-8111-111111111111/profile/avatar.webp'),
  ('moa-media', '11111111-1111-4111-8111-111111111111/community/cover.webp'),
  ('moa-media', '11111111-1111-4111-8111-111111111111/posts/unreported.webp'),
  ('moa-media', '22222222-2222-4222-8222-222222222222/posts/other-owner.webp'),
  ('other-bucket', '11111111-1111-4111-8111-111111111111/other/file.webp');

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

delete from storage.objects
 where name in (
  '11111111-1111-4111-8111-111111111111/posts/reported.webp',
  '11111111-1111-4111-8111-111111111111/profile/avatar.webp',
  '11111111-1111-4111-8111-111111111111/community/cover.webp'
 );
delete from storage.objects where name = '11111111-1111-4111-8111-111111111111/posts/unreported.webp';
delete from storage.objects where name = '22222222-2222-4222-8222-222222222222/posts/other-owner.webp';
delete from storage.objects where bucket_id = 'other-bucket';

reset role;
do $$ begin
  if not exists (select 1 from storage.objects where name = '11111111-1111-4111-8111-111111111111/posts/reported.webp') then
    raise exception 'Reported post media was deleted';
  end if;
  if not exists (select 1 from storage.objects where name = '11111111-1111-4111-8111-111111111111/profile/avatar.webp') then
    raise exception 'Reported profile media was deleted';
  end if;
  if not exists (select 1 from storage.objects where name = '11111111-1111-4111-8111-111111111111/community/cover.webp') then
    raise exception 'Reported community media was deleted';
  end if;
  if exists (select 1 from storage.objects where name = '11111111-1111-4111-8111-111111111111/posts/unreported.webp') then
    raise exception 'Owner could not delete unreported media';
  end if;
  if not exists (select 1 from storage.objects where name = '22222222-2222-4222-8222-222222222222/posts/other-owner.webp') then
    raise exception 'Owner deleted another member media';
  end if;
  if exists (select 1 from storage.objects where bucket_id = 'other-bucket') then
    raise exception 'MOA evidence guard changed another bucket behavior';
  end if;
end $$;
rollback;
