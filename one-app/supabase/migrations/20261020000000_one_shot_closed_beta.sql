begin;

-- Closed, expiring beta access. Only the service role can enrol testers.
alter table public.one_shot_settings add column beta_enabled_until timestamptz;

create table public.one_shot_beta_testers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  added_at timestamptz not null default clock_timestamp()
);
alter table public.one_shot_beta_testers enable row level security;
revoke all on public.one_shot_beta_testers from public, anon, authenticated;
grant select, insert, update, delete on public.one_shot_beta_testers to service_role;

create function one_shot_private.beta_active()
returns boolean language sql volatile security definer set search_path = '' as $$
  select exists (
    select 1 from public.one_shot_settings
    where singleton and beta_enabled_until > clock_timestamp()
  );
$$;

create function one_shot_private.beta_allowed(p_user_id uuid)
returns boolean language sql volatile security definer set search_path = '' as $$
  select one_shot_private.beta_active() and exists (
    select 1 from public.one_shot_beta_testers
    where user_id = p_user_id and expires_at > clock_timestamp()
  );
$$;
revoke all on function one_shot_private.beta_active(), one_shot_private.beta_allowed(uuid)
  from public, anon, authenticated, service_role;

-- The worker must keep handing off while a beta window is open; joining is
-- checked separately per user, so this does not open the queue to everyone.
create or replace function one_shot_private.advance()
returns void language plpgsql security definer set search_path = '' as $$
declare
  next_entry public.one_shot_entries;
  capture_end timestamptz;
begin
  perform pg_advisory_xact_lock(71024, 1);
  update public.one_shot_accounts account
  set consumed_at = null
  where exists (
    select 1 from public.one_shot_entries entry
    where entry.user_id = account.user_id and entry.status = 'active'
      and entry.deadline <= clock_timestamp()
      and not exists (select 1 from public.one_shot_photos photo where photo.entry_id = entry.id)
  );
  update public.one_shot_entries set status = 'expired', ended_at = clock_timestamp()
    where status = 'active' and deadline <= clock_timestamp();
  update public.one_shot_listings listing set status = 'expired', closed_at = clock_timestamp()
    where status = 'open' and not exists (
      select 1 from public.one_shot_entries entry where entry.id = listing.entry_id and entry.status = 'waiting'
    );
  if clock_timestamp() < (select launch_at from public.one_shot_settings where singleton)
     and not one_shot_private.e2e_active() and not one_shot_private.beta_active() then return; end if;
  if exists (select 1 from public.one_shot_entries where status = 'active') then
    perform one_shot_private.warn_next();
    return;
  end if;
  loop
    select * into next_entry from public.one_shot_entries where status = 'waiting' order by ticket limit 1 for update;
    if not found then return; end if;
    if not exists (
      select 1 from auth.users account_user join public.one_shot_accounts account on account.user_id = account_user.id
      where account_user.id = next_entry.user_id and not coalesce(account_user.is_anonymous, false)
        and (one_shot_private.is_business(account_user.id)
          or (account_user.phone_confirmed_at is not null and coalesce(account_user.phone, '') <> ''
            and account.consumed_at is null))
    ) then
      update public.one_shot_entries set status = 'expired', ended_at = clock_timestamp() where id = next_entry.id;
      update public.one_shot_listings set status = 'expired', closed_at = clock_timestamp()
        where entry_id = next_entry.id and status = 'open';
      continue;
    end if;
    capture_end := clock_timestamp() + interval '60 seconds';
    update public.one_shot_accounts set consumed_at = coalesce(consumed_at, clock_timestamp())
      where user_id = next_entry.user_id;
    update public.one_shot_entries set status = 'active', offered_until = null, deadline = capture_end
      where id = next_entry.id;
    update public.one_shot_listings set status = 'expired', closed_at = clock_timestamp()
      where entry_id = next_entry.id and status = 'open';
    insert into public.push_outbox(user_id, title, body, expires_at)
      values (next_entry.user_id, 'ONE: Dein Shot laeuft!',
        'Deine 60 Sekunden fuer Aufnahme oder Upload laufen bereits. Jetzt oeffnen und veroeffentlichen.',
        capture_end);
    return;
  end loop;
end;
$$;

create or replace function public.join_one_shot()
returns void language plpgsql security definer set search_path = '' as $$
declare actor_id uuid := one_shot_private.actor();
begin
  if clock_timestamp() < (select launch_at from public.one_shot_settings where singleton)
     and not one_shot_private.e2e_active() and not one_shot_private.beta_allowed(actor_id) then
    raise exception 'ONE SHOT has not launched yet' using errcode = 'P0001';
  end if;
  perform one_shot_private.advance();
  if exists (select 1 from public.one_shot_entries where user_id = actor_id and status in ('waiting', 'offered', 'active')) then
    return;
  end if;
  if not one_shot_private.is_business(actor_id)
     and exists (select 1 from public.one_shot_accounts where user_id = actor_id and consumed_at is not null) then
    raise exception 'Your lifetime shot has already been used' using errcode = '42501';
  end if;
  if (select count(*) from public.one_shot_entries where user_id = actor_id and created_at > clock_timestamp() - interval '1 hour') >= 10 then
    raise exception 'Queue join limit reached; try again later' using errcode = 'P0001';
  end if;
  insert into public.one_shot_entries(user_id) values (actor_id);
  perform one_shot_private.advance();
  perform public.dispatch_pending_pushes();
end;
$$;

-- Keep the existing pricing, settlement and payment-gate checks intact.
-- Revoke the old entry point and expose it only through the guarded wrapper.
alter function public.test_trade_one_shot_position(uuid) rename to test_trade_one_shot_position_internal;
revoke all on function public.test_trade_one_shot_position_internal(uuid) from public, anon, authenticated;

create function public.test_trade_one_shot_position(p_listing_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  buyer_id uuid := one_shot_private.actor();
  seller_account_id uuid;
begin
  if not one_shot_private.e2e_active() then
    select listing.seller_id into seller_account_id
      from public.one_shot_listings listing where listing.id = p_listing_id;
    if not one_shot_private.beta_allowed(buyer_id)
       or not one_shot_private.beta_allowed(seller_account_id) then
      raise exception 'Test trade is not available to this account' using errcode = '42501';
    end if;
  end if;
  return public.test_trade_one_shot_position_internal(p_listing_id);
end;
$$;
revoke all on function public.test_trade_one_shot_position(uuid) from public, anon;
grant execute on function public.test_trade_one_shot_position(uuid) to authenticated;

create or replace function public.one_shot_test_trade_enabled()
returns boolean language sql volatile security definer set search_path = '' as $$
  select coalesce((select test_trade_enabled from public.one_shot_settings where singleton), false)
    and (one_shot_private.e2e_active() or one_shot_private.beta_allowed(auth.uid()));
$$;

commit;