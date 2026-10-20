begin;

create function one_shot_private.beta_phone_exempt(p_user_id uuid)
returns boolean language sql volatile security definer set search_path = '' as $$
  select one_shot_private.beta_allowed(p_user_id)
    and clock_timestamp() < (select launch_at from public.one_shot_settings where singleton)
    and exists (
      select 1 from auth.users u where u.id = p_user_id
        and u.email_confirmed_at is not null and not coalesce(u.is_anonymous, false)
    );
$$;
revoke all on function one_shot_private.beta_phone_exempt(uuid) from public, anon, authenticated, service_role;

alter table public.one_shot_beta_testers add column is_fixture boolean not null default false;

create or replace function one_shot_private.actor()
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  u auth.users;
  fingerprint_value text;
  claimed_by uuid;
begin
  perform pg_advisory_xact_lock(71024, 1);
  select * into u from auth.users where id = auth.uid();
  if u.id is null or coalesce(u.is_anonymous, false) then
    raise exception 'Verified phone or approved beta account required' using errcode = '42501';
  end if;
  if one_shot_private.is_suspended(u.id) then
    raise exception 'This account is suspended; see your profile for the reason and appeal options' using errcode = '42501';
  end if;
  if (u.phone_confirmed_at is null or coalesce(u.phone, '') = '')
     and not one_shot_private.beta_phone_exempt(u.id) then
    raise exception 'Verify your phone by SMS before participating' using errcode = '42501';
  end if;
  insert into public.one_shot_accounts(user_id) values (u.id) on conflict do nothing;
  if u.phone_confirmed_at is not null and coalesce(u.phone, '') <> '' then
    select encode(extensions.hmac(
      regexp_replace(u.phone, '[^0-9]', '', 'g'), s.secret, 'sha256'), 'hex')
      into fingerprint_value from one_shot_private.identity_secret s;
    insert into one_shot_private.phone_claims(fingerprint, user_id)
      values (fingerprint_value, u.id) on conflict do nothing;
    select user_id into claimed_by from one_shot_private.phone_claims where fingerprint = fingerprint_value;
    if claimed_by <> u.id then
      raise exception 'This verified number is already bound to an account; contact support' using errcode = '42501';
    end if;
  end if;
  insert into public.users(id, username)
    values (u.id, 'one_' || replace(u.id::text, '-', '')) on conflict (id) do nothing;
  return u.id;
end;
$$;

create or replace function one_shot_private.is_business(p_user uuid)
returns boolean language sql volatile security definer set search_path = '' as $$
  select exists (
    select 1 from public.one_shot_business_approvals b join auth.users u on u.id = b.user_id
    where b.user_id = p_user and u.email_confirmed_at is not null
      and ((u.phone_confirmed_at is not null and coalesce(u.phone, '') <> '')
        or one_shot_private.beta_phone_exempt(u.id))
      and not coalesce(u.is_anonymous, false)
  );
$$;

create or replace function one_shot_private.warn_next()
returns void language plpgsql security definer set search_path = '' as $$
declare
  current_entry public.one_shot_entries;
  next_entry public.one_shot_entries;
  message_id uuid;
begin
  perform pg_advisory_xact_lock(71024, 1);
  select * into current_entry from public.one_shot_entries
    where status = 'active' and deadline > clock_timestamp();
  if current_entry.id is not null then
    select entry.* into next_entry
    from public.one_shot_entries entry
    join auth.users account_user on account_user.id = entry.user_id
    join public.one_shot_accounts account on account.user_id = entry.user_id
    where entry.status = 'waiting' and not coalesce(account_user.is_anonymous, false)
      and (one_shot_private.is_business(entry.user_id)
        or ((account_user.phone_confirmed_at is not null and coalesce(account_user.phone, '') <> ''
          or one_shot_private.beta_phone_exempt(entry.user_id)) and account.consumed_at is null))
    order by entry.ticket limit 1;
  end if;
  update public.push_outbox outbox set expires_at = clock_timestamp()
    from one_shot_private.prewarnings warning
    where outbox.id = warning.outbox_id and outbox.sent_at is null
      and outbox.expires_at > clock_timestamp()
      and (warning.predecessor_id is distinct from current_entry.id
        or warning.entry_id is distinct from next_entry.id);
  if current_entry.id is null or next_entry.id is null then return; end if;
  if exists (select 1 from one_shot_private.prewarnings
    where predecessor_id = current_entry.id and entry_id = next_entry.id) then return; end if;
  insert into public.push_outbox(user_id, title, body, expires_at)
    values (next_entry.user_id, 'ONE: Du bist als Naechstes dran!',
      'Mach dich bereit. Sobald der aktuelle Shot endet, starten deine 60 Sekunden automatisch. Es kann sofort weitergehen.',
      current_entry.deadline)
    returning id into message_id;
  insert into one_shot_private.prewarnings(predecessor_id, entry_id, outbox_id)
    values (current_entry.id, next_entry.id, message_id);
end;
$$;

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
          or ((account_user.phone_confirmed_at is not null and coalesce(account_user.phone, '') <> ''
            or one_shot_private.beta_phone_exempt(account_user.id)) and account.consumed_at is null))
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

create function public.beta_reset_testers(p_user_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(71024, 1);
  if coalesce(array_length(p_user_ids, 1), 0) < 1 or array_length(p_user_ids, 1) > 30
     or (select count(distinct id) from unnest(p_user_ids) as ids(id)) <> array_length(p_user_ids, 1)
     or one_shot_private.beta_active() or one_shot_private.e2e_active()
     or clock_timestamp() >= (select launch_at from public.one_shot_settings where singleton)
     or (select test_trade_enabled from public.one_shot_settings where singleton) then
    raise exception 'Pause beta and test trade before resetting a bounded set of testers' using errcode = '42501';
  end if;
  if exists (
    select 1 from unnest(p_user_ids) as ids(id)
    left join public.one_shot_beta_testers tester on tester.user_id = ids.id
    left join auth.users account_user on account_user.id = ids.id
    where tester.user_id is null or account_user.id is null
      or (not tester.is_fixture and (account_user.phone_confirmed_at is not null
        or coalesce(account_user.phone, '') <> ''))
  ) or exists (
    select 1 from public.one_shot_beta_testers tester where tester.user_id <> all(p_user_ids)
  ) or exists (
    select 1 from public.one_shot_entries entry
    where entry.status in ('waiting', 'offered', 'active') and entry.user_id <> all(p_user_ids)
  ) then
    raise exception 'Reset is limited to enrolled phone-free testers and marked fixtures; unrelated turns must finish first' using errcode = '42501';
  end if;
  delete from public.one_shot_moderation_log
    where subject_user_id = any(p_user_ids) or actor_id = any(p_user_ids);
  delete from public.one_shot_appeals
    where user_id = any(p_user_ids)
       or photo_id in (select id from public.one_shot_photos where user_id = any(p_user_ids));
  delete from public.one_shot_reports
    where reporter_id = any(p_user_ids)
       or photo_id in (select id from public.one_shot_photos where user_id = any(p_user_ids));
  delete from public.one_shot_blocks where blocker_id = any(p_user_ids) or blocked_id = any(p_user_ids);
  delete from public.one_shot_suspensions where user_id = any(p_user_ids);
  delete from public.one_shot_photo_scans where user_id = any(p_user_ids);
  delete from public.one_shot_brand_asset_assignments where owner_id = any(p_user_ids);
  delete from public.one_shot_brand_broadcasts where owner_id = any(p_user_ids);
  delete from public.one_shot_brand_asset_reviews where moderator_id = any(p_user_ids)
    or asset_id in (select id from public.one_shot_brand_assets where owner_id = any(p_user_ids));
  delete from public.one_shot_brand_assets where owner_id = any(p_user_ids);
  delete from public.one_shot_engagements where user_id = any(p_user_ids)
    or photo_id in (select id from public.one_shot_photos where user_id = any(p_user_ids));
  delete from public.one_shot_trade_authorizations
    where buyer_id = any(p_user_ids)
       or listing_id in (select id from public.one_shot_listings where seller_id = any(p_user_ids));
  delete from public.one_shot_photos where user_id = any(p_user_ids);
  delete from public.one_shot_listings where seller_id = any(p_user_ids);
  delete from public.one_shot_entries where user_id = any(p_user_ids);
  delete from public.push_outbox where user_id = any(p_user_ids);
  delete from one_shot_private.phone_claims where user_id in (
    select user_id from public.one_shot_beta_testers
    where is_fixture and user_id = any(p_user_ids)
  );
  delete from public.one_shot_accounts where user_id = any(p_user_ids);
end;
$$;
revoke all on function public.beta_reset_testers(uuid[]) from public, anon, authenticated;
grant execute on function public.beta_reset_testers(uuid[]) to service_role;

create function public.beta_seed_market(p_fixture_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(71024, 1);
  if coalesce(array_length(p_fixture_ids, 1), 0) <> 11
     or (select count(distinct id) from unnest(p_fixture_ids) as ids(id)) <> 11
     or not one_shot_private.beta_active() or one_shot_private.e2e_active()
     or clock_timestamp() >= (select launch_at from public.one_shot_settings where singleton)
     or not (select test_trade_enabled from public.one_shot_settings where singleton)
     or exists (select 1 from public.one_shot_entries where status in ('waiting', 'offered', 'active')) then
    raise exception 'Market seeding requires eleven fixtures and an empty active beta queue' using errcode = '42501';
  end if;
  if exists (
    select 1 from unnest(p_fixture_ids) as ids(id)
    left join public.one_shot_beta_testers tester on tester.user_id = ids.id
    left join auth.users account_user on account_user.id = ids.id
    where tester.user_id is null or not tester.is_fixture or tester.expires_at <= clock_timestamp()
      or account_user.id is null or account_user.email not like 'beta-fixture-%@e2e.invalid'
      or account_user.phone_confirmed_at is null or coalesce(account_user.phone, '') = ''
  ) then
    raise exception 'Market fixtures must be approved, temporary and phone-confirmed' using errcode = '42501';
  end if;
  insert into public.one_shot_accounts(user_id)
    select fixture.id from unnest(p_fixture_ids) as fixture(id) on conflict do nothing;
  insert into public.one_shot_entries(user_id)
    select fixture.id from unnest(p_fixture_ids) with ordinality as fixture(id, position)
    order by fixture.position;
end;
$$;
revoke all on function public.beta_seed_market(uuid[]) from public, anon, authenticated;
grant execute on function public.beta_seed_market(uuid[]) to service_role;

commit;