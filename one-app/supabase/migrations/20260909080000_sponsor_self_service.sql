begin;

create table public.sponsor_booking_requests (
  id uuid primary key default gen_random_uuid(),
  partner_user_id uuid not null references public.users(id) on delete cascade,
  location_key text not null references public.locations(key) on update cascade on delete restrict,
  brand_name text not null check (length(trim(brand_name)) between 1 and 80),
  challenge_text text not null check (length(trim(challenge_text)) between 1 and 240),
  reward_text text check (reward_text is null or length(trim(reward_text)) between 1 and 160),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  participant_limit integer check (participant_limit is null or participant_limit > 0),
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'approved', 'rejected', 'cancelled', 'expired')),
  quoted_price_chf numeric(10, 2),
  currency text check (currency is null or currency = 'CHF'),
  pricing_version text,
  quote_snapshot jsonb,
  quoted_at timestamptz,
  quote_valid_until timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  review_note text check (review_note is null or length(trim(review_note)) between 1 and 500),
  campaign_id uuid unique references public.sponsor_campaigns(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (ends_at - starts_at between interval '5 minutes' and interval '60 minutes'),
  check (
    (status in ('draft', 'cancelled') and quoted_price_chf is null and quote_snapshot is null
      and currency is null and pricing_version is null and quoted_at is null and quote_valid_until is null)
    or
    (status in ('submitted', 'approved', 'rejected', 'cancelled', 'expired')
      and quoted_price_chf is not null and currency = 'CHF'
      and pricing_version is not null and quote_snapshot is not null
      and quoted_at is not null and quote_valid_until is not null)
  ),
  check ((status = 'approved') = (campaign_id is not null)),
  check ((reviewed_at is null) = (reviewed_by is null))
);

create index sponsor_booking_requests_partner
  on public.sponsor_booking_requests (partner_user_id, created_at desc);

create index sponsor_booking_requests_review_queue
  on public.sponsor_booking_requests (status, starts_at)
  where status = 'submitted';

alter table public.sponsor_booking_requests enable row level security;
revoke all on table public.sponsor_booking_requests from public, anon, authenticated;

create or replace function public.calculate_sponsor_campaign_quote(
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_quoted_at timestamptz default now()
)
returns jsonb
language plpgsql
stable
set search_path = public, pg_temp
as $$
declare
  duration_minutes integer;
  lead_hours numeric;
  timing_tier text;
  timing_multiplier numeric;
  base_price numeric;
  total_price numeric;
begin
  if p_starts_at <= p_quoted_at + interval '15 minutes' then
    raise exception 'Campaign must start at least 15 minutes from now' using errcode = '22023';
  end if;
  if p_ends_at <= p_starts_at then
    raise exception 'Campaign end must be after start' using errcode = '22023';
  end if;

  duration_minutes := ceil(extract(epoch from (p_ends_at - p_starts_at)) / 60)::integer;
  if duration_minutes < 5 or duration_minutes > 60 then
    raise exception 'Campaign duration must be between 5 and 60 minutes' using errcode = '22023';
  end if;

  lead_hours := extract(epoch from (p_starts_at - p_quoted_at)) / 3600;
  if lead_hours >= 1440 then
    timing_tier := 'advance_60d';
    timing_multiplier := 0.80;
  elsif lead_hours >= 720 then
    timing_tier := 'advance_30d';
    timing_multiplier := 0.90;
  elsif lead_hours >= 168 then
    timing_tier := 'standard_7d';
    timing_multiplier := 1.00;
  elsif lead_hours >= 24 then
    timing_tier := 'short_notice_24h';
    timing_multiplier := 1.25;
  else
    timing_tier := 'urgent_under_24h';
    timing_multiplier := 1.50;
  end if;

  base_price := greatest(60, duration_minutes * 12);
  total_price := round(base_price * timing_multiplier, 2);

  return jsonb_build_object(
    'pricingVersion', 'pilot-chf-v1',
    'currency', 'CHF',
    'durationMinutes', duration_minutes,
    'leadHours', round(lead_hours, 1),
    'timingTier', timing_tier,
    'timingMultiplier', timing_multiplier,
    'basePriceChf', base_price,
    'totalPriceChf', total_price,
    'quoteValidUntil', least(p_quoted_at + interval '24 hours', p_starts_at - interval '10 minutes')
  );
end;
$$;

revoke all on function public.calculate_sponsor_campaign_quote(timestamptz, timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.calculate_sponsor_campaign_quote(timestamptz, timestamptz, timestamptz)
  to service_role;

create or replace function public.submit_sponsor_booking_request(
  p_request_id uuid,
  p_partner_user_id uuid
)
returns public.sponsor_booking_requests
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  booking public.sponsor_booking_requests;
  quote jsonb;
  quote_time timestamptz := now();
begin
  select * into booking
  from public.sponsor_booking_requests
  where id = p_request_id and partner_user_id = p_partner_user_id
  for update;

  if booking.id is null then
    raise exception 'Booking request not found' using errcode = 'P0002';
  end if;
  if booking.status <> 'draft' then
    raise exception 'Only draft requests can be submitted' using errcode = '22023';
  end if;

  quote := public.calculate_sponsor_campaign_quote(booking.starts_at, booking.ends_at, quote_time);
  update public.sponsor_booking_requests
  set status = 'submitted',
      quoted_price_chf = (quote->>'totalPriceChf')::numeric,
      currency = quote->>'currency',
      pricing_version = quote->>'pricingVersion',
      quote_snapshot = quote,
      quoted_at = quote_time,
      quote_valid_until = (quote->>'quoteValidUntil')::timestamptz,
      updated_at = quote_time
  where id = booking.id
  returning * into booking;

  return booking;
end;
$$;

create or replace function public.review_sponsor_booking_request(
  p_request_id uuid,
  p_operator_id uuid,
  p_decision text,
  p_review_note text default null
)
returns public.sponsor_booking_requests
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  booking public.sponsor_booking_requests;
  new_campaign_id uuid;
begin
  if not exists (select 1 from public.sponsor_operators where user_id = p_operator_id) then
    raise exception 'Sponsor operator access required' using errcode = '42501';
  end if;
  if p_decision not in ('approved', 'rejected') then
    raise exception 'Invalid booking decision' using errcode = '22023';
  end if;

  select * into booking
  from public.sponsor_booking_requests
  where id = p_request_id
  for update;

  if booking.id is null then
    raise exception 'Booking request not found' using errcode = 'P0002';
  end if;
  if booking.status <> 'submitted' then
    raise exception 'Only submitted requests can be reviewed' using errcode = '22023';
  end if;
  if booking.quote_valid_until <= now() then
    update public.sponsor_booking_requests
    set status = 'expired', updated_at = now()
    where id = booking.id
    returning * into booking;
    return booking;
  end if;
  if booking.starts_at <= now() + interval '10 minutes' then
    raise exception 'Campaign start is too close for approval' using errcode = '22023';
  end if;

  if p_decision = 'approved' then
    insert into public.sponsor_campaigns (
      location_key, brand_name, challenge_text, reward_text, starts_at, ends_at,
      participant_limit, status, partner_user_id
    ) values (
      booking.location_key, booking.brand_name, booking.challenge_text, booking.reward_text,
      booking.starts_at, booking.ends_at, booking.participant_limit, 'published', booking.partner_user_id
    ) returning id into new_campaign_id;
  end if;

  update public.sponsor_booking_requests
  set status = p_decision,
      reviewed_at = now(),
      reviewed_by = p_operator_id,
      review_note = nullif(trim(p_review_note), ''),
      campaign_id = new_campaign_id,
      updated_at = now()
  where id = booking.id
  returning * into booking;

  return booking;
end;
$$;

revoke all on function public.submit_sponsor_booking_request(uuid, uuid) from public, anon, authenticated;
revoke all on function public.review_sponsor_booking_request(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.submit_sponsor_booking_request(uuid, uuid) to service_role;
grant execute on function public.review_sponsor_booking_request(uuid, uuid, text, text) to service_role;

create or replace function public.protect_sponsor_booking_request()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if old.status <> 'draft' and (
    new.partner_user_id is distinct from old.partner_user_id
    or new.location_key is distinct from old.location_key
    or new.brand_name is distinct from old.brand_name
    or new.challenge_text is distinct from old.challenge_text
    or new.reward_text is distinct from old.reward_text
    or new.starts_at is distinct from old.starts_at
    or new.ends_at is distinct from old.ends_at
    or new.participant_limit is distinct from old.participant_limit
    or new.quoted_price_chf is distinct from old.quoted_price_chf
    or new.currency is distinct from old.currency
    or new.pricing_version is distinct from old.pricing_version
    or new.quote_snapshot is distinct from old.quote_snapshot
    or new.quoted_at is distinct from old.quoted_at
    or new.quote_valid_until is distinct from old.quote_valid_until
  ) then
    raise exception 'Submitted booking details and quote are immutable' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger protect_sponsor_booking_request
before update on public.sponsor_booking_requests
for each row execute function public.protect_sponsor_booking_request();

revoke all on function public.protect_sponsor_booking_request() from public, anon, authenticated;

alter function public.check_database_contracts() rename to check_database_contracts_before_sponsor_self_service;
revoke all on function public.check_database_contracts_before_sponsor_self_service() from public, anon, authenticated;
grant execute on function public.check_database_contracts_before_sponsor_self_service() to service_role;

create or replace function public.check_database_contracts()
returns jsonb
language sql
security definer
set search_path = public, cron, vault, pg_temp
as $$
  select public.check_database_contracts_before_sponsor_self_service() || jsonb_build_object(
    'sponsor_booking_requests_private',
      to_regclass('public.sponsor_booking_requests') is not null
      and (select relrowsecurity from pg_class where oid = 'public.sponsor_booking_requests'::regclass)
      and not has_table_privilege('authenticated', 'public.sponsor_booking_requests', 'select')
      and not has_table_privilege('authenticated', 'public.sponsor_booking_requests', 'insert'),
    'sponsor_quote_server_owned',
      not has_function_privilege('authenticated', 'public.calculate_sponsor_campaign_quote(timestamptz,timestamptz,timestamptz)', 'execute')
      and not has_function_privilege('authenticated', 'public.submit_sponsor_booking_request(uuid,uuid)', 'execute'),
    'sponsor_quote_versioned',
      (public.calculate_sponsor_campaign_quote(now() + interval '61 days', now() + interval '61 days 10 minutes')->>'pricingVersion') = 'pilot-chf-v1',
    'sponsor_advance_price_lower',
      (public.calculate_sponsor_campaign_quote(now() + interval '61 days', now() + interval '61 days 10 minutes')->>'totalPriceChf')::numeric
      < (public.calculate_sponsor_campaign_quote(now() + interval '12 hours', now() + interval '12 hours 10 minutes')->>'totalPriceChf')::numeric,
    'sponsor_booking_review_private',
      not has_function_privilege('authenticated', 'public.review_sponsor_booking_request(uuid,uuid,text,text)', 'execute')
  );
$$;

revoke all on function public.check_database_contracts() from public, anon, authenticated;
grant execute on function public.check_database_contracts() to service_role;

commit;