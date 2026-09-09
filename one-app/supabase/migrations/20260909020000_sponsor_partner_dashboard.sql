begin;

alter table public.sponsor_campaigns
  add column partner_user_id uuid references public.users(id) on delete set null;

create index sponsor_campaigns_partner
  on public.sponsor_campaigns (partner_user_id, starts_at desc)
  where partner_user_id is not null;

alter table public.sponsor_reward_redemptions
  add column redeemed_at timestamptz,
  add column redeemed_by uuid references public.users(id) on delete set null,
  add constraint sponsor_reward_redeemer_consistency check (
    (redeemed_at is null and redeemed_by is null)
    or (redeemed_at is not null and redeemed_by is not null)
  );

create or replace function public.get_partner_campaign_dashboard()
returns table (
  campaign_id uuid,
  brand_name text,
  challenge_text text,
  location_key text,
  starts_at timestamptz,
  ends_at timestamptz,
  campaign_status text,
  participants bigint,
  completed_photos bigint,
  claimed_rewards bigint,
  redeemed_rewards bigint
)
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  select
    campaigns.id,
    campaigns.brand_name,
    campaigns.challenge_text,
    campaigns.location_key,
    campaigns.starts_at,
    campaigns.ends_at,
    campaigns.status,
    count(distinct photos.user_id),
    count(distinct photos.id),
    count(distinct redemptions.id),
    count(distinct redemptions.id) filter (where redemptions.redeemed_at is not null)
  from public.sponsor_campaigns campaigns
  left join public.photos photos on photos.sponsor_campaign_id = campaigns.id
  left join public.sponsor_reward_redemptions redemptions
    on redemptions.campaign_id = campaigns.id
  where auth.uid() is not null
    and campaigns.partner_user_id = auth.uid()
  group by campaigns.id
  order by campaigns.starts_at desc, campaigns.id;
$$;

create or replace function public.confirm_sponsor_reward_claim(p_claim_code text)
returns public.sponsor_reward_redemptions
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
  normalized_code text := upper(trim(p_claim_code));
  redemption public.sponsor_reward_redemptions;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if normalized_code = '' then
    raise exception 'Claim code is required' using errcode = '22023';
  end if;

  select reward.* into redemption
  from public.sponsor_reward_redemptions reward
  join public.sponsor_campaigns campaign on campaign.id = reward.campaign_id
  where reward.claim_code = normalized_code
    and campaign.partner_user_id = caller_id
  for update of reward;

  if redemption.id is null then
    raise exception 'Claim is not assigned to this partner' using errcode = '42501';
  end if;

  if redemption.redeemed_at is null then
    update public.sponsor_reward_redemptions
    set redeemed_at = now(), redeemed_by = caller_id
    where id = redemption.id
    returning * into redemption;
  end if;

  return redemption;
end;
$$;

revoke all on function public.get_partner_campaign_dashboard() from public, anon;
grant execute on function public.get_partner_campaign_dashboard() to authenticated;
revoke all on function public.confirm_sponsor_reward_claim(text) from public, anon;
grant execute on function public.confirm_sponsor_reward_claim(text) to authenticated;

alter function public.check_database_contracts() rename to check_database_contracts_before_sponsor_partner;
revoke all on function public.check_database_contracts_before_sponsor_partner() from public, anon, authenticated;
grant execute on function public.check_database_contracts_before_sponsor_partner() to service_role;

create or replace function public.check_database_contracts()
returns jsonb
language sql
security definer
set search_path = public, cron, vault, pg_temp
as $$
  select public.check_database_contracts_before_sponsor_partner() || jsonb_build_object(
    'sponsor_partner_assignment',
      exists (
        select 1 from information_schema.columns
        where table_schema = 'public'
          and table_name = 'sponsor_campaigns'
          and column_name = 'partner_user_id'
      ),
    'sponsor_partner_metrics_protected',
      not has_function_privilege('anon', 'public.get_partner_campaign_dashboard()', 'execute')
      and has_function_privilege('authenticated', 'public.get_partner_campaign_dashboard()', 'execute'),
    'sponsor_partner_confirmation_protected',
      not has_function_privilege('anon', 'public.confirm_sponsor_reward_claim(text)', 'execute')
      and has_function_privilege('authenticated', 'public.confirm_sponsor_reward_claim(text)', 'execute'),
    'sponsor_partner_direct_writes_blocked',
      not has_table_privilege('authenticated', 'public.sponsor_campaigns', 'update')
      and not has_table_privilege('authenticated', 'public.sponsor_reward_redemptions', 'update')
  );
$$;

revoke all on function public.check_database_contracts() from public, anon, authenticated;
grant execute on function public.check_database_contracts() to service_role;

commit;