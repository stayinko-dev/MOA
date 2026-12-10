-- Keep the account-deletion evidence lookup scoped and indexed by owner.
-- Apply to moa-development before deploying the matching Edge Function change.
create index if not exists moa_reported_media_evidence_owner_id_idx
  on public.moa_reported_media_evidence (owner_id);

create or replace function public.moa_account_deletion_ready()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from information_schema.columns c
     where c.table_schema = 'public' and c.table_name = 'reports'
       and c.column_name = 'reporter_id' and c.is_nullable = 'YES'
  ) and exists (
    select 1 from pg_constraint c
     where c.conrelid = 'public.reports'::regclass
       and c.conname = 'reports_reporter_id_fkey'
       and c.contype = 'f' and c.confdeltype = 'n'
  ) and to_regclass('public.moa_reported_media_evidence') is not null
    and exists (
      select 1 from pg_indexes i
       where i.schemaname = 'public'
         and i.tablename = 'moa_reported_media_evidence'
         and i.indexname = 'moa_reported_media_evidence_owner_id_idx'
    );
$$;
revoke all on function public.moa_account_deletion_ready() from public, anon, authenticated;
grant execute on function public.moa_account_deletion_ready() to service_role;
