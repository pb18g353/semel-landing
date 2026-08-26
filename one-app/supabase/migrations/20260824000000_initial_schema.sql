begin;

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  device_token text,
  active_from time not null default '08:00:00',
  active_until time not null default '22:00:00',
  timezone text not null default 'Europe/Zurich',
  created_at timestamptz not null default now()
);

create table if not exists public.queue (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  position integer not null check (position > 0),
  status text not null default 'waiting'
    check (status in ('waiting', 'notified', 'active', 'expired', 'completed')),
  notified_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.slots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  queue_id uuid not null references public.queue(id) on delete cascade,
  status text not null default 'active'
    check (status in ('active', 'completed', 'expired')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  extended_secs integer not null default 0 check (extended_secs >= 0),
  timer_secs integer not null default 60 check (timer_secs > 0)
);

create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.slots(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  storage_url text not null,
  city text,
  country text,
  latitude double precision,
  longitude double precision,
  view_count integer not null default 0 check (view_count >= 0),
  sponsored boolean not null default false,
  taken_at timestamptz not null default now()
);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  type text not null check (type in ('skip_one', 'skip_top', 'extend')),
  amount_chf numeric(6, 2) not null check (amount_chf >= 0),
  revenuecat_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.sponsored_slots (
  id uuid primary key default gen_random_uuid(),
  brand_name text not null,
  challenge_text text not null,
  photo_id uuid references public.photos(id) on delete set null,
  booked_at timestamptz not null default now(),
  price_chf numeric(8, 2) not null check (price_chf >= 0)
);

alter table public.users enable row level security;
alter table public.queue enable row level security;
alter table public.slots enable row level security;
alter table public.photos enable row level security;
alter table public.purchases enable row level security;
alter table public.sponsored_slots enable row level security;

do $$
declare
  realtime_table text;
begin
  foreach realtime_table in array array['photos', 'queue', 'slots']
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = realtime_table
    ) then
      execute format(
        'alter publication supabase_realtime add table public.%I',
        realtime_table
      );
    end if;
  end loop;
end;
$$;

insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do update
set public = excluded.public;

commit;