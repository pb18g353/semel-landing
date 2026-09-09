begin;

create extension if not exists btree_gist with schema extensions;

alter table public.sponsor_campaigns
  add constraint sponsor_campaigns_no_published_overlap
  exclude using gist (
    location_key with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status = 'published');

alter function public.check_database_contracts() rename to check_database_contracts_before_sponsor_overlap;
revoke all on function public.check_database_contracts_before_sponsor_overlap() from public, anon, authenticated;
grant execute on function public.check_database_contracts_before_sponsor_overlap() to service_role;

create or replace function public.check_database_contracts()
returns jsonb
language sql
security definer
set search_path = public, cron, vault, pg_temp
as $$
  select public.check_database_contracts_before_sponsor_overlap() || jsonb_build_object(
    'sponsor_campaign_overlap_blocked',
      exists (
        select 1 from pg_constraint
        where conrelid = 'public.sponsor_campaigns'::regclass
          and conname = 'sponsor_campaigns_no_published_overlap'
          and contype = 'x'
      )
  );
$$;

revoke all on function public.check_database_contracts() from public, anon, authenticated;
grant execute on function public.check_database_contracts() to service_role;

commit;