begin;

alter table public.one_shot_accounts
  add column if not exists bought_at timestamptz;

-- Conservative backfill from already-fulfilled authorizations.
update public.one_shot_accounts a
set bought_at = coalesce(a.bought_at, b.first_buy_at)
from (
  select buyer_id, min(fulfilled_at) first_buy_at
  from public.one_shot_trade_authorizations
  where fulfilled_at is not null
  group by buyer_id
) b
where a.user_id = b.buyer_id;

update public.one_shot_accounts a
set sold_at = coalesce(a.sold_at, s.first_sale_at)
from (
  select l.seller_id, min(t.fulfilled_at) first_sale_at
  from public.one_shot_trade_authorizations t
  join public.one_shot_listings l on l.id = t.listing_id
  where t.fulfilled_at is not null
  group by l.seller_id
) s
where a.user_id = s.seller_id;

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
      ) else null end, 'offered_until', e.offered_until, 'deadline', e.deadline)
      into entry_data from public.one_shot_entries e
      where user_id = actor_id and status in ('waiting', 'offered', 'active');
  end if;
  return jsonb_build_object('server_now', clock_timestamp(), 'account', account_data, 'entry', entry_data,
    'waiting_count', (select count(*) from public.one_shot_entries where status = 'waiting'));
end;
$$;

create or replace function public.list_one_shot_position()
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor_id uuid := one_shot_private.actor(); entry_id uuid; listing_id uuid;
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
  select id into listing_id from public.one_shot_listings where seller_id = actor_id and status = 'open';
  if found then return listing_id; end if;
  if (select count(*) from public.one_shot_listings where seller_id = actor_id and created_at > clock_timestamp() - interval '1 hour') >= 10 then
    raise exception 'Listing limit reached; try again later';
  end if;
  insert into public.one_shot_listings(seller_id, entry_id) values (actor_id, entry_id) returning id into listing_id;
  return listing_id;
end;
$$;

create or replace function public.one_shot_market()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(row_data order by ticket), '[]'::jsonb) from (
    select e.ticket, jsonb_build_object('id', l.id,
      'position', (select count(*) + 1 from public.one_shot_entries a where a.status = 'waiting' and a.ticket < e.ticket),
      'is_own', coalesce(l.seller_id = auth.uid(), false), 'created_at', l.created_at) row_data
    from public.one_shot_listings l join public.one_shot_entries e on e.id = l.entry_id
    join public.one_shot_accounts a on a.user_id = l.seller_id
    where l.status = 'open' and e.status = 'waiting'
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
    or buyer.ticket <= seller.ticket
    or one_shot_private.is_business(seller.user_id)
    or exists (
      select 1 from public.one_shot_accounts
      where user_id = seller.user_id and (sold_at is not null or bought_at is not null)
    ) then
    raise exception 'Listing or existing waiting positions changed; settlement must not proceed';
  end if;
    insert into public.one_shot_accounts(user_id)
      values (seller.user_id), (buyer.user_id)
      on conflict do nothing;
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

update public.one_shot_listings l
set status = 'cancelled', closed_at = clock_timestamp()
where l.status = 'open'
  and exists (
    select 1
    from public.one_shot_accounts a
    where a.user_id = l.seller_id
      and (a.sold_at is not null or a.bought_at is not null or one_shot_private.is_business(l.seller_id))
  );

commit;
