begin;

-- ============================================================================
-- P0: Global One-Shot E2E test basis (fail-closed, operator-gated)
--
-- This migration adds a time-boxed, operator-gated E2E path so the full
-- One-Shot flow (queue, 60s slot, photo publish, vote/view, market settlement)
-- can be exercised end-to-end against the cloud BEFORE launch (01.01.2027).
--
-- Security model (defense in depth, all gates must hold, fail-closed):
--   1. Edge Function `one-shot-e2e` verifies: operator JWT + x-e2e-secret +
--      dev project ref + DB flag.
--   2. DB functions below are only executable by service_role AND only while
--      the E2E flag is enabled and inside its time window.
--
-- No permanent change to launch_at. The E2E window is set/cleared by the
-- Edge Function at run start/end and auto-expires (fail-closed) if the run
-- crashes.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. E2E operator registry (separate from sponsor_operators)
-- ----------------------------------------------------------------------------
create table public.one_shot_e2e_operators (
  user_id uuid primary key references auth.users(id),
  added_at timestamptz not null default clock_timestamp()
);
alter table public.one_shot_e2e_operators enable row level security;
revoke all on public.one_shot_e2e_operators from public, anon, authenticated;
grant select, insert, delete on public.one_shot_e2e_operators to service_role;

-- ----------------------------------------------------------------------------
-- 2. E2E flag + time window on the settings singleton
-- ----------------------------------------------------------------------------
alter table public.one_shot_settings
  add column if not exists e2e_enabled boolean not null default false,
  add column if not exists e2e_enabled_until timestamptz;
grant select, update on public.one_shot_settings to service_role;

-- Read-only access for the E2E function to verify tickets, counters, and the
-- post-cleanup inventory. No write grants are added here; all mutations go
-- through the security-definer helpers below or the real user-scoped RPCs.
grant select on public.one_shot_entries, public.one_shot_accounts, public.one_shot_photos
  to service_role;

-- ----------------------------------------------------------------------------
-- 3. E2E active helper (hidden from all roles; only postgres-owned security
--    definer functions may call it)
-- ----------------------------------------------------------------------------
create function one_shot_private.e2e_active()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.one_shot_settings s
    where s.singleton and s.e2e_enabled and s.e2e_enabled_until > clock_timestamp()
  );
$$;
revoke all on function one_shot_private.e2e_active() from public, anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 4. Gated market settlement (simulated, provider-free, fail-closed)
--    Only service_role may call it, and only while the E2E window is active.
--    It reuses the exact production swap_positions logic.
-- ----------------------------------------------------------------------------
create function public.e2e_fulfill_one_shot_trade(p_authorization_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not one_shot_private.e2e_active() then
    raise exception 'E2E settlement is not active' using errcode = '42501';
  end if;
  perform one_shot_private.swap_positions(p_authorization_id);
end;
$$;
revoke all on function public.e2e_fulfill_one_shot_trade(uuid) from public, anon, authenticated;
grant execute on function public.e2e_fulfill_one_shot_trade(uuid) to service_role;

-- ----------------------------------------------------------------------------
-- 5. E2E cleanup helper (security definer so it can reach one_shot_private.
--    phone_claims, which service_role cannot touch directly). Deletes all DB
--    rows for the given fixture users in FK-safe order.
-- ----------------------------------------------------------------------------
create function public.e2e_cleanup(p_user_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not one_shot_private.e2e_active() then
    raise exception 'E2E cleanup is not active' using errcode = '42501';
  end if;
  delete from public.one_shot_engagements where user_id = any(p_user_ids);
  delete from public.one_shot_trade_authorizations
    where buyer_id = any(p_user_ids)
       or listing_id in (select id from public.one_shot_listings where seller_id = any(p_user_ids));
  delete from public.one_shot_photos where user_id = any(p_user_ids);
  delete from public.one_shot_listings where seller_id = any(p_user_ids);
  delete from public.one_shot_entries where user_id = any(p_user_ids);
  delete from one_shot_private.phone_claims where user_id = any(p_user_ids);
  delete from public.one_shot_business_approvals where user_id = any(p_user_ids);
  delete from public.one_shot_accounts where user_id = any(p_user_ids);
end;
$$;
revoke all on function public.e2e_cleanup(uuid[]) from public, anon, authenticated;
grant execute on function public.e2e_cleanup(uuid[]) to service_role;

-- ----------------------------------------------------------------------------
-- 6. Patch advance(): honor the E2E window (activate slots during E2E even
--    before launch_at). Everything else is byte-identical to the current
--    production version.
-- ----------------------------------------------------------------------------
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
     and not one_shot_private.e2e_active() then return; end if;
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

-- ----------------------------------------------------------------------------
-- 7. Patch join_one_shot(): allow joining during the E2E window even before
--    launch_at. Everything else is byte-identical to the current production
--    version.
-- ----------------------------------------------------------------------------
create or replace function public.join_one_shot()
returns void language plpgsql security definer set search_path = '' as $$
declare actor_id uuid := one_shot_private.actor();
begin
  if clock_timestamp() < (select launch_at from public.one_shot_settings where singleton)
     and not one_shot_private.e2e_active() then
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

commit;
