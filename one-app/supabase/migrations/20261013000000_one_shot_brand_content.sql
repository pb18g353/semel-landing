begin;

create table public.one_shot_brand_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.one_shot_accounts(user_id) on delete cascade,
  media_type text not null check (media_type in ('photo', 'video')),
  storage_path text generated always as (
    'brand/' || owner_id::text || '/' || id::text || case media_type when 'photo' then '.jpg' else '.mp4' end
  ) stored unique,
  declared_size_bytes bigint not null check (declared_size_bytes between 1 and 52428800),
  declared_duration_ms integer,
  status text not null default 'uploading'
    check (status in ('uploading', 'pending_review', 'ready', 'rejected', 'retired')),
  created_at timestamptz not null default clock_timestamp(),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.one_shot_moderators(user_id),
  review_note text check (review_note is null or length(review_note) <= 1000),
  unique (id, owner_id),
  check (
    (media_type = 'photo' and declared_duration_ms is null)
    or (media_type = 'video' and declared_duration_ms between 1 and 30000)
  )
);
create index one_shot_brand_assets_owner on public.one_shot_brand_assets(owner_id, created_at desc);
create index one_shot_brand_assets_review on public.one_shot_brand_assets(created_at)
  where status = 'pending_review';

create table public.one_shot_brand_asset_assignments (
  entry_id uuid primary key references public.one_shot_entries(id) on delete cascade,
  asset_id uuid not null,
  owner_id uuid not null references public.one_shot_accounts(user_id) on delete cascade,
  assigned_at timestamptz not null default clock_timestamp(),
  foreign key (asset_id, owner_id)
    references public.one_shot_brand_assets(id, owner_id) on delete cascade
);
create index one_shot_brand_asset_assignments_asset on public.one_shot_brand_asset_assignments(asset_id);

create table public.one_shot_brand_asset_reviews (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.one_shot_brand_assets(id) on delete cascade,
  moderator_id uuid not null references public.one_shot_moderators(user_id),
  decision text not null check (decision in ('ready', 'rejected')),
  note text check (note is null or length(note) <= 1000),
  created_at timestamptz not null default clock_timestamp()
);
create index one_shot_brand_asset_reviews_asset on public.one_shot_brand_asset_reviews(asset_id, created_at desc);

create table public.one_shot_brand_broadcasts (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null unique references public.one_shot_entries(id) on delete cascade,
  asset_id uuid references public.one_shot_brand_assets(id),
  owner_id uuid not null references public.one_shot_accounts(user_id) on delete cascade,
  media_type text not null check (media_type in ('photo', 'video')),
  storage_bucket text not null check (storage_bucket in ('one-shot-brand-media', 'one-shot-photos')),
  storage_path text not null,
  started_at timestamptz not null,
  visible_until timestamptz not null,
  ended_at timestamptz,
  check (visible_until > started_at),
  check (ended_at is null or ended_at >= started_at)
);
create index one_shot_brand_broadcasts_active on public.one_shot_brand_broadcasts(visible_until)
  where ended_at is null;

alter table public.one_shot_brand_assets enable row level security;
alter table public.one_shot_brand_asset_assignments enable row level security;
alter table public.one_shot_brand_asset_reviews enable row level security;
alter table public.one_shot_brand_broadcasts enable row level security;
revoke all on table public.one_shot_brand_assets,
  public.one_shot_brand_asset_assignments, public.one_shot_brand_asset_reviews,
  public.one_shot_brand_broadcasts
  from public, anon, authenticated, service_role;
grant select on public.one_shot_brand_assets, public.one_shot_brand_asset_assignments,
  public.one_shot_brand_asset_reviews, public.one_shot_brand_broadcasts to service_role;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
  values ('one-shot-brand-media', 'one-shot-brand-media', false, 52428800, array['image/jpeg', 'video/mp4'])
  on conflict (id) do update set public = false, file_size_limit = 52428800,
    allowed_mime_types = array['image/jpeg', 'video/mp4'];

create function public.create_one_shot_brand_asset(
  p_media_type text, p_declared_size_bytes bigint, p_declared_duration_ms integer default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := one_shot_private.actor();
  asset_id uuid;
  asset_path text;
begin
  if not one_shot_private.is_business(actor_id) then
    raise exception 'Only approved brands can create brand media' using errcode = '42501';
  end if;
  if p_media_type not in ('photo', 'video') then
    raise exception 'Unsupported brand media type' using errcode = '22023';
  end if;
  if p_declared_size_bytes is null or p_declared_size_bytes < 1 or p_declared_size_bytes > 52428800 then
    raise exception 'Brand media must be between 1 byte and 50 MiB' using errcode = '22023';
  end if;
  if (p_media_type = 'photo' and p_declared_duration_ms is not null)
     or (p_media_type = 'video' and (p_declared_duration_ms is null
       or p_declared_duration_ms < 1 or p_declared_duration_ms > 30000)) then
    raise exception 'Brand video duration must be at most 30 seconds' using errcode = '22023';
  end if;

  insert into public.one_shot_brand_assets(owner_id, media_type, declared_size_bytes, declared_duration_ms)
    values (actor_id, p_media_type, p_declared_size_bytes, p_declared_duration_ms)
    returning id, storage_path into asset_id, asset_path;
  return jsonb_build_object('id', asset_id, 'storage_path', asset_path, 'status', 'uploading');
end;
$$;

create function public.one_shot_brand_upload_allowed(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
    and one_shot_private.is_business(auth.uid())
    and exists (
      select 1 from public.one_shot_brand_assets asset
      where asset.owner_id = auth.uid() and asset.storage_path = p_path and asset.status = 'uploading'
    );
$$;

create policy "Approved brands upload their pending media"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'one-shot-brand-media' and public.one_shot_brand_upload_allowed(name));

create function public.submit_one_shot_brand_asset(p_asset_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := one_shot_private.actor();
  asset public.one_shot_brand_assets;
  uploaded_mime text;
  uploaded_size bigint;
begin
  select * into asset from public.one_shot_brand_assets
    where id = p_asset_id and owner_id = actor_id for update;
  if asset.id is null or asset.status <> 'uploading' then
    raise exception 'Brand media is not awaiting upload' using errcode = 'P0001';
  end if;
  select lower(coalesce(object.metadata ->> 'mimetype', '')),
    nullif(object.metadata ->> 'size', '')::bigint
    into uploaded_mime, uploaded_size
    from storage.objects object
    where object.bucket_id = 'one-shot-brand-media' and object.name = asset.storage_path;
  if not found then
    raise exception 'Brand media upload is incomplete' using errcode = '23503';
  end if;
    if (asset.media_type = 'photo' and uploaded_mime <> 'image/jpeg')
      or (asset.media_type = 'video' and uploaded_mime <> 'video/mp4')
      or uploaded_size is distinct from asset.declared_size_bytes then
    raise exception 'Uploaded media metadata does not match its declaration' using errcode = '22023';
  end if;
  update public.one_shot_brand_assets
    set status = 'pending_review', submitted_at = clock_timestamp()
    where id = asset.id;
end;
$$;

create function public.review_one_shot_brand_asset(p_asset_id uuid, p_decision text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  reviewer_id uuid := auth.uid();
begin
  if reviewer_id is null or not exists (
    select 1 from public.one_shot_moderators where user_id = reviewer_id
  ) then
    raise exception 'Only approved moderators can review brand media' using errcode = '42501';
  end if;
  if p_decision not in ('ready', 'rejected') then
    raise exception 'Invalid brand media review decision' using errcode = '22023';
  end if;
  if p_note is not null and length(p_note) > 1000 then
    raise exception 'Review note is too long' using errcode = '22023';
  end if;
  update public.one_shot_brand_assets
    set status = p_decision, reviewed_at = clock_timestamp(), reviewed_by = reviewer_id,
      review_note = nullif(btrim(p_note), '')
    where id = p_asset_id and status = 'pending_review';
  if not found then
    raise exception 'Brand media is not awaiting review' using errcode = 'P0001';
  end if;
  insert into public.one_shot_brand_asset_reviews(asset_id, moderator_id, decision, note)
    values (p_asset_id, reviewer_id, p_decision, nullif(btrim(p_note), ''));
end;
$$;

create function public.assign_one_shot_brand_asset(p_entry_id uuid, p_asset_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := one_shot_private.actor();
  target_entry public.one_shot_entries;
begin
  perform pg_advisory_xact_lock(71024, 1);
  select * into target_entry from public.one_shot_entries
    where id = p_entry_id and user_id = actor_id for update;
  if target_entry.id is null or target_entry.status <> 'waiting' or not target_entry.is_ad
     or not one_shot_private.is_business(actor_id) then
    raise exception 'A brand asset can only be assigned to your waiting ad slot' using errcode = '42501';
  end if;
  if p_asset_id is null then
    delete from public.one_shot_brand_asset_assignments
      where entry_id = target_entry.id and owner_id = actor_id;
    return;
  end if;
  if not exists (
    select 1 from public.one_shot_brand_assets
    where id = p_asset_id and owner_id = actor_id and status = 'ready'
  ) then
    raise exception 'Brand media must be approved before assignment' using errcode = '42501';
  end if;
  insert into public.one_shot_brand_asset_assignments(entry_id, asset_id, owner_id)
    values (target_entry.id, p_asset_id, actor_id)
    on conflict (entry_id) do update set asset_id = excluded.asset_id, assigned_at = clock_timestamp()
      where public.one_shot_brand_asset_assignments.owner_id = actor_id;
  if not found then
    raise exception 'Queue entry is assigned to another brand' using errcode = '42501';
  end if;
end;
$$;

create function public.retire_one_shot_brand_asset(p_asset_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := one_shot_private.actor();
  asset_path text;
begin
  perform pg_advisory_xact_lock(71024, 1);
  update public.one_shot_brand_assets asset set status = 'retired'
    where asset.id = p_asset_id and asset.owner_id = actor_id
      and asset.status in ('uploading', 'pending_review', 'ready', 'rejected')
      and not exists (
        select 1 from public.one_shot_brand_asset_assignments assignment
        join public.one_shot_entries entry on entry.id = assignment.entry_id
        where assignment.asset_id = asset.id and entry.status in ('waiting', 'offered', 'active')
      )
    returning asset.storage_path into asset_path;
  if asset_path is null then
    raise exception 'Brand media still has scheduled broadcasts or cannot be retired' using errcode = 'P0001';
  end if;
  return asset_path;
end;
$$;

create function public.one_shot_brand_delete_allowed(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.one_shot_brand_assets asset
    where asset.owner_id = auth.uid() and asset.storage_path = p_path and asset.status = 'retired'
  );
$$;

create function public.one_shot_my_brand_assets()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  actor_id uuid := one_shot_private.actor();
begin
  if not one_shot_private.is_business(actor_id) then
    raise exception 'Only approved brands can view brand media' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', asset.id, 'media_type', asset.media_type, 'storage_path', asset.storage_path,
      'declared_size_bytes', asset.declared_size_bytes, 'declared_duration_ms', asset.declared_duration_ms,
      'status', asset.status, 'created_at', asset.created_at, 'review_note', asset.review_note,
      'assignments', coalesce((
        select jsonb_agg(jsonb_build_object('entry_id', entry.id, 'status', entry.status)
          order by entry.ticket)
        from public.one_shot_brand_asset_assignments assignment
        join public.one_shot_entries entry on entry.id = assignment.entry_id
        where assignment.asset_id = asset.id and assignment.owner_id = actor_id
      ), '[]'::jsonb)
    ) order by asset.created_at desc)
    from public.one_shot_brand_assets asset where asset.owner_id = actor_id
  ), '[]'::jsonb);
end;
$$;

create function public.one_shot_brand_moderation_queue()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.one_shot_moderators where user_id = auth.uid()
  ) then
    raise exception 'Only approved moderators can review brand media' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', asset.id, 'owner_id', asset.owner_id, 'owner_email', account.email,
      'media_type', asset.media_type, 'storage_path', asset.storage_path,
      'declared_size_bytes', asset.declared_size_bytes, 'declared_duration_ms', asset.declared_duration_ms,
      'created_at', asset.created_at, 'submitted_at', asset.submitted_at
    ) order by asset.submitted_at, asset.id)
    from public.one_shot_brand_assets asset
    join auth.users account on account.id = asset.owner_id
    where asset.status = 'pending_review'
  ), '[]'::jsonb);
end;
$$;

create function public.one_shot_current_brand_broadcast()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', broadcast.id, 'entry_id', broadcast.entry_id, 'media_type', broadcast.media_type,
    'storage_bucket', broadcast.storage_bucket, 'storage_path', broadcast.storage_path, 'started_at', broadcast.started_at,
    'visible_until', broadcast.visible_until
  )
  from public.one_shot_brand_broadcasts broadcast
  join public.one_shot_entries entry on entry.id = broadcast.entry_id
  where entry.status = 'active' and entry.is_ad and entry.deadline > clock_timestamp()
    and broadcast.ended_at is null and broadcast.visible_until > clock_timestamp()
  order by broadcast.started_at desc limit 1;
$$;

create function public.resolve_one_shot_brand_media(p_path text, p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  checked_at timestamptz := clock_timestamp();
  expires_at timestamptz;
begin
  select least(broadcast.visible_until, entry.deadline) into expires_at
    from public.one_shot_brand_broadcasts broadcast
    join public.one_shot_entries entry on entry.id = broadcast.entry_id
    where broadcast.storage_path = p_path and broadcast.ended_at is null
      and entry.status = 'active' and entry.is_ad
      and broadcast.visible_until > checked_at and entry.deadline > checked_at
    limit 1;
  if expires_at is null and p_user_id is not null and exists (
    select 1 from public.one_shot_moderators where user_id = p_user_id
  ) then
    select checked_at + interval '60 seconds' into expires_at
      from public.one_shot_brand_assets asset
      where asset.storage_path = p_path and asset.status = 'pending_review';
  end if;
  if expires_at is null then return null; end if;
  return jsonb_build_object('path', p_path, 'bucket', coalesce((
      select broadcast.storage_bucket from public.one_shot_brand_broadcasts broadcast
      where broadcast.storage_path = p_path and broadcast.ended_at is null
      order by broadcast.started_at desc limit 1
    ), 'one-shot-brand-media'),
    'server_now', checked_at, 'expires_at', expires_at);
end;
$$;

create policy "Brands delete retired media"
  on storage.objects for delete to authenticated
  using (bucket_id = 'one-shot-brand-media' and public.one_shot_brand_delete_allowed(name));

create function one_shot_private.record_brand_broadcast()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'active' and old.status is distinct from new.status then
    insert into public.one_shot_brand_broadcasts(
      entry_id, asset_id, owner_id, media_type, storage_bucket, storage_path, started_at, visible_until
    )
    select new.id, asset.id, asset.owner_id, asset.media_type, 'one-shot-brand-media', asset.storage_path,
      clock_timestamp(), new.deadline
    from public.one_shot_brand_asset_assignments assignment
    join public.one_shot_brand_assets asset on asset.id = assignment.asset_id
    where assignment.entry_id = new.id and assignment.owner_id = new.user_id
      and asset.status = 'ready' and new.is_ad
    on conflict (entry_id) do nothing;
  elsif old.status = 'active' and new.status is distinct from old.status then
    update public.one_shot_brand_broadcasts
      set ended_at = coalesce(new.ended_at, clock_timestamp())
      where entry_id = new.id and ended_at is null;
  end if;
  return new;
end;
$$;
revoke all on function one_shot_private.record_brand_broadcast() from public, anon, authenticated, service_role;
create trigger one_shot_brand_broadcast_on_entry_status
  after update of status on public.one_shot_entries
  for each row when (old.status is distinct from new.status)
  execute function one_shot_private.record_brand_broadcast();

create function public.publish_one_shot_brand_live_photo(p_entry_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := one_shot_private.actor();
  entry public.one_shot_entries;
  scan public.one_shot_photo_scans;
  expected_path text := actor_id::text || '/' || p_entry_id::text || '.jpg';
  broadcast_id uuid;
begin
  perform pg_advisory_xact_lock(71024, 1);
  select id into broadcast_id from public.one_shot_brand_broadcasts where entry_id = p_entry_id;
  if found then return broadcast_id; end if;
  select * into entry from public.one_shot_entries
    where id = p_entry_id and user_id = actor_id for update;
  if entry.id is null or entry.status <> 'active' or entry.deadline <= clock_timestamp()
     or not entry.is_ad or not one_shot_private.is_business(actor_id) then
    raise exception 'An active approved-brand ad slot is required' using errcode = '42501';
  end if;
  if exists (select 1 from public.one_shot_brand_asset_assignments where entry_id = entry.id) then
    raise exception 'A prepared Brand asset is already assigned to this slot' using errcode = '42501';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'one-shot-photos' and name = expected_path) then
    raise exception 'Photo upload is not complete' using errcode = '23503';
  end if;
  select * into scan from public.one_shot_photo_scans where entry_id = entry.id and user_id = actor_id;
  if scan.verdict = 'blocked' then
    raise exception 'This photo was blocked by the automatic safety check' using errcode = '42501';
  end if;
  insert into public.one_shot_brand_broadcasts(
    entry_id, asset_id, owner_id, media_type, storage_bucket, storage_path, started_at, visible_until
  ) values (entry.id, null, actor_id, 'photo', 'one-shot-photos', expected_path,
    clock_timestamp(), entry.deadline)
  returning id into broadcast_id;
  if coalesce((select moderation_scan_mode = 'enforce' from public.one_shot_settings where singleton), true)
     and coalesce(scan.verdict, 'missing') <> 'passed' then
    perform one_shot_private.log_moderation(null, 'brand_live_photo_needs_review', actor_id, null, entry.id,
      null, null, scan.reason, 'Automatic scan missing or inconclusive');
  end if;
  return broadcast_id;
end;
$$;

create function public.e2e_activate_brand_slot(p_entry_id uuid, p_user_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare target public.one_shot_entries;
begin
  if not one_shot_private.e2e_active() then
    raise exception 'E2E mode is not active' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(71024, 1);
  select * into target from public.one_shot_entries
    where id = p_entry_id and user_id = any(p_user_ids) for update;
  if target.id is null or target.status <> 'waiting' or not one_shot_private.is_business(target.user_id) then
    raise exception 'E2E Brand target must be an approved waiting business' using errcode = '42501';
  end if;
  update public.one_shot_entries set status = 'cancelled', ended_at = clock_timestamp()
    where user_id = any(p_user_ids) and id <> target.id and status in ('waiting', 'offered', 'active');
  if exists (select 1 from public.one_shot_entries where status = 'active') then
    raise exception 'E2E Brand activation found a non-fixture active slot' using errcode = 'P0001';
  end if;
  update public.one_shot_accounts set consumed_at = coalesce(consumed_at, clock_timestamp())
    where user_id = target.user_id;
  update public.one_shot_entries set is_ad = true, status = 'active', offered_until = null,
    deadline = clock_timestamp() + interval '60 seconds' where id = target.id;
end;
$$;

create function public.e2e_mark_brand_slot(p_entry_id uuid, p_user_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare target public.one_shot_entries;
begin
  if not one_shot_private.e2e_active() then
    raise exception 'E2E mode is not active' using errcode = '42501';
  end if;
  select * into target from public.one_shot_entries
    where id = p_entry_id and user_id = any(p_user_ids) for update;
  if target.id is null or target.status <> 'waiting' or not one_shot_private.is_business(target.user_id) then
    raise exception 'E2E Brand target must be an approved waiting business' using errcode = '42501';
  end if;
  update public.one_shot_entries set is_ad = true where id = target.id;
end;
$$;

create function public.e2e_finish_brand_slot(p_entry_id uuid, p_user_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare target public.one_shot_entries;
begin
  if not one_shot_private.e2e_active() then
    raise exception 'E2E mode is not active' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(71024, 1);
  select * into target from public.one_shot_entries
    where id = p_entry_id and user_id = any(p_user_ids) for update;
  if target.id is null or target.status <> 'active' or not target.is_ad
     or not one_shot_private.is_business(target.user_id) then
    raise exception 'E2E target must be an active Brand slot' using errcode = '42501';
  end if;
  update public.one_shot_entries set status = 'completed', ended_at = clock_timestamp() where id = target.id;
  perform one_shot_private.advance();
end;
$$;

create or replace function public.resolve_one_shot_image(p_path text, p_user_id uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  photo public.one_shot_photos;
  entry public.one_shot_entries;
  checked_at timestamptz := clock_timestamp();
  expires_at timestamptz;
  moderator boolean := one_shot_private.is_moderator(p_user_id);
begin
  if p_path is null or p_path !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$' then
    return null;
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'one-shot-photos' and name = p_path) then
    return null;
  end if;
  select * into photo from public.one_shot_photos where storage_path = p_path;
  if found then
    if photo.created_at > checked_at then return null; end if;
    if moderator then
      expires_at := checked_at + interval '60 seconds';
    elsif photo.user_id = p_user_id then
      if photo.moderation_status = 'removed' then return null; end if;
      expires_at := checked_at + interval '60 seconds';
    elsif photo.visible_until > checked_at and one_shot_private.photo_publicly_visible(photo, p_user_id) then
      expires_at := least(checked_at + interval '60 seconds', photo.visible_until);
    else
      return null;
    end if;
  else
    select active_entry.* into entry
      from public.one_shot_brand_broadcasts broadcast
      join public.one_shot_entries active_entry on active_entry.id = broadcast.entry_id
      where broadcast.storage_bucket = 'one-shot-photos' and broadcast.storage_path = p_path
        and broadcast.ended_at is null and broadcast.visible_until > checked_at
        and active_entry.status = 'active' and active_entry.is_ad and active_entry.deadline > checked_at
      limit 1;
    if found then
      expires_at := least(checked_at + interval '60 seconds', entry.deadline);
    elsif moderator and exists (
      select 1 from public.one_shot_photo_scans scan where scan.storage_path = p_path
    ) then
      expires_at := checked_at + interval '60 seconds';
    else
      select * into entry from public.one_shot_entries e
        where e.user_id = p_user_id and e.status = 'active'
          and e.created_at <= checked_at and e.deadline > checked_at
          and p_path = e.user_id::text || '/' || e.id::text || '.jpg';
      if not found then return null; end if;
      expires_at := least(checked_at + interval '60 seconds', entry.deadline);
    end if;
  end if;
  return jsonb_build_object('path', p_path, 'server_now', checked_at, 'expires_at', expires_at);
end;
$$;

revoke all on function public.create_one_shot_brand_asset(text, bigint, integer),
  public.one_shot_brand_upload_allowed(text), public.submit_one_shot_brand_asset(uuid),
  public.review_one_shot_brand_asset(uuid, text, text), public.assign_one_shot_brand_asset(uuid, uuid),
  public.retire_one_shot_brand_asset(uuid), public.one_shot_brand_delete_allowed(text),
  public.one_shot_my_brand_assets(), public.one_shot_brand_moderation_queue(),
  public.one_shot_current_brand_broadcast(), public.resolve_one_shot_brand_media(text, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.e2e_activate_brand_slot(uuid, uuid[]),
  public.e2e_mark_brand_slot(uuid, uuid[]), public.e2e_finish_brand_slot(uuid, uuid[])
  from public, anon, authenticated, service_role;
revoke all on function public.publish_one_shot_brand_live_photo(uuid) from public, anon, authenticated, service_role;
grant execute on function public.create_one_shot_brand_asset(text, bigint, integer),
  public.submit_one_shot_brand_asset(uuid), public.assign_one_shot_brand_asset(uuid, uuid),
  public.retire_one_shot_brand_asset(uuid), public.one_shot_brand_upload_allowed(text),
  public.one_shot_brand_delete_allowed(text), public.review_one_shot_brand_asset(uuid, text, text),
  public.one_shot_my_brand_assets(), public.one_shot_brand_moderation_queue(),
  public.one_shot_current_brand_broadcast(), public.publish_one_shot_brand_live_photo(uuid)
  to authenticated;
grant execute on function public.one_shot_current_brand_broadcast() to anon;
grant execute on function public.resolve_one_shot_brand_media(text, uuid) to service_role;
grant execute on function public.e2e_activate_brand_slot(uuid, uuid[]),
  public.e2e_mark_brand_slot(uuid, uuid[]), public.e2e_finish_brand_slot(uuid, uuid[])
  to service_role;

create or replace function public.e2e_cleanup(p_user_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not one_shot_private.e2e_active() then
    raise exception 'E2E cleanup is not active' using errcode = '42501';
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
  delete from public.one_shot_moderators where user_id = any(p_user_ids);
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

commit;