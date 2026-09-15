begin;

do $$
begin
  perform pg_advisory_xact_lock(71024, 1);
  if exists (select 1 from public.one_shot_entries where status in ('offered', 'active')) then
    raise exception 'Finish existing one-shot turns before deploying direct handoff';
  end if;
end;
$$;

create table one_shot_private.prewarnings (
  predecessor_id uuid not null references public.one_shot_entries(id) on delete cascade,
  entry_id uuid not null references public.one_shot_entries(id) on delete cascade,
  outbox_id uuid not null references public.push_outbox(id) on delete cascade,
  primary key (predecessor_id, entry_id)
);
revoke all on one_shot_private.prewarnings from public, anon, authenticated, service_role;

create function one_shot_private.warn_next()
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
        or (account_user.phone_confirmed_at is not null and coalesce(account_user.phone, '') <> ''
          and account.consumed_at is null))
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

create function one_shot_private.warn_after_queue_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform one_shot_private.warn_next();
  return null;
end;
$$;

create trigger one_shot_prewarn_on_queue_change
  after insert or update or delete on public.one_shot_entries
  for each statement execute function one_shot_private.warn_after_queue_change();

create or replace function one_shot_private.advance()
returns void language plpgsql security definer set search_path = '' as $$
declare
  next_entry public.one_shot_entries;
  capture_end timestamptz;
begin
  perform pg_advisory_xact_lock(71024, 1);
  update public.one_shot_entries set status = 'expired', ended_at = clock_timestamp()
    where status = 'active' and deadline <= clock_timestamp();
  update public.one_shot_listings listing set status = 'expired', closed_at = clock_timestamp()
    where status = 'open' and not exists (
      select 1 from public.one_shot_entries entry where entry.id = listing.entry_id and entry.status = 'waiting'
    );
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
        'Deine 60 Sekunden fuer Aufnahme oder Upload laufen bereits. Jetzt oeffnen und veroeffentlichen. Verpassen verbraucht deinen Shot.',
        capture_end);
    return;
  end loop;
end;
$$;

create or replace function public.accept_one_shot()
returns void language plpgsql security definer set search_path = '' as $$
declare actor_id uuid := one_shot_private.actor();
begin
  if exists (select 1 from public.one_shot_entries
    where user_id = actor_id and status = 'active' and deadline > clock_timestamp()) then return; end if;
  raise exception 'No active shot. Turns now start automatically.' using errcode = 'P0001';
end;
$$;

create or replace function public.leave_one_shot()
returns void language plpgsql security definer set search_path = '' as $$
declare actor_id uuid := one_shot_private.actor();
begin
  perform one_shot_private.advance();
  update public.one_shot_entries set status = 'cancelled', ended_at = clock_timestamp()
    where user_id = actor_id and status = 'waiting';
  perform one_shot_private.advance();
  perform public.dispatch_pending_pushes();
end;
$$;

revoke all on function one_shot_private.warn_next(), one_shot_private.warn_after_queue_change()
  from public, anon, authenticated, service_role;

commit;