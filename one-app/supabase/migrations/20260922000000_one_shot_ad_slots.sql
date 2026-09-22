begin;

-- ============================================================================
-- Brand Ad Slots: Brands buy queue positions as ad slots
--
-- Brands (business accounts) can buy positions from user listings. The swap
-- works like user-to-user trades. The brand's position is marked as an ad.
--
-- Density rules (checked at purchase time, all brands together):
--   1. Spacing: at least ad_min_spacing (default 29) slots between two ads
--      (deterministic, based on ticket distance)
--   2. Hourly cap: max ad_max_per_hour (default 2) ads per calendar hour
--   3. Daily cap: max ad_max_per_day (default 24) ads per calendar day
--
-- Security model (all gates must hold, fail-closed):
--   1. one_shot_settings.ad_buying_enabled = true (default: false)
--   2. one_shot_payment_gate.enabled = false (CHECK constraint)
--   3. Buyer is a business account
--   4. All existing trade rules apply (no self-buy, no business seller,
--      1x sell, no sell after buy, etc.)
--
-- The simulated authorization is clearly marked with provider_reference
-- prefix 'sim-ad-' and is fully auditable.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Mark ad slots on entries
-- ----------------------------------------------------------------------------
alter table public.one_shot_entries
  add column if not exists is_ad boolean not null default false;

-- ----------------------------------------------------------------------------
-- 2. Ad buying settings (configurable, fail-closed defaults)
-- ----------------------------------------------------------------------------
alter table public.one_shot_settings
  add column if not exists ad_buying_enabled boolean not null default false,
  add column if not exists ad_min_spacing integer not null default 29,
  add column if not exists ad_max_per_hour integer not null default 2,
  add column if not exists ad_max_per_day integer not null default 24;

alter table public.one_shot_settings
  add constraint ad_min_spacing_positive check (ad_min_spacing >= 1),
  add constraint ad_max_per_hour_positive check (ad_max_per_hour >= 1),
  add constraint ad_max_per_day_positive check (ad_max_per_day >= 1);

-- ----------------------------------------------------------------------------
-- 3. Ad slot purchase RPC (business-scoped, security definer, fail-closed)
--    Creates a simulated authorization and settles the swap atomically.
--    Marks the brand's entry as an ad. Returns the new positions as JSONB.
-- ----------------------------------------------------------------------------
create function public.buy_one_shot_ad_slot(p_listing_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid;
  listing public.one_shot_listings;
  seller_entry public.one_shot_entries;
  buyer_entry public.one_shot_entries;
  auth_id uuid;
  new_position bigint;
  seller_new_position bigint;
  spacing integer;
  max_per_hour integer;
  max_per_day integer;
  new_pos bigint;
  new_run_time timestamptz;
  hour_count integer;
  day_count integer;
begin
  perform pg_advisory_xact_lock(71024, 1);

  -- Gate 1: ad buying must be explicitly enabled by the operator
  if not exists (
    select 1 from public.one_shot_settings
    where singleton and ad_buying_enabled
  ) then
    raise exception 'Ad buying is not enabled' using errcode = '42501';
  end if;

  -- Gate 2: real payments must remain disabled (CHECK constraint enforces this)
  if exists (
    select 1 from public.one_shot_payment_gate where enabled
  ) then
    raise exception 'Payment gate must remain disabled for ad buying' using errcode = '42501';
  end if;

  -- Resolve the authenticated actor (verified phone or approved business)
  actor_id := one_shot_private.actor();

  -- Buyer must be a business account
  if not one_shot_private.is_business(actor_id) then
    raise exception 'Only approved business accounts can buy ad slots' using errcode = '42501';
  end if;

  -- Load density settings
  select ad_min_spacing, ad_max_per_hour, ad_max_per_day
  into spacing, max_per_hour, max_per_day
  from public.one_shot_settings where singleton;

  -- Load the listing and validate
  select * into listing from public.one_shot_listings
  where id = p_listing_id for update;
  if listing.id is null or listing.status <> 'open' then
    raise exception 'Listing not found or no longer available' using errcode = 'P0001';
  end if;

  -- No self-buy
  if listing.seller_id = actor_id then
    raise exception 'You cannot buy your own listing' using errcode = '42501';
  end if;

  -- Load seller entry and validate
  select * into seller_entry from public.one_shot_entries
  where id = listing.entry_id for update;
  if seller_entry.id is null or seller_entry.status <> 'waiting' then
    raise exception 'Seller position is no longer waiting' using errcode = 'P0001';
  end if;

  -- Load buyer entry and validate
  select * into buyer_entry from public.one_shot_entries
  where user_id = actor_id and status = 'waiting' for update;
  if buyer_entry.id is null then
    raise exception 'You need a waiting position to buy' using errcode = '42501';
  end if;

  -- Buyer must stand behind the seller
  if buyer_entry.ticket <= seller_entry.ticket then
    raise exception 'You must stand behind the seller to buy' using errcode = '42501';
  end if;

  -- Seller must not be a business
  if one_shot_private.is_business(seller_entry.user_id) then
    raise exception 'Business positions cannot be sold' using errcode = '42501';
  end if;

  -- Seller must not have sold or bought before
  if exists (
    select 1 from public.one_shot_accounts
    where user_id = seller_entry.user_id
      and (sold_at is not null or bought_at is not null)
  ) then
    raise exception 'Seller is no longer eligible to sell' using errcode = '42501';
  end if;

  -- Density rule 1: Spacing (deterministic, main mechanism)
  -- No other ad slot may be within ad_min_spacing tickets of the purchased position.
  if exists (
    select 1 from public.one_shot_entries other
    where other.is_ad and other.status = 'waiting'
      and abs(other.ticket - seller_entry.ticket) < spacing
  ) then
    raise exception 'Ad spacing limit reached; try a different position' using errcode = '42501';
  end if;

  -- Estimate run time for the new ad: now + (position - 1) minutes
  select count(*) + 1 into new_pos
  from public.one_shot_entries
  where status = 'waiting' and ticket < seller_entry.ticket;
  new_run_time := clock_timestamp() + make_interval(mins => (new_pos - 1)::int);

  -- Density rule 2: Hourly cap (best-effort, additional safety limit)
  select count(*) into hour_count
  from public.one_shot_entries other
  where other.is_ad and other.status = 'waiting'
    and date_trunc('hour', clock_timestamp() + make_interval(mins => (
      select count(*) + 1 from public.one_shot_entries ahead
      where ahead.status = 'waiting' and ahead.ticket < other.ticket
    ) - 1)::int) = date_trunc('hour', new_run_time);
  if hour_count >= max_per_hour then
    raise exception 'Ad hourly limit reached; try again later' using errcode = '42501';
  end if;

  -- Density rule 3: Daily cap (best-effort, additional safety limit)
  select count(*) into day_count
  from public.one_shot_entries other
  where other.is_ad and other.status = 'waiting'
    and date_trunc('day', clock_timestamp() + make_interval(mins => (
      select count(*) + 1 from public.one_shot_entries ahead
      where ahead.status = 'waiting' and ahead.ticket < other.ticket
    ) - 1)::int) = date_trunc('day', new_run_time);
  if day_count >= max_per_day then
    raise exception 'Ad daily limit reached; try again later' using errcode = '42501';
  end if;

  -- Create the simulated authorization (clearly marked, auditable)
  insert into public.one_shot_trade_authorizations (
    listing_id, buyer_id, buyer_entry_id,
    seller_ticket, buyer_ticket,
    provider_reference, verified_at
  ) values (
    listing.id, actor_id, buyer_entry.id,
    seller_entry.ticket, buyer_entry.ticket,
    'sim-ad-' || gen_random_uuid()::text, clock_timestamp()
  ) returning id into auth_id;

  -- Settle the trade (atomic swap, reuses production logic)
  perform one_shot_private.swap_positions(auth_id);

  -- Mark the brand's entry as an ad (after swap, it holds the seller's ticket)
  update public.one_shot_entries set is_ad = true
  where id = buyer_entry.id;

  -- Compute new positions after the swap.
  -- After swap: buyer holds seller_entry.ticket, seller holds buyer_entry.ticket.
  select count(*) + 1 into new_position
  from public.one_shot_entries
  where status = 'waiting' and ticket < seller_entry.ticket;

  select count(*) + 1 into seller_new_position
  from public.one_shot_entries
  where status = 'waiting' and ticket < buyer_entry.ticket;

  return jsonb_build_object(
    'new_position', new_position,
    'seller_new_position', seller_new_position,
    'authorization_id', auth_id,
    'simulated', true
  );
end;
$$;
revoke all on function public.buy_one_shot_ad_slot(uuid) from public, anon;
grant execute on function public.buy_one_shot_ad_slot(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 4. Ad market: designated slots for brands
--    Returns only listings that satisfy all density rules.
--    Brands see only positions they can actually buy.
-- ----------------------------------------------------------------------------
create function public.one_shot_ad_market()
returns jsonb language sql volatile security definer set search_path = '' as $$
  with entry_positions as (
    select e.id, e.ticket,
      (select count(*) + 1 from public.one_shot_entries a
       where a.status = 'waiting' and a.ticket < e.ticket) as position
    from public.one_shot_entries e
    where e.status = 'waiting'
  ),
  ad_estimates as (
    select ep.id, ep.ticket, ep.position,
      clock_timestamp() + make_interval(mins => (ep.position - 1)::int) as est_run_time
    from entry_positions ep
    join public.one_shot_entries e on e.id = ep.id
    where e.is_ad
  )
  select coalesce(jsonb_agg(row_data order by ticket), '[]'::jsonb) from (
    select e.ticket, jsonb_build_object('id', l.id,
      'position', ep.position,
      'is_own', coalesce(l.seller_id = auth.uid(), false),
      'created_at', l.created_at) row_data
    from public.one_shot_listings l
    join public.one_shot_entries e on e.id = l.entry_id
    join public.one_shot_accounts a on a.user_id = l.seller_id
    join entry_positions ep on ep.id = e.id
    where l.status = 'open' and e.status = 'waiting'
      and a.sold_at is null and a.bought_at is null
      and not one_shot_private.is_business(l.seller_id)
      -- Density rule 1: Spacing
      and not exists (
        select 1 from public.one_shot_entries other
        where other.is_ad and other.status = 'waiting'
          and abs(other.ticket - e.ticket) < (select ad_min_spacing from public.one_shot_settings where singleton)
      )
      -- Density rule 2: Hourly cap
      and (select count(*) from ad_estimates ae
        where date_trunc('hour', ae.est_run_time) = date_trunc('hour',
          clock_timestamp() + make_interval(mins => (ep.position - 1)::int))
      ) < (select ad_max_per_hour from public.one_shot_settings where singleton)
      -- Density rule 3: Daily cap
      and (select count(*) from ad_estimates ae
        where date_trunc('day', ae.est_run_time) = date_trunc('day',
          clock_timestamp() + make_interval(mins => (ep.position - 1)::int))
      ) < (select ad_max_per_day from public.one_shot_settings where singleton)
    order by e.ticket limit 100
  ) listings;
$$;
revoke all on function public.one_shot_ad_market() from public, anon;
grant execute on function public.one_shot_ad_market() to authenticated;

-- ----------------------------------------------------------------------------
-- 5. Read-only flag for the UI (anon + authenticated)
--    Lets the client show the Ad Market action only while ad buying is enabled.
-- ----------------------------------------------------------------------------
create function public.one_shot_ad_buying_enabled()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select ad_buying_enabled from public.one_shot_settings where singleton), false);
$$;
revoke all on function public.one_shot_ad_buying_enabled() from public, anon;
grant execute on function public.one_shot_ad_buying_enabled() to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 6. Update one_shot_state to include is_ad in entry data
-- ----------------------------------------------------------------------------
create or replace function public.one_shot_state()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid;
  account_data jsonb;
  entry_data jsonb;
  eligible boolean := false;
begin
  if auth.uid() is not null then
    begin
      actor_id := one_shot_private.actor();
      eligible := true;
      perform one_shot_private.advance();
    exception when insufficient_privilege then
      actor_id := auth.uid();
    end;
    select jsonb_build_object('user_id', actor_id,
      'kind', case when one_shot_private.is_business(actor_id) then 'business' else 'private' end,
      'eligible', eligible, 'consumed', coalesce(a.consumed_at is not null, false),
      'sold', coalesce(a.sold_at is not null, false),
      'bought', coalesce(a.bought_at is not null, false))
      into account_data from (select 1) dummy left join public.one_shot_accounts a on a.user_id = actor_id;
    select jsonb_build_object('id', e.id, 'status', e.status,
      'position', case when e.status = 'waiting' then (
        select count(*) + 1 from public.one_shot_entries ahead where ahead.status = 'waiting' and ahead.ticket < e.ticket
      ) else null end, 'offered_until', e.offered_until, 'deadline', e.deadline,
      'is_ad', coalesce(e.is_ad, false))
      into entry_data from public.one_shot_entries e
      where user_id = actor_id and status in ('waiting', 'offered', 'active');
  end if;
  return jsonb_build_object('server_now', clock_timestamp(), 'account', account_data, 'entry', entry_data,
    'waiting_count', (select count(*) from public.one_shot_entries where status = 'waiting'));
end;
$$;

commit;
