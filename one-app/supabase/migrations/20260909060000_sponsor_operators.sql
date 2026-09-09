begin;

create table public.sponsor_operators (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.sponsor_operators enable row level security;
revoke all on table public.sponsor_operators from public, anon, authenticated;

insert into public.sponsor_operators (user_id)
select id
from auth.users
where lower(email) = 'philippe.boillat@unibe.ch'
on conflict (user_id) do nothing;

alter function public.check_database_contracts() rename to check_database_contracts_before_sponsor_operators;
revoke all on function public.check_database_contracts_before_sponsor_operators() from public, anon, authenticated;
grant execute on function public.check_database_contracts_before_sponsor_operators() to service_role;

create or replace function public.check_database_contracts()
returns jsonb
language sql
security definer
set search_path = public, cron, vault, pg_temp
as $$
  select public.check_database_contracts_before_sponsor_operators() || jsonb_build_object(
    'sponsor_operators_private',
      to_regclass('public.sponsor_operators') is not null
      and (select relrowsecurity from pg_class where oid = 'public.sponsor_operators'::regclass)
      and not has_table_privilege('authenticated', 'public.sponsor_operators', 'select')
      and not has_table_privilege('authenticated', 'public.sponsor_operators', 'insert')
  );
$$;

revoke all on function public.check_database_contracts() from public, anon, authenticated;
grant execute on function public.check_database_contracts() to service_role;

commit;