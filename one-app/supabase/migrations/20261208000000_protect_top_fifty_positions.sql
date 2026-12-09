-- Raise the non-tradeable protection zone from the top ten to the top fifty
-- queue positions. Replaces the three functions from
-- 20260915030000_protect_top_ten_positions.sql with the same logic and the
-- new threshold. waiting_position() is unchanged.
--
-- list_one_shot_position and one_shot_market are the versions introduced by
-- 20260922120000_one_shot_market_pricing.sql (seller-set price), not the
-- original zero-arg versions. The app calls list_one_shot_position(p_price),
-- so the numeric overload must carry the top-50 threshold.

begin;

create or replace function public.list_one_shot_position(p_price numeric default null)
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
  if one_shot_private.waiting_position(entry_id) <= 50 then
    raise exception 'The first fifty queue positions are protected and cannot be sold' using errcode = '42501';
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
      and one_shot_private.waiting_position(e.id) > 50
      and a.sold_at is null and a.bought_at is null
      and not one_shot_private.is_business(l.seller_id)
    order by e.ticket limit 100
  ) listings;
$$;

create or replace function one_shot_private.swap_positions(p_authorization uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  trade public.one_shot_trade_authorizations;
  listing public.one_shot_listings;
  seller public.one_shot_entries;
  buyer public.one_shot_entries;
begin
  perform pg_advisory_xact_lock(71024, 1);
  select * into trade from public.one_shot_trade_authorizations where id = p_authorization for update;
  if trade.id is null then raise exception 'Verified trade authorization required'; end if;
  if trade.fulfilled_at is not null then return; end if;
  select * into listing from public.one_shot_listings where id = trade.listing_id for update;
  select * into seller from public.one_shot_entries where id = listing.entry_id for update;
  select * into buyer from public.one_shot_entries where id = trade.buyer_entry_id for update;
  if listing.status <> 'open' or seller.status <> 'waiting' or buyer.id is null or buyer.status <> 'waiting'
    or buyer.user_id <> trade.buyer_id or seller.user_id = buyer.user_id
    or seller.ticket <> trade.seller_ticket or buyer.ticket <> trade.buyer_ticket
    or buyer.ticket <= seller.ticket or one_shot_private.waiting_position(seller.id) <= 50
    or one_shot_private.is_business(seller.user_id)
    or exists (
      select 1 from public.one_shot_accounts
      where user_id = seller.user_id and (sold_at is not null or bought_at is not null)
    ) then
    raise exception 'Listing or existing waiting positions changed; settlement must not proceed';
  end if;
  insert into public.one_shot_accounts(user_id) values (seller.user_id), (buyer.user_id) on conflict do nothing;
  update public.one_shot_entries set ticket = case when id = seller.id then buyer.ticket else seller.ticket end
    where id in (seller.id, buyer.id);
  update public.one_shot_accounts set sold_at = clock_timestamp() where user_id = seller.user_id;
  update public.one_shot_accounts set bought_at = coalesce(bought_at, clock_timestamp()) where user_id = buyer.user_id;
  update public.one_shot_listings set status = 'sold', closed_at = clock_timestamp() where id = listing.id;
  update public.one_shot_listings set status = 'cancelled', closed_at = clock_timestamp()
    where seller_id = buyer.user_id and status = 'open';
  update public.one_shot_trade_authorizations set fulfilled_at = clock_timestamp() where id = trade.id;
end;
$$;

-- Drop the stray zero-arg overload accidentally created by an earlier draft of
-- this migration. The app only ever calls the numeric overload.
drop function if exists public.list_one_shot_position();

-- Expire any open listings that now fall inside the protected zone.
update public.one_shot_listings listing
set status = 'expired', closed_at = clock_timestamp()
where listing.status = 'open'
  and exists (select 1 from public.one_shot_entries entry
    where entry.id = listing.entry_id and entry.status = 'waiting'
      and one_shot_private.waiting_position(entry.id) <= 50);

commit;
