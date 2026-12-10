do $$ begin
  if not public.moa_account_deletion_ready() then
    raise exception 'Account deletion must be ready when owner-scoped evidence lookup prerequisites exist';
  end if;
  if not exists (
    select 1 from pg_indexes
     where schemaname = 'public'
       and tablename = 'moa_reported_media_evidence'
       and indexname = 'moa_reported_media_evidence_owner_id_idx'
       and indexdef ilike '%(owner_id)%'
  ) then
    raise exception 'Reported media evidence owner_id index is missing';
  end if;
  if not has_function_privilege('service_role', 'public.moa_account_deletion_ready()', 'EXECUTE') then
    raise exception 'service_role must be able to check account deletion readiness';
  end if;
  if has_function_privilege('authenticated', 'public.moa_account_deletion_ready()', 'EXECUTE') then
    raise exception 'Authenticated members must not execute the privileged readiness function';
  end if;
end $$;
