begin;

create table public.one_shot_settings (
  singleton boolean primary key default true check (singleton),
  launch_at timestamptz not null
);
insert into public.one_shot_settings(singleton, launch_at)
values (true, make_timestamptz(2027, 1, 1, 0, 1, 0, 'Europe/Zurich'))
on conflict (singleton) do nothing;
alter table public.one_shot_settings enable row level security;
revoke all on public.one_shot_settings from public, anon, authenticated;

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
  if clock_timestamp() < (select launch_at from public.one_shot_settings where singleton) then return; end if;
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

create or replace function public.one_shot_state()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid;
  account_data jsonb;
  entry_data jsonb;
  eligible boolean := false;
  launch_time timestamptz;
begin
  select launch_at into launch_time from public.one_shot_settings where singleton;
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
      'sold', coalesce(a.sold_at is not null, false), 'bought', coalesce(a.bought_at is not null, false))
      into account_data from (select 1) dummy left join public.one_shot_accounts a on a.user_id = actor_id;
    select jsonb_build_object('id', e.id, 'status', e.status,
      'position', case when e.status = 'waiting' then (
        select count(*) + 1 from public.one_shot_entries ahead where ahead.status = 'waiting' and ahead.ticket < e.ticket
      ) else null end, 'offered_until', e.offered_until, 'deadline', e.deadline)
      into entry_data from public.one_shot_entries e
      where user_id = actor_id and status in ('waiting', 'offered', 'active');
  end if;
  return jsonb_build_object('server_now', clock_timestamp(), 'launch_at', launch_time,
    'account', account_data, 'entry', entry_data,
    'waiting_count', (select count(*) from public.one_shot_entries where status = 'waiting'));
end;
$$;

create or replace function public.join_one_shot()
returns void language plpgsql security definer set search_path = '' as $$
declare actor_id uuid := one_shot_private.actor();
begin
  if clock_timestamp() < (select launch_at from public.one_shot_settings where singleton) then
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
    raise exception 'Queue join limit reached; try again later';
  end if;
  insert into public.one_shot_entries(user_id) values (actor_id);
  perform one_shot_private.advance();
  perform public.dispatch_pending_pushes();
end;
$$;

commit;