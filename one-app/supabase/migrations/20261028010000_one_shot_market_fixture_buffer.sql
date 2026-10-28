begin;

create or replace function public.beta_seed_market(p_fixture_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(71024, 1);
  if coalesce(array_length(p_fixture_ids, 1), 0) <> 20
     or (select count(distinct id) from unnest(p_fixture_ids) as ids(id)) <> 20
     or not one_shot_private.beta_active() or one_shot_private.e2e_active()
     or clock_timestamp() >= (select launch_at from public.one_shot_settings where singleton)
     or not (select test_trade_enabled from public.one_shot_settings where singleton)
     or exists (select 1 from public.one_shot_entries where status in ('waiting', 'offered', 'active')) then
    raise exception 'Market seeding requires twenty fixtures and an empty active beta queue' using errcode = '42501';
  end if;
  if exists (
    select 1 from unnest(p_fixture_ids) as ids(id)
    left join public.one_shot_beta_testers tester on tester.user_id = ids.id
    left join auth.users account_user on account_user.id = ids.id
    where tester.user_id is null or not tester.is_fixture or tester.expires_at <= clock_timestamp()
      or account_user.id is null or account_user.email not like 'beta-fixture-%@e2e.invalid'
      or account_user.phone_confirmed_at is null or coalesce(account_user.phone, '') = ''
  ) then
    raise exception 'Market fixtures must be approved, temporary and phone-confirmed' using errcode = '42501';
  end if;
  insert into public.users(id, username)
    select fixture.id, 'one_' || replace(fixture.id::text, '-', '')
    from unnest(p_fixture_ids) as fixture(id) on conflict (id) do nothing;
  insert into public.one_shot_accounts(user_id)
    select fixture.id from unnest(p_fixture_ids) as fixture(id) on conflict do nothing;
  insert into public.one_shot_entries(user_id)
    select fixture.id from unnest(p_fixture_ids) with ordinality as fixture(id, position)
    order by fixture.position;
end;
$$;
revoke all on function public.beta_seed_market(uuid[]) from public, anon, authenticated;
grant execute on function public.beta_seed_market(uuid[]) to service_role;

commit;