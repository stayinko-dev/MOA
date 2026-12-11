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
grant usage on schema auth to authenticated;
grant execute on function auth.uid() to authenticated;

create table public.profiles (id uuid primary key);
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id),
  target_type text not null,
  target_id uuid not null,
  reason text not null,
  content_snapshot jsonb not null,
  created_at timestamptz not null default now()
);
grant select on public.reports to authenticated;

create function public.submit_moa_report(requested_type text, requested_id uuid, report_reason text)
returns uuid language plpgsql security definer set search_path = public
as $$
declare created uuid;
begin
  insert into public.reports (reporter_id, target_type, target_id, reason, content_snapshot)
  values (auth.uid(), requested_type, requested_id, btrim(report_reason), '{}'::jsonb)
  returning id into created;
  return created;
end;
$$;
grant execute on function public.submit_moa_report(text, uuid, text) to authenticated;

