\set ON_ERROR_STOP on
begin;
insert into public.profiles (id) values ('11111111-1111-4111-8111-111111111111');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
do $$
declare first_id uuid; retry_id uuid; report_count bigint;
begin
  first_id := public.submit_moa_report(
    'post', '22222222-2222-4222-8222-222222222222', 'Unsafe content',
    '33333333-3333-4333-8333-333333333333'
  );
  retry_id := public.submit_moa_report(
    'post', '22222222-2222-4222-8222-222222222222', 'Unsafe content',
    '33333333-3333-4333-8333-333333333333'
  );
  if retry_id <> first_id then raise exception 'Exact retry returned a different report ID'; end if;
  begin
    perform public.submit_moa_report(
      'post', '44444444-4444-4444-8444-444444444444', 'Unsafe content',
      '33333333-3333-4333-8333-333333333333'
    );
    raise exception 'Reusing a request key with another target unexpectedly succeeded';
  exception when sqlstate '22023' then null;
  end;
  select count(*) into report_count from public.reports;
  if report_count <> 1 then raise exception 'Expected one stored report, found %', report_count; end if;
end;
$$;
reset role;
do $$ begin
  if has_function_privilege('anon', 'public.submit_moa_report(text,uuid,text,uuid)', 'EXECUTE') then
    raise exception 'Anonymous users can submit reports';
  end if;
  if not has_function_privilege('authenticated', 'public.submit_moa_report(text,uuid,text,uuid)', 'EXECUTE') then
    raise exception 'Authenticated users cannot submit reports';
  end if;
end $$;
rollback;
