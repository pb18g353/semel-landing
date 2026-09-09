begin;

alter function public.check_database_contracts() rename to check_database_contracts_before_joined_campaign;
revoke all on function public.check_database_contracts_before_joined_campaign() from public, anon, authenticated;
grant execute on function public.check_database_contracts_before_joined_campaign() to service_role;

create or replace function public.check_database_contracts()
returns jsonb
language sql
security definer
set search_path = public, cron, vault, pg_temp
as $$
  select public.check_database_contracts_before_joined_campaign() || jsonb_build_object(
    'sponsor_finish_slot_assignment',
      pg_get_functiondef(to_regprocedure(
        'public.finish_slot(uuid,text,text,text,double precision,double precision)'
      )) like '%joined_campaign_id is not null%'
  );
$$;

revoke all on function public.check_database_contracts() from public, anon, authenticated;
grant execute on function public.check_database_contracts() to service_role;

commit;