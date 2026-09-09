begin;

create table public.sponsor_reward_redemptions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.sponsor_campaigns(id) on delete restrict,
  photo_id uuid not null references public.photos(id) on delete restrict,
  user_id uuid not null references public.users(id) on delete cascade,
  reward_text text not null,
  claim_code text not null unique,
  claimed_at timestamptz not null default now(),
  unique (campaign_id, user_id),
  unique (photo_id)
);

create index sponsor_reward_redemptions_user_claimed
  on public.sponsor_reward_redemptions (user_id, claimed_at desc);

alter table public.sponsor_reward_redemptions enable row level security;

create policy "Users can read own sponsor reward redemptions"
  on public.sponsor_reward_redemptions for select to authenticated
  using (auth.uid() = user_id);

create or replace function public.redeem_sponsor_reward(p_photo_id uuid)
returns public.sponsor_reward_redemptions
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
  sponsored_photo public.photos;
  campaign public.sponsor_campaigns;
  redemption public.sponsor_reward_redemptions;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into sponsored_photo
  from public.photos
  where id = p_photo_id
  for update;

  if sponsored_photo.id is null or sponsored_photo.user_id is distinct from caller_id then
    raise exception 'Photo does not belong to caller' using errcode = '42501';
  end if;

  if sponsored_photo.sponsor_campaign_id is null or not sponsored_photo.sponsored then
    raise exception 'Photo has no sponsor reward' using errcode = '55000';
  end if;

  select * into campaign
  from public.sponsor_campaigns
  where id = sponsored_photo.sponsor_campaign_id;

  if campaign.id is null or campaign.reward_text is null then
    raise exception 'Campaign has no reward' using errcode = '55000';
  end if;

  insert into public.sponsor_reward_redemptions (
    campaign_id,
    photo_id,
    user_id,
    reward_text,
    claim_code
  ) values (
    campaign.id,
    sponsored_photo.id,
    caller_id,
    campaign.reward_text,
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
  )
  on conflict (campaign_id, user_id) do update
    set user_id = excluded.user_id
  returning * into redemption;

  return redemption;
end;
$$;

revoke all on table public.sponsor_reward_redemptions from public, anon, authenticated;
grant select on table public.sponsor_reward_redemptions to authenticated;
revoke all on function public.redeem_sponsor_reward(uuid) from public, anon;
grant execute on function public.redeem_sponsor_reward(uuid) to authenticated;

alter function public.check_database_contracts() rename to check_database_contracts_before_sponsor_rewards;
revoke all on function public.check_database_contracts_before_sponsor_rewards() from public, anon, authenticated;
grant execute on function public.check_database_contracts_before_sponsor_rewards() to service_role;

create or replace function public.check_database_contracts()
returns jsonb
language sql
security definer
set search_path = public, cron, vault, pg_temp
as $$
  select public.check_database_contracts_before_sponsor_rewards() || jsonb_build_object(
    'sponsor_reward_schema',
      to_regclass('public.sponsor_reward_redemptions') is not null
      and exists (
        select 1
        from pg_constraint
        where conrelid = 'public.sponsor_reward_redemptions'::regclass
          and contype = 'u'
          and pg_get_constraintdef(oid) like '%campaign_id, user_id%'
      ),
    'sponsor_reward_rls',
      (select relrowsecurity from pg_class where oid = 'public.sponsor_reward_redemptions'::regclass)
      and has_table_privilege('authenticated', 'public.sponsor_reward_redemptions', 'select')
      and not has_table_privilege('authenticated', 'public.sponsor_reward_redemptions', 'insert'),
    'sponsor_reward_rpc_protected',
      not has_function_privilege('anon', 'public.redeem_sponsor_reward(uuid)', 'execute')
      and has_function_privilege('authenticated', 'public.redeem_sponsor_reward(uuid)', 'execute')
  );
$$;

revoke all on function public.check_database_contracts() from public, anon, authenticated;
grant execute on function public.check_database_contracts() to service_role;

commit;