begin;

alter table public.users enable row level security;
alter table public.queue enable row level security;
alter table public.slots enable row level security;
alter table public.photos enable row level security;

alter table public.photos add column if not exists latitude double precision;
alter table public.photos add column if not exists longitude double precision;

create table if not exists public.push_tokens (
  user_id uuid primary key references public.users(id) on delete cascade,
  token text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.photo_locations (
  photo_id uuid primary key references public.photos(id) on delete cascade,
  latitude double precision not null,
  longitude double precision not null
);

create table if not exists public.push_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  error text
);

alter table public.push_tokens enable row level security;
alter table public.photo_locations enable row level security;
alter table public.push_outbox enable row level security;

insert into public.push_tokens (user_id, token)
select id, device_token
from public.users
where device_token is not null
on conflict (user_id) do update
set token = excluded.token,
    updated_at = now();

insert into public.photo_locations (photo_id, latitude, longitude)
select id, latitude, longitude
from public.photos
where latitude is not null and longitude is not null
on conflict (photo_id) do nothing;

update public.photos
set latitude = round(latitude::numeric, 2)::double precision,
    longitude = round(longitude::numeric, 2)::double precision
where latitude is not null and longitude is not null;

drop index if exists public.one_active_slot;

create unique index if not exists one_active_queue_entry_per_user
  on public.queue (user_id)
  where status in ('waiting', 'notified', 'active');

create unique index if not exists one_active_slot
  on public.slots ((status))
  where status = 'active';

create index if not exists queue_next_waiting
  on public.queue (position, created_at)
  where status = 'waiting';

create index if not exists queue_notification_expiry
  on public.queue (expires_at)
  where status = 'notified';

drop policy if exists "Users can insert own profile" on public.users;
drop policy if exists "Users can read own profile" on public.users;
drop policy if exists "Users can update own profile" on public.users;
drop policy if exists "Anyone can read usernames" on public.users;
drop policy if exists "Users can join queue" on public.queue;
drop policy if exists "Anyone can read queue" on public.queue;
drop policy if exists "Users can update own queue entry" on public.queue;
drop policy if exists "Users can delete own queue entry" on public.queue;
drop policy if exists "Users can create own slot" on public.slots;
drop policy if exists "Anyone can read slots" on public.slots;
drop policy if exists "Users can update own slot" on public.slots;
drop policy if exists "Users can insert own photos" on public.photos;
drop policy if exists "Anyone can read photos" on public.photos;

create policy "Users can insert own profile"
  on public.users for insert to authenticated
  with check (auth.uid() = id);

create policy "Users can read own profile"
  on public.users for select to authenticated
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.users for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Authenticated users can read queue"
  on public.queue for select to authenticated
  using (true);

create policy "Authenticated users can read slots"
  on public.slots for select to authenticated
  using (true);

create policy "Authenticated users can read public photos"
  on public.photos for select to authenticated
  using (true);

create or replace view public.photo_feed
with (security_invoker = false)
as
select
  p.id,
  p.slot_id,
  p.user_id,
  p.storage_url,
  p.city,
  p.country,
  p.latitude,
  p.longitude,
  p.view_count,
  p.sponsored,
  p.taken_at,
  u.username
from public.photos p
join public.users u on u.id = p.user_id;

revoke all on public.photo_feed from public, anon;
grant select on public.photo_feed to authenticated;

create or replace function public.advance_queue_internal()
returns public.queue
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  next_entry public.queue;
begin
  update public.queue
  set status = 'expired'
  where status = 'notified'
    and expires_at <= now();

  if exists (select 1 from public.slots where status = 'active')
     or exists (
       select 1 from public.queue
       where status = 'notified' and expires_at > now()
     ) then
    return null;
  end if;

  select * into next_entry
  from public.queue
  where status = 'waiting'
  order by position, created_at
  for update skip locked
  limit 1;

  if next_entry.id is null then
    return null;
  end if;

  update public.queue
  set status = 'notified',
      notified_at = now(),
      expires_at = now() + interval '30 seconds'
  where id = next_entry.id
  returning * into next_entry;

  insert into public.push_outbox (user_id, title, body)
  values (next_entry.user_id, 'Du bist dran!', 'Oeffne die App und mach dein Foto!');

  return next_entry;
end;
$$;

revoke all on function public.advance_queue_internal() from public, anon, authenticated;

create or replace function public.refresh_queue()
returns public.queue
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_entry public.queue;
begin
  perform pg_advisory_xact_lock(hashtext('one-app-queue'));
  current_entry := public.advance_queue_internal();

  if current_entry.id is not null then
    return current_entry;
  end if;

  select * into current_entry
  from public.queue
  where status in ('notified', 'active')
  order by created_at
  limit 1;

  return current_entry;
end;
$$;

create or replace function public.join_queue()
returns public.queue
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
  entry public.queue;
  next_position integer;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('one-app-queue'));
  perform public.advance_queue_internal();

  select * into entry
  from public.queue
  where user_id = caller_id
    and status in ('waiting', 'notified', 'active')
  order by created_at desc
  limit 1;

  if entry.id is not null then
    return entry;
  end if;

  select coalesce(max(position), 0) + 1 into next_position
  from public.queue;

  insert into public.queue (user_id, position, status)
  values (caller_id, next_position, 'waiting')
  returning * into entry;

  perform public.advance_queue_internal();

  select * into entry from public.queue where id = entry.id;
  return entry;
end;
$$;

create or replace function public.leave_queue()
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
  changed boolean;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('one-app-queue'));

  update public.queue
  set status = 'expired'
  where user_id = caller_id
    and status in ('waiting', 'notified');

  changed := found;
  perform public.advance_queue_internal();
  return changed;
end;
$$;

create or replace function public.activate_slot(p_queue_id uuid)
returns public.slots
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
  entry public.queue;
  new_slot public.slots;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('one-app-queue'));
  perform public.advance_queue_internal();

  select * into entry
  from public.queue
  where id = p_queue_id
  for update;

  if entry.user_id is distinct from caller_id
     or entry.status <> 'notified'
     or entry.expires_at <= now() then
    raise exception 'Queue entry is not activatable' using errcode = '42501';
  end if;

  if exists (select 1 from public.slots where status = 'active') then
    raise exception 'A slot is already active' using errcode = '23505';
  end if;

  insert into public.slots (
    user_id, queue_id, status, started_at, timer_secs, extended_secs
  ) values (
    caller_id, entry.id, 'active', now(), 60, 0
  ) returning * into new_slot;

  update public.queue
  set status = 'active'
  where id = entry.id;

  return new_slot;
end;
$$;

create or replace function public.finish_slot(
  p_slot_id uuid,
  p_storage_url text default null,
  p_city text default null,
  p_country text default null,
  p_latitude double precision default null,
  p_longitude double precision default null
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
  current_slot public.slots;
  new_photo_id uuid;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('one-app-queue'));

  select * into current_slot
  from public.slots
  where id = p_slot_id
  for update;

  if current_slot.user_id is distinct from caller_id then
    raise exception 'Slot does not belong to caller' using errcode = '42501';
  end if;

  if current_slot.status <> 'active' then
    return false;
  end if;

  if p_storage_url is not null then
    if position('/object/public/photos/' || caller_id::text || '/' in p_storage_url) = 0 then
      raise exception 'Photo URL does not belong to caller' using errcode = '42501';
    end if;

    insert into public.photos (
      slot_id, user_id, storage_url, city, country, latitude, longitude, taken_at
    ) values (
      current_slot.id,
      caller_id,
      p_storage_url,
      p_city,
      p_country,
      case when p_latitude is null then null else round(p_latitude::numeric, 2)::double precision end,
      case when p_longitude is null then null else round(p_longitude::numeric, 2)::double precision end,
      now()
    ) returning id into new_photo_id;

    if p_latitude is not null and p_longitude is not null then
      insert into public.photo_locations (photo_id, latitude, longitude)
      values (new_photo_id, p_latitude, p_longitude);
    end if;
  end if;

  update public.slots
  set status = 'completed', ended_at = now()
  where id = current_slot.id;

  update public.queue
  set status = 'completed'
  where id = current_slot.queue_id;

  perform public.advance_queue_internal();
  return true;
end;
$$;

create or replace function public.register_push_token(p_token text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
begin
  if caller_id is null or nullif(trim(p_token), '') is null then
    raise exception 'Authentication and token required' using errcode = '42501';
  end if;

  insert into public.push_tokens (user_id, token, updated_at)
  values (caller_id, p_token, now())
  on conflict (user_id) do update
  set token = excluded.token,
      updated_at = now();

  return true;
end;
$$;

revoke all on function public.join_queue() from public, anon;
revoke all on function public.refresh_queue() from public, anon;
revoke all on function public.leave_queue() from public, anon;
revoke all on function public.activate_slot(uuid) from public, anon;
revoke all on function public.finish_slot(uuid, text, text, text, double precision, double precision) from public, anon;
revoke all on function public.register_push_token(text) from public, anon;

grant execute on function public.join_queue() to authenticated;
grant execute on function public.refresh_queue() to authenticated;
grant execute on function public.leave_queue() to authenticated;
grant execute on function public.activate_slot(uuid) to authenticated;
grant execute on function public.finish_slot(uuid, text, text, text, double precision, double precision) to authenticated;
grant execute on function public.register_push_token(text) to authenticated;

drop policy if exists "Fotos sind oeffentlich" on storage.objects;
drop policy if exists "Fotos sind öffentlich" on storage.objects;
drop policy if exists "Authentifizierte User koennen Fotos hochladen" on storage.objects;
drop policy if exists "Authentifizierte User können Fotos hochladen" on storage.objects;

create policy "Public photo files are readable"
  on storage.objects for select
  using (bucket_id = 'photos');

create policy "Users upload to own photo folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users delete from own photo folder"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

alter table public.users drop column if exists device_token;

commit;