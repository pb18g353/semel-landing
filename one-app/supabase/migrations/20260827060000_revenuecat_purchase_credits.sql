begin;

alter table public.purchases
  add column if not exists product_id text,
  add column if not exists currency text,
  add column if not exists used_at timestamptz;

create unique index if not exists purchases_revenuecat_event_id
  on public.purchases (revenuecat_id)
  where revenuecat_id is not null;

drop policy if exists "Users can read own purchases" on public.purchases;
create policy "Users can read own purchases"
  on public.purchases for select to authenticated
  using (auth.uid() = user_id);

create or replace function public.record_revenuecat_purchase(
  p_event_id text,
  p_user_id uuid,
  p_product_id text,
  p_amount numeric default 0,
  p_currency text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  purchase_type text;
  purchase_id uuid;
begin
  if nullif(trim(p_event_id), '') is null then
    raise exception 'RevenueCat event id is required' using errcode = '22023';
  end if;

  purchase_type := case p_product_id
    when 'skip_one' then 'skip_one'
    when 'skip_top' then 'skip_top'
    when 'extend_30s' then 'extend'
    else null
  end;

  if purchase_type is null then
    raise exception 'Unsupported product id: %', p_product_id using errcode = '22023';
  end if;

  if not exists (select 1 from public.users where id = p_user_id) then
    raise exception 'Unknown app user id' using errcode = '23503';
  end if;

  insert into public.purchases (
    user_id, type, amount_chf, revenuecat_id, product_id, currency
  ) values (
    p_user_id,
    purchase_type,
    greatest(coalesce(p_amount, 0), 0),
    p_event_id,
    p_product_id,
    nullif(upper(trim(p_currency)), '')
  )
  on conflict (revenuecat_id) where revenuecat_id is not null do nothing
  returning id into purchase_id;

  if purchase_id is null then
    select id into purchase_id
    from public.purchases
    where revenuecat_id = p_event_id;
  end if;

  return purchase_id;
end;
$$;

create or replace function public.redeem_purchase(p_type text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
  credit public.purchases;
  entry public.queue;
  target_position integer;
  active_slot public.slots;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_type not in ('skip_one', 'skip_top', 'extend') then
    raise exception 'Unsupported purchase type' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('one-app-queue'));

  select * into credit
  from public.purchases
  where user_id = caller_id
    and type = p_type
    and used_at is null
  order by created_at, id
  for update skip locked
  limit 1;

  if credit.id is null then
    raise exception 'No available purchase credit' using errcode = 'P0002';
  end if;

  if p_type in ('skip_one', 'skip_top') then
    select * into entry
    from public.queue
    where user_id = caller_id and status = 'waiting'
    order by created_at desc
    for update
    limit 1;

    if entry.id is null or entry.position <= 1 then
      raise exception 'A waiting queue position above 1 is required' using errcode = '55000';
    end if;

    target_position := case when p_type = 'skip_top' then 1 else entry.position - 1 end;

    update public.queue
    set position = position + 1
    where status = 'waiting'
      and id <> entry.id
      and position >= target_position
      and position < entry.position;

    update public.queue set position = target_position where id = entry.id;
  else
    select * into active_slot
    from public.slots
    where user_id = caller_id and status = 'active'
    for update;

    if active_slot.id is null then
      raise exception 'An active slot is required' using errcode = '55000';
    end if;

    update public.slots
    set extended_secs = extended_secs + 30
    where id = active_slot.id;
  end if;

  update public.purchases set used_at = now() where id = credit.id;
  return p_type;
end;
$$;

revoke all on function public.record_revenuecat_purchase(text, uuid, text, numeric, text) from public, anon, authenticated;
grant execute on function public.record_revenuecat_purchase(text, uuid, text, numeric, text) to service_role;

revoke all on function public.redeem_purchase(text) from public, anon;
grant execute on function public.redeem_purchase(text) to authenticated;

alter function public.check_database_contracts() rename to check_database_contracts_base;
revoke all on function public.check_database_contracts_base() from public, anon, authenticated;
grant execute on function public.check_database_contracts_base() to service_role;

create or replace function public.check_database_contracts()
returns jsonb
language sql
security definer
set search_path = public, cron, pg_temp
as $$
  select public.check_database_contracts_base() || jsonb_build_object(
    'purchase_event_id_unique',
      exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'purchases_revenuecat_event_id'),
    'purchase_recording_private',
      not has_function_privilege('authenticated', 'public.record_revenuecat_purchase(text,uuid,text,numeric,text)', 'execute'),
    'purchase_redemption_authenticated',
      has_function_privilege('authenticated', 'public.redeem_purchase(text)', 'execute')
  );
$$;

revoke all on function public.check_database_contracts() from public, anon, authenticated;
grant execute on function public.check_database_contracts() to service_role;

commit;