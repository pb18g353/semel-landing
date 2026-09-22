begin;

-- ============================================================================
-- Market pricing: user-set price + platform fee (simulated, no real money)
--
-- Decisions (see POSITIONSHANDEL.md):
--   * Start currency is CHF.
--   * The seller sets their own price when listing (no hard cap).
--   * A server-side minimum price protects the position's value.
--   * The platform takes a fee on every successful sale (default 10%,
--     configurable 0-50%). The fee is deducted from the seller's net; the
--     buyer (user or brand) pays the full price.
--
-- This migration is additive and keeps the payment gate disabled. All fee
-- math is simulated and auditable in one_shot_trade_authorizations. The
-- production fulfillment path (fulfill_one_shot_trade) remains fail-closed
-- behind one_shot_payment_gate.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Pricing settings (configurable, operator-only)
-- ----------------------------------------------------------------------------
alter table public.one_shot_settings
  add column if not exists trade_fee_percent numeric(5,2) not null default 10.00,
  add column if not exists trade_min_price numeric(10,2) not null default 10.00;

alter table public.one_shot_settings
  add constraint trade_fee_percent_range check (trade_fee_percent >= 0 and trade_fee_percent <= 50),
  add constraint trade_min_price_non_negative check (trade_min_price >= 0);

-- ----------------------------------------------------------------------------
-- 2. Seller-set price on listings (nullable: null = interest-only listing)
-- ----------------------------------------------------------------------------
alter table public.one_shot_listings
  add column if not exists price numeric(10,2) check (price is null or price >= 0);

-- ----------------------------------------------------------------------------
-- 3. Price / fee audit columns on trade authorizations
-- ----------------------------------------------------------------------------
alter table public.one_shot_trade_authorizations
  add column if not exists price numeric(10,2) check (price is null or price >= 0),
  add column if not exists fee numeric(10,2) check (fee is null or fee >= 0),
  add column if not exists seller_net numeric(10,2) check (seller_net is null or seller_net >= 0);

-- ----------------------------------------------------------------------------
-- 4. Read-only pricing info for the UI (anon + authenticated)
-- ----------------------------------------------------------------------------
create function public.one_shot_market_pricing()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'currency', 'CHF',
    'fee_percent', (select trade_fee_percent from public.one_shot_settings where singleton),
    'min_price', (select trade_min_price from public.one_shot_settings where singleton)
  );
$$;
revoke all on function public.one_shot_market_pricing() from public, anon;
grant execute on function public.one_shot_market_pricing() to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5. list_one_shot_position now accepts a seller-set price.
--    p_price null  -> interest-only listing (no price, no trade possible).
--    p_price value -> priced listing, must be >= trade_min_price.
--    Idempotent: an existing open listing is returned unchanged.
-- ----------------------------------------------------------------------------
drop function if exists public.list_one_shot_position();

create function public.list_one_shot_position(p_price numeric default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := one_shot_private.actor();
  entry_id uuid;
  listing_id uuid;
  min_price numeric;
begin
  if one_shot_private.is_business(actor_id) then
    raise exception 'Approved companies can buy and publish but cannot sell' using errcode = '42501';
  end if;
  if exists (select 1 from public.one_shot_accounts where user_id = actor_id and sold_at is not null) then
    raise exception 'An account may sell only once' using errcode = '42501';
  end if;
  if exists (select 1 from public.one_shot_accounts where user_id = actor_id and bought_at is not null) then
    raise exception 'Accounts with a successful buy cannot sell later' using errcode = '42501';
  end if;
  select id into entry_id from public.one_shot_entries where user_id = actor_id and status = 'waiting' for update;
  if entry_id is null then raise exception 'Only an existing waiting position can be listed'; end if;
  if one_shot_private.waiting_position(entry_id) <= 10 then
    raise exception 'The first ten queue positions are protected and cannot be sold' using errcode = '42501';
  end if;
  select id into listing_id from public.one_shot_listings where seller_id = actor_id and status = 'open';
  if found then return listing_id; end if;
  if p_price is not null then
    select trade_min_price into min_price from public.one_shot_settings where singleton;
    if p_price < min_price then
      raise exception 'Price is below the minimum price' using errcode = '22023';
    end if;
  end if;
  if (select count(*) from public.one_shot_listings where seller_id = actor_id and created_at > clock_timestamp() - interval '1 hour') >= 10 then
    raise exception 'Listing limit reached; try again later';
  end if;
  insert into public.one_shot_listings(seller_id, entry_id, price) values (actor_id, entry_id, p_price)
    returning id into listing_id;
  return listing_id;
end;
$$;
revoke all on function public.list_one_shot_position(numeric) from public, anon;
grant execute on function public.list_one_shot_position(numeric) to authenticated;

-- ----------------------------------------------------------------------------
-- 6. one_shot_market now exposes the seller-set price
-- ----------------------------------------------------------------------------
create or replace function public.one_shot_market()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(row_data order by ticket), '[]'::jsonb) from (
    select e.ticket, jsonb_build_object('id', l.id,
      'position', one_shot_private.waiting_position(e.id),
      'is_own', coalesce(l.seller_id = auth.uid(), false),
      'price', l.price,
      'created_at', l.created_at) row_data
    from public.one_shot_listings l join public.one_shot_entries e on e.id = l.entry_id
    join public.one_shot_accounts a on a.user_id = l.seller_id
    where l.status = 'open' and e.status = 'waiting'
      and one_shot_private.waiting_position(e.id) > 10
      and a.sold_at is null and a.bought_at is null
      and not one_shot_private.is_business(l.seller_id)
    order by e.ticket limit 100
  ) listings;
$$;

-- ----------------------------------------------------------------------------
-- 7. test_trade_one_shot_position now requires a priced listing and records
--    the simulated fee (buyer pays full price, seller receives price - fee).
-- ----------------------------------------------------------------------------
create or replace function public.test_trade_one_shot_position(p_listing_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid;
  listing public.one_shot_listings;
  seller_entry public.one_shot_entries;
  buyer_entry public.one_shot_entries;
  auth_id uuid;
  new_position bigint;
  seller_new_position bigint;
  fee_percent numeric;
  trade_fee numeric;
  seller_net numeric;
begin
  -- Gate 1: test trade must be explicitly enabled by the operator
  if not exists (
    select 1 from public.one_shot_settings
    where singleton and test_trade_enabled
  ) then
    raise exception 'Test trade is not enabled' using errcode = '42501';
  end if;

  -- Gate 2: real payments must remain disabled (CHECK constraint enforces this)
  if exists (
    select 1 from public.one_shot_payment_gate where enabled
  ) then
    raise exception 'Payment gate must remain disabled for test trade' using errcode = '42501';
  end if;

  -- Resolve the authenticated actor (verified phone or approved business)
  actor_id := one_shot_private.actor();

  -- Load the listing and validate
  select * into listing from public.one_shot_listings
  where id = p_listing_id for update;
  if listing.id is null or listing.status <> 'open' then
    raise exception 'Listing not found or no longer available' using errcode = 'P0001';
  end if;

  -- A test trade requires a priced listing (interest-only listings are not buyable)
  if listing.price is null then
    raise exception 'This listing has no price and cannot be bought' using errcode = 'P0001';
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

  -- Compute the simulated platform fee (buyer pays full price, seller nets price - fee)
  select trade_fee_percent into fee_percent from public.one_shot_settings where singleton;
  trade_fee := round(listing.price * fee_percent / 100, 2);
  seller_net := listing.price - trade_fee;

  -- Create the simulated authorization (clearly marked, auditable, with pricing)
  insert into public.one_shot_trade_authorizations (
    listing_id, buyer_id, buyer_entry_id,
    seller_ticket, buyer_ticket,
    price, fee, seller_net,
    provider_reference, verified_at
  ) values (
    listing.id, actor_id, buyer_entry.id,
    seller_entry.ticket, buyer_entry.ticket,
    listing.price, trade_fee, seller_net,
    'sim-' || gen_random_uuid()::text, clock_timestamp()
  ) returning id into auth_id;

  -- Settle the trade (atomic swap, reuses production logic)
  perform one_shot_private.swap_positions(auth_id);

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
    'simulated', true,
    'currency', 'CHF',
    'price', listing.price,
    'fee', trade_fee,
    'seller_net', seller_net
  );
end;
$$;
revoke all on function public.test_trade_one_shot_position(uuid) from public, anon;
grant execute on function public.test_trade_one_shot_position(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 8. buy_one_shot_ad_slot now requires a priced listing and records the
--    simulated fee (the brand pays the full price, the seller nets price - fee).
-- ----------------------------------------------------------------------------
create or replace function public.buy_one_shot_ad_slot(p_listing_id uuid)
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
  fee_percent numeric;
  trade_fee numeric;
  seller_net numeric;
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

  -- An ad slot purchase requires a priced listing
  if listing.price is null then
    raise exception 'This listing has no price and cannot be bought' using errcode = 'P0001';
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

  -- Compute the simulated platform fee (brand pays full price, seller nets price - fee)
  select trade_fee_percent into fee_percent from public.one_shot_settings where singleton;
  trade_fee := round(listing.price * fee_percent / 100, 2);
  seller_net := listing.price - trade_fee;

  -- Create the simulated authorization (clearly marked, auditable, with pricing)
  insert into public.one_shot_trade_authorizations (
    listing_id, buyer_id, buyer_entry_id,
    seller_ticket, buyer_ticket,
    price, fee, seller_net,
    provider_reference, verified_at
  ) values (
    listing.id, actor_id, buyer_entry.id,
    seller_entry.ticket, buyer_entry.ticket,
    listing.price, trade_fee, seller_net,
    'sim-ad-' || gen_random_uuid()::text, clock_timestamp()
  ) returning id into auth_id;

  -- Settle the trade (atomic swap, reuses production logic)
  perform one_shot_private.swap_positions(auth_id);

  -- Mark the brand's entry as an ad (after swap, it holds the seller's ticket)
  update public.one_shot_entries set is_ad = true
  where id = buyer_entry.id;

  -- Compute new positions after the swap.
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
    'simulated', true,
    'currency', 'CHF',
    'price', listing.price,
    'fee', trade_fee,
    'seller_net', seller_net
  );
end;
$$;
revoke all on function public.buy_one_shot_ad_slot(uuid) from public, anon;
grant execute on function public.buy_one_shot_ad_slot(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 9. one_shot_ad_market now exposes the seller-set price
-- ----------------------------------------------------------------------------
create or replace function public.one_shot_ad_market()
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
      'price', l.price,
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

commit;
