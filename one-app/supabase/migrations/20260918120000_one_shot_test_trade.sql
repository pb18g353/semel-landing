begin;

-- ============================================================================
-- P4: Bankless market simulation (fail-closed, operator-gated)
--
-- This migration adds a simulated, provider-free trade path so the full
-- market flow (list, buy, swap, cancel) can be exercised end-to-end
-- WITHOUT any bank, card, or real money.
--
-- Security model (all gates must hold, fail-closed):
--   1. one_shot_settings.test_trade_enabled = true (default: false,
--      only service_role can update)
--   2. one_shot_payment_gate.enabled = false (CHECK constraint, can never
--      be true)
--   3. Buyer is authenticated, has a waiting entry, stands behind the seller
--   4. All existing trade rules apply (no self-buy, no business seller,
--      top-10 protection, 1x sell, no sell after buy, etc.)
--
-- The simulated authorization is clearly marked with provider_reference
-- prefix 'sim-' and is fully auditable in one_shot_trade_authorizations.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Test trade flag on the settings singleton
-- ----------------------------------------------------------------------------
alter table public.one_shot_settings
  add column if not exists test_trade_enabled boolean not null default false;

-- ----------------------------------------------------------------------------
-- 2. Simulated trade RPC (user-scoped, security definer, fail-closed)
--    Creates a simulated authorization and settles the swap atomically.
--    Returns the new positions as JSONB.
-- ----------------------------------------------------------------------------
create function public.test_trade_one_shot_position(p_listing_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid;
  listing public.one_shot_listings;
  seller_entry public.one_shot_entries;
  buyer_entry public.one_shot_entries;
  auth_id uuid;
  new_position bigint;
  seller_new_position bigint;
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

  -- Create the simulated authorization (clearly marked, auditable)
  insert into public.one_shot_trade_authorizations (
    listing_id, buyer_id, buyer_entry_id,
    seller_ticket, buyer_ticket,
    provider_reference, verified_at
  ) values (
    listing.id, actor_id, buyer_entry.id,
    seller_entry.ticket, buyer_entry.ticket,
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
    'simulated', true
  );
end;
$$;
revoke all on function public.test_trade_one_shot_position(uuid) from public, anon;
grant execute on function public.test_trade_one_shot_position(uuid) to authenticated;

-- Note: cancel_one_shot_listing() already exists in the base migration
-- (20260914000000) and is granted to authenticated there.

-- ----------------------------------------------------------------------------
-- 3. Read-only flag for the UI (anon + authenticated)
--    Lets the client show the Buy action only while test trade is enabled.
-- ----------------------------------------------------------------------------
create function public.one_shot_test_trade_enabled()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select test_trade_enabled from public.one_shot_settings where singleton), false);
$$;
revoke all on function public.one_shot_test_trade_enabled() from public, anon;
grant execute on function public.one_shot_test_trade_enabled() to anon, authenticated;

commit;
