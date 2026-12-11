-- Prepared for moa-development review only. Do not apply to production.
-- A stable client request key lets the same report be retried after a lost response.
alter table public.reports add column if not exists request_key uuid;
create unique index if not exists reports_reporter_request_key_unique
  on public.reports (reporter_id, request_key)
  where request_key is not null;

alter function public.submit_moa_report(text, uuid, text)
  rename to submit_moa_report_once;
revoke all on function public.submit_moa_report_once(text, uuid, text) from public, anon, authenticated;

create function public.submit_moa_report(
  requested_type text,
  requested_id uuid,
  report_reason text,
  request_key uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  reporter uuid := auth.uid();
  existing public.reports%rowtype;
  created_report uuid;
begin
  if reporter is null then raise exception 'Sign in to report content.' using errcode = '42501'; end if;

  if request_key is not null then
    -- Match the original RPC's per-reporter lock. Retries serialize with both
    -- other retries and the original duplicate/rate-limit checks.
    perform pg_advisory_xact_lock(hashtextextended(reporter::text, 0));
    select r.* into existing from public.reports r
      where r.reporter_id = reporter and r.request_key = $4;
    if found then
      if existing.target_type is distinct from requested_type
        or existing.target_id is distinct from requested_id
        or existing.reason is distinct from btrim(requested_reason) then
        raise exception 'This request key was already used for a different report.' using errcode = '22023';
      end if;
      return existing.id;
    end if;
  end if;

  created_report := public.submit_moa_report_once(requested_type, requested_id, requested_reason);
  if request_key is not null then
    update public.reports set request_key = $4
      where id = created_report and reporter_id = reporter;
    if not found then raise exception 'The report could not be saved for retry.' using errcode = 'P0001'; end if;
  end if;
  return created_report;
end;
$$;

revoke all on function public.submit_moa_report(text, uuid, text, uuid) from public, anon;
grant execute on function public.submit_moa_report(text, uuid, text, uuid) to authenticated;
notify pgrst, 'reload schema';
