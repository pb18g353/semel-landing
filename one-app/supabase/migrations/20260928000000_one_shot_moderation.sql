begin;

-- ============================================================================
-- P6 Moderation (additive, fail-closed):
--   * Reports by verified accounts; auto-hide at N distinct reporters
--     (default 3) or immediately for minor-safety reports (default 1).
--   * Operator/team review: restore or remove, statement of reasons,
--     account suspension, appeals decided by a different moderator once a
--     team exists.
--   * User blocks (hide an author's photos for the blocker).
--   * Automatic pre-publication scan (Edge Function one-shot-scan). A scan
--     outage or a skipped scan never blocks publishing; the photo is marked
--     needs_review instead. A "blocked" verdict ends the turn and keeps the
--     upload as evidence for review (never deleted here).
-- Launch gate, payment gate and existing queue/market rules are unchanged.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Settings
-- ----------------------------------------------------------------------------
alter table public.one_shot_settings
  add column if not exists moderation_report_threshold integer not null default 3,
  add column if not exists moderation_minor_threshold integer not null default 1,
  add column if not exists moderation_scan_mode text not null default 'enforce';
alter table public.one_shot_settings
  add constraint moderation_report_threshold_positive check (moderation_report_threshold >= 1),
  add constraint moderation_minor_threshold_positive check (moderation_minor_threshold >= 1),
  add constraint moderation_scan_mode_valid check (moderation_scan_mode in ('off', 'enforce'));

-- ----------------------------------------------------------------------------
-- 2. Tables
-- ----------------------------------------------------------------------------
create table public.one_shot_moderators (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'moderator' check (role in ('owner', 'moderator')),
  added_at timestamptz not null default clock_timestamp(),
  note text check (note is null or length(note) <= 500)
);

alter table public.one_shot_photos
  add column moderation_status text not null default 'visible'
    check (moderation_status in ('visible', 'hidden', 'removed')),
  add column moderation_reason text check (moderation_reason is null or moderation_reason in
    ('sexual', 'minor_safety', 'violence', 'self_harm', 'hate', 'harassment', 'illegal', 'spam', 'other')),
  add column moderation_note text check (moderation_note is null or length(moderation_note) <= 1000),
  add column needs_review boolean not null default false,
  add column hidden_at timestamptz,
  add column reviewed_at timestamptz,
  add column reviewed_by uuid;
create index one_shot_photos_moderation on public.one_shot_photos(created_at)
  where needs_review or moderation_status <> 'visible';

create table public.one_shot_reports (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.one_shot_photos(id),
  reporter_id uuid not null references public.one_shot_accounts(user_id),
  reason text not null check (reason in
    ('sexual', 'minor_safety', 'violence', 'self_harm', 'hate', 'harassment', 'illegal', 'spam', 'other')),
  details text check (details is null or length(details) between 1 and 500),
  created_at timestamptz not null default clock_timestamp(),
  resolved_at timestamptz,
  resolution text check (resolution is null or resolution in ('upheld', 'dismissed')),
  resolved_by uuid,
  unique (photo_id, reporter_id)
);
create index one_shot_reports_open on public.one_shot_reports(photo_id) where resolved_at is null;
create index one_shot_reports_limits on public.one_shot_reports(reporter_id, created_at);

create table public.one_shot_blocks (
  id uuid not null default gen_random_uuid() unique,
  blocker_id uuid not null references public.one_shot_accounts(user_id),
  blocked_id uuid not null references public.one_shot_accounts(user_id),
  created_at timestamptz not null default clock_timestamp(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.one_shot_suspensions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.one_shot_accounts(user_id),
  reason text not null check (reason in
    ('sexual', 'minor_safety', 'violence', 'self_harm', 'hate', 'harassment', 'illegal', 'spam', 'other')),
  note text check (note is null or length(note) <= 1000),
  created_at timestamptz not null default clock_timestamp(),
  created_by uuid not null,
  ends_at timestamptz,
  lifted_at timestamptz,
  lifted_by uuid,
  check (ends_at is null or ends_at > created_at)
);
create unique index one_shot_one_open_suspension on public.one_shot_suspensions(user_id) where lifted_at is null;

create table public.one_shot_appeals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.one_shot_accounts(user_id),
  photo_id uuid unique references public.one_shot_photos(id),
  suspension_id uuid unique references public.one_shot_suspensions(id),
  statement text not null check (length(statement) between 10 and 1000),
  created_at timestamptz not null default clock_timestamp(),
  decided_at timestamptz,
  decision text check (decision is null or decision in ('granted', 'denied')),
  decided_by uuid,
  decision_note text check (decision_note is null or length(decision_note) <= 1000),
  check ((photo_id is null) <> (suspension_id is null))
);

create table public.one_shot_photo_scans (
  entry_id uuid primary key references public.one_shot_entries(id),
  user_id uuid not null references public.one_shot_accounts(user_id),
  storage_path text not null,
  provider text not null check (length(provider) between 1 and 40),
  verdict text not null check (verdict in ('passed', 'review', 'blocked', 'error')),
  reason text check (reason is null or reason in
    ('sexual', 'minor_safety', 'violence', 'self_harm', 'hate', 'harassment', 'illegal', 'spam', 'other')),
  scores jsonb not null default '{}'::jsonb check (pg_column_size(scores) < 8192),
  created_at timestamptz not null default clock_timestamp(),
  reviewed_at timestamptz,
  reviewed_by uuid,
  review_outcome text check (review_outcome is null or review_outcome in ('confirmed', 'overturned'))
);
create index one_shot_scans_blocked on public.one_shot_photo_scans(created_at)
  where verdict = 'blocked' and reviewed_at is null;

-- Audit trail without foreign keys: it must survive later content/account deletion.
create table public.one_shot_moderation_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  subject_user_id uuid,
  photo_id uuid,
  entry_id uuid,
  suspension_id uuid,
  appeal_id uuid,
  reason text,
  note text,
  created_at timestamptz not null default clock_timestamp()
);

do $$
declare t text;
begin
  foreach t in array array[
    'one_shot_moderators', 'one_shot_reports', 'one_shot_blocks', 'one_shot_suspensions',
    'one_shot_appeals', 'one_shot_photo_scans', 'one_shot_moderation_log'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select on table public.%I to service_role', t);
  end loop;
end;
$$;
grant insert, update, delete on public.one_shot_moderators to service_role;
revoke all on sequence public.one_shot_moderation_log_id_seq from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Private helpers
-- ----------------------------------------------------------------------------
create function one_shot_private.valid_reason(p_reason text)
returns boolean language sql immutable set search_path = '' as $$
  select p_reason is not null and p_reason = any (array[
    'sexual', 'minor_safety', 'violence', 'self_harm', 'hate', 'harassment', 'illegal', 'spam', 'other']);
$$;

create function one_shot_private.is_moderator(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user is not null and exists (
    select 1 from public.one_shot_moderators m join auth.users u on u.id = m.user_id
    where m.user_id = p_user and not coalesce(u.is_anonymous, false)
  );
$$;

create function one_shot_private.require_moderator()
returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if not one_shot_private.is_moderator(auth.uid()) then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;
  return auth.uid();
end;
$$;

create function one_shot_private.is_suspended(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.one_shot_suspensions s
    where s.user_id = p_user and s.lifted_at is null
      and (s.ends_at is null or s.ends_at > clock_timestamp())
  );
$$;

create function one_shot_private.notify(p_user uuid, p_title text, p_body text)
returns void language sql security definer set search_path = '' as $$
  insert into public.push_outbox(user_id, title, body, expires_at)
  select p_user, p_title, p_body, clock_timestamp() + interval '24 hours'
  where exists (select 1 from public.users where id = p_user);
$$;

create function one_shot_private.log_moderation(
  p_actor uuid, p_action text, p_subject uuid, p_photo uuid, p_entry uuid,
  p_suspension uuid, p_appeal uuid, p_reason text, p_note text
)
returns void language sql security definer set search_path = '' as $$
  insert into public.one_shot_moderation_log(
    actor_id, action, subject_user_id, photo_id, entry_id, suspension_id, appeal_id, reason, note)
  values (p_actor, p_action, p_subject, p_photo, p_entry, p_suspension, p_appeal, p_reason, p_note);
$$;

create function one_shot_private.photo_publicly_visible(p public.one_shot_photos, p_viewer uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p.moderation_status = 'visible'
    and p.created_at <= statement_timestamp()
    and p.visible_until > statement_timestamp()
    and not exists (
      select 1 from public.one_shot_blocks b where b.blocker_id = p_viewer and b.blocked_id = p.user_id
    );
$$;

-- Moderation details are only ever exposed to the photo owner.
create function one_shot_private.photo_json(p public.one_shot_photos)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'storage_path', p.storage_path, 'created_at', p.created_at,
    'visible_until', p.visible_until, 'votes', p.votes, 'views', p.views,
    'is_own', coalesce(p.user_id = auth.uid(), false),
    'has_voted', exists (
      select 1 from public.one_shot_engagements e
      where e.photo_id = p.id and e.user_id = auth.uid() and e.action = 'vote'),
    'has_reported', exists (
      select 1 from public.one_shot_reports r where r.photo_id = p.id and r.reporter_id = auth.uid()),
    'moderation_status', case when p.user_id = auth.uid() then p.moderation_status else 'visible' end,
    'moderation_reason', case when p.user_id = auth.uid() then p.moderation_reason end,
    'appeal_status', case when p.user_id = auth.uid() then (
      select coalesce(a.decision, 'pending') from public.one_shot_appeals a where a.photo_id = p.id) end);
$$;

-- ----------------------------------------------------------------------------
-- 4. Suspension enforcement at the single identity gate
--    (byte-identical to the original apart from the suspension check)
-- ----------------------------------------------------------------------------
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
    raise exception 'Verified phone or operator-approved business account required' using errcode = '42501';
  end if;
  if one_shot_private.is_suspended(u.id) then
    raise exception 'This account is suspended; see your profile for the reason and appeal options' using errcode = '42501';
  end if;
  if not one_shot_private.is_business(u.id)
     and (u.phone_confirmed_at is null or coalesce(u.phone, '') = '') then
    raise exception 'Verify your phone by SMS; business accounts need operator approval' using errcode = '42501';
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

-- ----------------------------------------------------------------------------
-- 5. Public read paths: hidden/removed photos and blocked authors disappear
-- ----------------------------------------------------------------------------
create or replace function public.one_shot_latest_photo()
returns jsonb language sql stable security definer set search_path = '' as $$
  select one_shot_private.photo_json(p) from public.one_shot_photos p
  where p.visible_until > statement_timestamp()
    and one_shot_private.photo_publicly_visible(p, auth.uid())
  order by p.created_at desc, p.id limit 1;
$$;

create or replace function public.one_shot_photo(p_photo_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select one_shot_private.photo_json(p) from public.one_shot_photos p
  where p.id = p_photo_id and p.created_at <= statement_timestamp()
    and (p.user_id = auth.uid() or one_shot_private.photo_publicly_visible(p, auth.uid()));
$$;

create or replace function public.one_shot_gallery(p_sort text default 'votes')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if p_sort not in ('latest', 'votes', 'views') or p_sort is null then
    raise exception 'Invalid gallery sort';
  end if;
  if p_sort = 'latest' then
    return coalesce((select jsonb_agg(one_shot_private.photo_json(p) order by p.created_at desc, p.id)
      from public.one_shot_photos p
      where p.visible_until > statement_timestamp()
        and one_shot_private.photo_publicly_visible(p, auth.uid())), '[]'::jsonb);
  end if;
  return coalesce((select jsonb_agg(row_data order by score desc, created_at desc, id) from (
    select p.id, p.created_at, case when p_sort = 'votes' then p.votes else p.views end score,
      one_shot_private.photo_json(p) row_data
    from public.one_shot_photos p
    where p.visible_until > statement_timestamp()
      and one_shot_private.photo_publicly_visible(p, auth.uid())
    order by score desc, p.created_at desc, p.id limit 100
  ) ranked), '[]'::jsonb);
end;
$$;

create or replace function public.one_shot_my_photos()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(one_shot_private.photo_json(p) order by p.created_at desc), '[]'::jsonb)
  from public.one_shot_photos p
  where p.id in (
    select own.id from public.one_shot_photos own where own.user_id = auth.uid()
    order by own.created_at desc limit 100);
$$;

create or replace function public.engage_one_shot_photo(p_photo_id uuid, p_action text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := one_shot_private.actor();
  p public.one_shot_photos;
  minute_count integer;
  day_count integer;
begin
  if p_action not in ('view', 'vote') or p_action is null then raise exception 'Invalid photo action'; end if;
  select * into p from public.one_shot_photos where id = p_photo_id for update;
  if p.id is null or p.visible_until <= clock_timestamp() then raise exception 'Voting and public views end after 24 hours'; end if;
  if p.user_id = actor_id then
    if p_action = 'vote' then raise exception 'You cannot vote for your own photo' using errcode = '42501'; end if;
    return;
  end if;
  if p.moderation_status <> 'visible' then
    raise exception 'This photo is under review or was removed' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.one_shot_engagements where photo_id = p_photo_id and user_id = actor_id and action = p_action) then return; end if;
  select count(*) filter (where created_at > clock_timestamp() - interval '1 minute'), count(*)
    into minute_count, day_count from public.one_shot_engagements
    where user_id = actor_id and action = p_action and created_at > clock_timestamp() - interval '24 hours';
  if minute_count >= (case when p_action = 'vote' then 30 else 120 end)
    or day_count >= (case when p_action = 'vote' then 100 else 1000 end) then
    raise exception 'Engagement limit reached; try again later';
  end if;
  insert into public.one_shot_engagements(photo_id, user_id, action) values (p_photo_id, actor_id, p_action)
    on conflict do nothing;
  if found then
    update public.one_shot_photos set votes = votes + case when p_action = 'vote' then 1 else 0 end,
      views = views + case when p_action = 'view' then 1 else 0 end where id = p_photo_id;
  end if;
end;
$$;

-- p_user_id is supplied ONLY by the server after Auth /user verification.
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
  elsif moderator and exists (select 1 from public.one_shot_photo_scans s where s.storage_path = p_path) then
    -- Blocked uploads never become photos; moderators review them as evidence.
    expires_at := checked_at + interval '60 seconds';
  else
    select * into entry from public.one_shot_entries e
      where e.user_id = p_user_id and e.status = 'active'
        and e.created_at <= checked_at and e.deadline > checked_at
        and p_path = e.user_id::text || '/' || e.id::text || '.jpg';
    if not found then return null; end if;
    expires_at := least(checked_at + interval '60 seconds', entry.deadline);
  end if;
  return jsonb_build_object('path', p_path, 'server_now', checked_at, 'expires_at', expires_at);
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. Account state exposes the caller's own suspension (for appeal UI)
-- ----------------------------------------------------------------------------
create or replace function public.one_shot_state()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid;
  account_data jsonb;
  entry_data jsonb;
  eligible boolean := false;
begin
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
      'sold', coalesce(a.sold_at is not null, false),
      'bought', coalesce(a.bought_at is not null, false),
      'suspended', one_shot_private.is_suspended(actor_id),
      'suspension', (
        select jsonb_build_object('id', s.id, 'reason', s.reason, 'created_at', s.created_at,
          'ends_at', s.ends_at, 'appeal_status', (
            select coalesce(ap.decision, 'pending') from public.one_shot_appeals ap where ap.suspension_id = s.id))
        from public.one_shot_suspensions s
        where s.user_id = actor_id and s.lifted_at is null
          and (s.ends_at is null or s.ends_at > clock_timestamp())
        order by s.created_at desc limit 1))
      into account_data from (select 1) dummy left join public.one_shot_accounts a on a.user_id = actor_id;
    select jsonb_build_object('id', e.id, 'status', e.status,
      'position', case when e.status = 'waiting' then (
        select count(*) + 1 from public.one_shot_entries ahead where ahead.status = 'waiting' and ahead.ticket < e.ticket
      ) else null end, 'offered_until', e.offered_until, 'deadline', e.deadline,
      'is_ad', coalesce(e.is_ad, false))
      into entry_data from public.one_shot_entries e
      where user_id = actor_id and status in ('waiting', 'offered', 'active');
  end if;
  return jsonb_build_object('server_now', clock_timestamp(), 'account', account_data, 'entry', entry_data,
    'waiting_count', (select count(*) from public.one_shot_entries where status = 'waiting'));
end;
$$;

-- ----------------------------------------------------------------------------
-- 7. Automatic scan (service_role only; called by Edge Function one-shot-scan)
-- ----------------------------------------------------------------------------
create function public.one_shot_scan_target(p_entry_id uuid, p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  e public.one_shot_entries;
  object_path text;
  existing public.one_shot_photo_scans;
begin
  select * into e from public.one_shot_entries where id = p_entry_id and user_id = p_user_id;
  if e.id is null or e.status <> 'active' or e.deadline <= clock_timestamp() then return null; end if;
  if exists (select 1 from public.one_shot_photos where entry_id = e.id) then return null; end if;
  object_path := e.user_id::text || '/' || e.id::text || '.jpg';
  if not exists (select 1 from storage.objects where bucket_id = 'one-shot-photos' and name = object_path) then
    return null;
  end if;
  select * into existing from public.one_shot_photo_scans where entry_id = e.id;
  return jsonb_build_object('path', object_path, 'verdict', existing.verdict, 'reason', existing.reason,
    'scan_mode', (select moderation_scan_mode from public.one_shot_settings where singleton));
end;
$$;

create function public.record_one_shot_scan(
  p_entry_id uuid, p_user_id uuid, p_provider text, p_verdict text, p_reason text, p_scores jsonb
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.one_shot_entries;
  scan public.one_shot_photo_scans;
begin
  if p_verdict is null or p_verdict not in ('passed', 'review', 'blocked', 'error') then
    raise exception 'Invalid scan verdict' using errcode = '22023';
  end if;
  if p_reason is not null and not one_shot_private.valid_reason(p_reason) then
    raise exception 'Invalid scan reason' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(71024, 1);
  select * into e from public.one_shot_entries where id = p_entry_id and user_id = p_user_id for update;
  if e.id is null then raise exception 'Unknown entry' using errcode = 'P0001'; end if;
  insert into public.one_shot_photo_scans(entry_id, user_id, storage_path, provider, verdict, reason, scores)
    values (e.id, e.user_id, e.user_id::text || '/' || e.id::text || '.jpg', p_provider, p_verdict,
      p_reason, coalesce(p_scores, '{}'::jsonb))
    on conflict (entry_id) do nothing;
  select * into scan from public.one_shot_photo_scans where entry_id = e.id;
  if scan.verdict = 'blocked' and e.status = 'active'
     and not exists (select 1 from public.one_shot_photos where entry_id = e.id) then
    -- Same outcome as a missed slot: the turn ends, a private shot is not consumed.
    update public.one_shot_accounts set consumed_at = null where user_id = e.user_id;
    update public.one_shot_entries set status = 'expired', ended_at = clock_timestamp() where id = e.id;
    perform one_shot_private.log_moderation(null, 'scan_blocked', e.user_id, null, e.id, null, null, scan.reason, null);
    perform one_shot_private.advance();
    perform public.dispatch_pending_pushes();
  end if;
  return jsonb_build_object('verdict', scan.verdict, 'reason', scan.reason);
end;
$$;

create or replace function public.publish_one_shot(p_entry_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := one_shot_private.actor();
  e public.one_shot_entries;
  photo_id uuid;
  expected_path text := actor_id::text || '/' || p_entry_id::text || '.jpg';
  published_at timestamptz;
  scan public.one_shot_photo_scans;
  review boolean;
begin
  select id into photo_id from public.one_shot_photos where entry_id = p_entry_id and user_id = actor_id;
  if found then return photo_id; end if;
  select * into scan from public.one_shot_photo_scans where entry_id = p_entry_id and user_id = actor_id;
  if scan.verdict = 'blocked' then
    raise exception 'This photo was blocked by the automatic safety check' using errcode = '42501';
  end if;
  select * into e from public.one_shot_entries where id = p_entry_id and user_id = actor_id for update;
  if e.id is null or e.status <> 'active' or e.deadline <= clock_timestamp() then
    raise exception 'The 60-second capture/upload deadline has expired' using errcode = 'P0001';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'one-shot-photos' and name = expected_path) then
    raise exception 'Photo upload is not complete' using errcode = '23503';
  end if;
  -- Fail-open: a missing or failed scan never blocks, it queues the photo for review.
  review := coalesce((select moderation_scan_mode = 'enforce' from public.one_shot_settings where singleton), true)
    and coalesce(scan.verdict, 'missing') <> 'passed';
  published_at := clock_timestamp();
  if e.deadline <= published_at then raise exception 'The 60-second deadline has expired'; end if;
  insert into public.one_shot_photos(entry_id, user_id, storage_path, created_at, visible_until, needs_review)
    values (e.id, actor_id, expected_path, published_at, published_at + interval '24 hours', review)
    returning id into photo_id;
  update public.one_shot_entries set status = 'completed', ended_at = published_at where id = e.id;
  perform one_shot_private.advance();
  perform public.dispatch_pending_pushes();
  return photo_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- 8. User actions: report, block, appeal
-- ----------------------------------------------------------------------------
create function public.report_one_shot_photo(p_photo_id uuid, p_reason text, p_details text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := one_shot_private.actor();
  p public.one_shot_photos;
  clean_details text := nullif(btrim(coalesce(p_details, '')), '');
  report_threshold integer;
  minor_threshold integer;
  distinct_reporters integer;
  minor_reporters integer;
  hide_reason text;
begin
  if not one_shot_private.valid_reason(p_reason) then
    raise exception 'Invalid report reason' using errcode = '22023';
  end if;
  if clean_details is not null and length(clean_details) > 500 then
    raise exception 'Report details are limited to 500 characters' using errcode = '22023';
  end if;
  select * into p from public.one_shot_photos where id = p_photo_id for update;
  if p.id is null or p.created_at > clock_timestamp() or p.visible_until <= clock_timestamp()
     or p.moderation_status = 'removed' then
    raise exception 'This photo can no longer be reported' using errcode = 'P0001';
  end if;
  if p.user_id = actor_id then
    raise exception 'You cannot report your own photo' using errcode = '42501';
  end if;
  if exists (select 1 from public.one_shot_reports where photo_id = p.id and reporter_id = actor_id) then
    return jsonb_build_object('status', 'already_reported');
  end if;
  if (select count(*) from public.one_shot_reports
        where reporter_id = actor_id and created_at > clock_timestamp() - interval '1 hour') >= 20
     or (select count(*) from public.one_shot_reports
        where reporter_id = actor_id and created_at > clock_timestamp() - interval '24 hours') >= 60 then
    raise exception 'Report limit reached; try again later' using errcode = 'P0001';
  end if;
  insert into public.one_shot_reports(photo_id, reporter_id, reason, details)
    values (p.id, actor_id, p_reason, clean_details);
  if p.moderation_status = 'visible' then
    select moderation_report_threshold, moderation_minor_threshold into report_threshold, minor_threshold
      from public.one_shot_settings where singleton;
    -- Only reports since the last review count: a restored photo starts fresh.
    select count(distinct reporter_id), count(distinct reporter_id) filter (where reason = 'minor_safety')
      into distinct_reporters, minor_reporters
      from public.one_shot_reports
      where photo_id = p.id and resolved_at is null
        and created_at > coalesce(p.reviewed_at, '-infinity'::timestamptz);
    if minor_reporters >= minor_threshold or distinct_reporters >= report_threshold then
      hide_reason := case when minor_reporters >= minor_threshold then 'minor_safety' else (
        select r.reason from public.one_shot_reports r
        where r.photo_id = p.id and r.resolved_at is null
          and r.created_at > coalesce(p.reviewed_at, '-infinity'::timestamptz)
        group by r.reason order by count(*) desc, r.reason limit 1) end;
      update public.one_shot_photos set moderation_status = 'hidden', moderation_reason = hide_reason,
        hidden_at = clock_timestamp(), needs_review = true where id = p.id;
      perform one_shot_private.log_moderation(null, 'auto_hide', p.user_id, p.id, p.entry_id, null, null, hide_reason, null);
      perform one_shot_private.notify(p.user_id, 'ONE: Foto wird geprueft',
        'Dein Foto wurde nach Meldungen voruebergehend ausgeblendet und wird geprueft. Details und Einspruch unter Mein Shot.');
    end if;
  end if;
  return jsonb_build_object('status', 'reported');
end;
$$;

create function public.block_one_shot_author(p_photo_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := one_shot_private.actor();
  author uuid;
begin
  select user_id into author from public.one_shot_photos where id = p_photo_id;
  if author is null then raise exception 'Photo not found' using errcode = 'P0001'; end if;
  if author = actor_id then raise exception 'You cannot block yourself' using errcode = '22023'; end if;
  if exists (select 1 from public.one_shot_blocks where blocker_id = actor_id and blocked_id = author) then return; end if;
  if (select count(*) from public.one_shot_blocks
        where blocker_id = actor_id and created_at > clock_timestamp() - interval '1 hour') >= 30 then
    raise exception 'Block limit reached; try again later' using errcode = 'P0001';
  end if;
  insert into public.one_shot_blocks(blocker_id, blocked_id) values (actor_id, author) on conflict do nothing;
end;
$$;

-- Blocked identities are never revealed; the list only carries opaque block IDs.
create function public.one_shot_my_blocks()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'created_at', b.created_at) order by b.created_at desc), '[]'::jsonb)
  from public.one_shot_blocks b where b.blocker_id = auth.uid();
$$;

create function public.unblock_one_shot_user(p_block_id uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.one_shot_blocks where id = p_block_id and blocker_id = auth.uid();
$$;

-- Appeals intentionally avoid actor(): suspended accounts must still be able to appeal.
create function public.appeal_one_shot_photo(p_photo_id uuid, p_statement text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  p public.one_shot_photos;
  clean text := btrim(coalesce(p_statement, ''));
  existing public.one_shot_appeals;
  new_id uuid;
begin
  if uid is null then raise exception 'Sign in to appeal' using errcode = '42501'; end if;
  if length(clean) < 10 or length(clean) > 1000 then
    raise exception 'Appeal statement must be 10 to 1000 characters' using errcode = '22023';
  end if;
  select * into p from public.one_shot_photos where id = p_photo_id and user_id = uid;
  if p.id is null or p.moderation_status = 'visible' then
    raise exception 'Only your own hidden or removed photo can be appealed' using errcode = 'P0001';
  end if;
  insert into public.one_shot_appeals(user_id, photo_id, statement) values (uid, p.id, clean)
    on conflict (photo_id) do nothing returning id into new_id;
  if new_id is null then
    select * into existing from public.one_shot_appeals where photo_id = p.id;
    return jsonb_build_object('id', existing.id, 'status', coalesce(existing.decision, 'pending'));
  end if;
  perform one_shot_private.log_moderation(uid, 'appeal_filed', uid, p.id, p.entry_id, null, new_id, null, null);
  return jsonb_build_object('id', new_id, 'status', 'pending');
end;
$$;

create function public.appeal_one_shot_suspension(p_statement text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  s public.one_shot_suspensions;
  clean text := btrim(coalesce(p_statement, ''));
  existing public.one_shot_appeals;
  new_id uuid;
begin
  if uid is null then raise exception 'Sign in to appeal' using errcode = '42501'; end if;
  if length(clean) < 10 or length(clean) > 1000 then
    raise exception 'Appeal statement must be 10 to 1000 characters' using errcode = '22023';
  end if;
  select * into s from public.one_shot_suspensions
    where user_id = uid and lifted_at is null and (ends_at is null or ends_at > clock_timestamp())
    order by created_at desc limit 1;
  if s.id is null then raise exception 'No active suspension to appeal' using errcode = 'P0001'; end if;
  insert into public.one_shot_appeals(user_id, suspension_id, statement) values (uid, s.id, clean)
    on conflict (suspension_id) do nothing returning id into new_id;
  if new_id is null then
    select * into existing from public.one_shot_appeals where suspension_id = s.id;
    return jsonb_build_object('id', existing.id, 'status', coalesce(existing.decision, 'pending'));
  end if;
  perform one_shot_private.log_moderation(uid, 'appeal_filed', uid, null, null, s.id, new_id, null, null);
  return jsonb_build_object('id', new_id, 'status', 'pending');
end;
$$;

-- ----------------------------------------------------------------------------
-- 9. Moderator actions (authenticated + one_shot_moderators membership)
-- ----------------------------------------------------------------------------
create function public.one_shot_is_moderator()
returns boolean language sql stable security definer set search_path = '' as $$
  select one_shot_private.is_moderator(auth.uid());
$$;

create function public.one_shot_moderation_queue()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare moderator_id uuid := one_shot_private.require_moderator();
begin
  return jsonb_build_object(
    'photos', coalesce((select jsonb_agg(q.item order by q.priority, q.created_at) from (
      select p.created_at,
        case
          when p.moderation_reason = 'minor_safety' or exists (
            select 1 from public.one_shot_reports r
            where r.photo_id = p.id and r.resolved_at is null and r.reason = 'minor_safety') then 0
          when p.moderation_status = 'hidden' then 1
          when exists (select 1 from public.one_shot_appeals a where a.photo_id = p.id and a.decided_at is null) then 2
          when exists (select 1 from public.one_shot_reports r where r.photo_id = p.id and r.resolved_at is null) then 3
          else 4
        end priority,
        jsonb_build_object(
          'id', p.id, 'entry_id', p.entry_id, 'storage_path', p.storage_path, 'created_at', p.created_at,
          'visible_until', p.visible_until, 'moderation_status', p.moderation_status,
          'moderation_reason', p.moderation_reason, 'needs_review', p.needs_review, 'hidden_at', p.hidden_at,
          'reviewed_by_you', coalesce(p.reviewed_by = moderator_id, false),
          'author_kind', case when one_shot_private.is_business(p.user_id) then 'business' else 'private' end,
          'author_suspended', one_shot_private.is_suspended(p.user_id),
          'author_prior_removals', (
            select count(*) from public.one_shot_photos o
            where o.user_id = p.user_id and o.moderation_status = 'removed' and o.id <> p.id),
          'scan', (
            select jsonb_build_object('provider', s.provider, 'verdict', s.verdict, 'reason', s.reason, 'scores', s.scores)
            from public.one_shot_photo_scans s where s.entry_id = p.entry_id),
          'reports', jsonb_build_object(
            'open', (select count(*) from public.one_shot_reports r where r.photo_id = p.id and r.resolved_at is null),
            'by_reason', coalesce((
              select jsonb_object_agg(g.reason, g.n) from (
                select r.reason, count(*) n from public.one_shot_reports r
                where r.photo_id = p.id and r.resolved_at is null group by r.reason) g), '{}'::jsonb),
            'recent', coalesce((
              select jsonb_agg(jsonb_build_object('reason', r.reason, 'details', r.details, 'created_at', r.created_at)
                order by r.created_at desc)
              from (select * from public.one_shot_reports r0
                where r0.photo_id = p.id and r0.resolved_at is null order by r0.created_at desc limit 10) r), '[]'::jsonb)),
          'appeal', (
            select jsonb_build_object('id', a.id, 'statement', a.statement, 'created_at', a.created_at)
            from public.one_shot_appeals a where a.photo_id = p.id and a.decided_at is null)
        ) item
      from public.one_shot_photos p
      where p.needs_review or p.moderation_status = 'hidden'
        or exists (select 1 from public.one_shot_reports r where r.photo_id = p.id and r.resolved_at is null)
        or exists (select 1 from public.one_shot_appeals a where a.photo_id = p.id and a.decided_at is null)
      order by 2, 1 limit 200
    ) q), '[]'::jsonb),
    'blocked_uploads', coalesce((
      select jsonb_agg(jsonb_build_object('entry_id', s.entry_id, 'storage_path', s.storage_path,
        'provider', s.provider, 'reason', s.reason, 'scores', s.scores, 'created_at', s.created_at,
        'author_suspended', one_shot_private.is_suspended(s.user_id)) order by s.created_at)
      from public.one_shot_photo_scans s where s.verdict = 'blocked' and s.reviewed_at is null), '[]'::jsonb),
    'suspension_appeals', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'statement', a.statement, 'created_at', a.created_at,
        'suspension', jsonb_build_object('id', s.id, 'reason', s.reason, 'note', s.note,
          'created_at', s.created_at, 'ends_at', s.ends_at, 'decided_by_you', s.created_by = moderator_id))
        order by a.created_at)
      from public.one_shot_appeals a join public.one_shot_suspensions s on s.id = a.suspension_id
      where a.decided_at is null), '[]'::jsonb),
    'active_suspensions', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'reason', s.reason, 'note', s.note,
        'created_at', s.created_at, 'ends_at', s.ends_at) order by s.created_at desc)
      from public.one_shot_suspensions s
      where s.lifted_at is null and (s.ends_at is null or s.ends_at > clock_timestamp())), '[]'::jsonb),
    'moderator_count', (select count(*) from public.one_shot_moderators)
  );
end;
$$;

create function public.moderate_one_shot_photo(
  p_photo_id uuid, p_action text, p_reason text default null, p_note text default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  moderator_id uuid := one_shot_private.require_moderator();
  p public.one_shot_photos;
  clean_note text := nullif(btrim(coalesce(p_note, '')), '');
  settled_appeal uuid;
begin
  if p_action is null or p_action not in ('restore', 'remove') then
    raise exception 'Invalid moderation action' using errcode = '22023';
  end if;
  if clean_note is not null and length(clean_note) > 1000 then
    raise exception 'Moderation note is limited to 1000 characters' using errcode = '22023';
  end if;
  select * into p from public.one_shot_photos where id = p_photo_id for update;
  if p.id is null then raise exception 'Photo not found' using errcode = 'P0001'; end if;
  if p_action = 'remove' then
    if not one_shot_private.valid_reason(p_reason) then
      raise exception 'A valid removal reason is required' using errcode = '22023';
    end if;
    update public.one_shot_photos set moderation_status = 'removed', moderation_reason = p_reason,
      moderation_note = clean_note, needs_review = false, hidden_at = coalesce(hidden_at, clock_timestamp()),
      reviewed_at = clock_timestamp(), reviewed_by = moderator_id where id = p.id;
    update public.one_shot_reports set resolved_at = clock_timestamp(), resolution = 'upheld', resolved_by = moderator_id
      where photo_id = p.id and resolved_at is null;
    perform one_shot_private.notify(p.user_id, 'ONE: Foto entfernt',
      'Dein Foto wurde nach Pruefung entfernt (Grund: ' || p_reason || '). Einspruch ist unter Mein Shot moeglich.');
  else
    update public.one_shot_photos set moderation_status = 'visible', moderation_reason = null,
      moderation_note = clean_note, needs_review = false, hidden_at = null,
      reviewed_at = clock_timestamp(), reviewed_by = moderator_id where id = p.id;
    update public.one_shot_reports set resolved_at = clock_timestamp(), resolution = 'dismissed', resolved_by = moderator_id
      where photo_id = p.id and resolved_at is null;
    -- A restore settles a pending appeal in the owner's favour.
    update public.one_shot_appeals set decided_at = clock_timestamp(), decision = 'granted',
      decided_by = moderator_id, decision_note = coalesce(clean_note, 'Restored after review')
      where photo_id = p.id and decided_at is null returning id into settled_appeal;
    if p.moderation_status <> 'visible' then
      perform one_shot_private.notify(p.user_id, 'ONE: Foto wieder sichtbar',
        'Dein Foto wurde nach Pruefung wiederhergestellt.');
    end if;
  end if;
  perform one_shot_private.log_moderation(moderator_id, 'photo_' || p_action, p.user_id, p.id, p.entry_id,
    null, settled_appeal, p_reason, clean_note);
  return jsonb_build_object('id', p.id,
    'moderation_status', case when p_action = 'remove' then 'removed' else 'visible' end);
end;
$$;

create function public.review_one_shot_blocked_upload(p_entry_id uuid, p_outcome text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  moderator_id uuid := one_shot_private.require_moderator();
  scan public.one_shot_photo_scans;
  clean_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if p_outcome is null or p_outcome not in ('confirmed', 'overturned') then
    raise exception 'Invalid review outcome' using errcode = '22023';
  end if;
  if clean_note is not null and length(clean_note) > 1000 then
    raise exception 'Moderation note is limited to 1000 characters' using errcode = '22023';
  end if;
  update public.one_shot_photo_scans set reviewed_at = clock_timestamp(), reviewed_by = moderator_id,
    review_outcome = p_outcome
    where entry_id = p_entry_id and verdict = 'blocked' and reviewed_at is null
    returning * into scan;
  if scan.entry_id is null then raise exception 'Blocked upload not found or already reviewed' using errcode = 'P0001'; end if;
  if p_outcome = 'overturned' then
    perform one_shot_private.notify(scan.user_id, 'ONE: Automatische Sperre aufgehoben',
      'Dein Foto wurde faelschlich blockiert. Du kannst dich erneut in die Warteschlange einreihen.');
  end if;
  perform one_shot_private.log_moderation(moderator_id, 'blocked_upload_' || p_outcome, scan.user_id, null,
    scan.entry_id, null, null, scan.reason, clean_note);
end;
$$;

create function public.suspend_one_shot_author(
  p_entry_id uuid, p_reason text, p_note text default null, p_days integer default null
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  moderator_id uuid := one_shot_private.require_moderator();
  target uuid;
  clean_note text := nullif(btrim(coalesce(p_note, '')), '');
  suspension_id uuid;
begin
  if not one_shot_private.valid_reason(p_reason) then
    raise exception 'A valid suspension reason is required' using errcode = '22023';
  end if;
  if p_days is not null and (p_days < 1 or p_days > 3650) then
    raise exception 'Suspension length must be 1 to 3650 days or permanent' using errcode = '22023';
  end if;
  if clean_note is not null and length(clean_note) > 1000 then
    raise exception 'Moderation note is limited to 1000 characters' using errcode = '22023';
  end if;
  select user_id into target from public.one_shot_entries where id = p_entry_id;
  if target is null then raise exception 'Entry not found' using errcode = 'P0001'; end if;
  if one_shot_private.is_moderator(target) then
    raise exception 'Moderator accounts cannot be suspended here' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(71024, 1);
  update public.one_shot_suspensions set lifted_at = ends_at
    where user_id = target and lifted_at is null and ends_at <= clock_timestamp();
  if one_shot_private.is_suspended(target) then
    raise exception 'This account is already suspended' using errcode = 'P0001';
  end if;
  insert into public.one_shot_suspensions(user_id, reason, note, created_by, ends_at)
    values (target, p_reason, clean_note, moderator_id,
      case when p_days is null then null else clock_timestamp() + make_interval(days => p_days) end)
    returning id into suspension_id;
  -- An interrupted active turn is treated like a missed slot, not a consumed shot.
  update public.one_shot_accounts set consumed_at = null
    where user_id = target and exists (
      select 1 from public.one_shot_entries e
      where e.user_id = target and e.status = 'active'
        and not exists (select 1 from public.one_shot_photos ph where ph.entry_id = e.id));
  update public.one_shot_listings set status = 'cancelled', closed_at = clock_timestamp()
    where seller_id = target and status = 'open';
  update public.one_shot_entries
    set status = case when status = 'waiting' then 'cancelled' else 'expired' end, ended_at = clock_timestamp()
    where user_id = target and status in ('waiting', 'offered', 'active');
  perform one_shot_private.log_moderation(moderator_id, 'suspend', target, null, p_entry_id, suspension_id, null,
    p_reason, clean_note);
  perform one_shot_private.notify(target, 'ONE: Konto gesperrt',
    'Dein Konto wurde gesperrt (Grund: ' || p_reason || '). Details und Einspruch im Profil.');
  perform one_shot_private.advance();
  perform public.dispatch_pending_pushes();
  return suspension_id;
end;
$$;

create function public.lift_one_shot_suspension(p_suspension_id uuid, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  moderator_id uuid := one_shot_private.require_moderator();
  s public.one_shot_suspensions;
  clean_note text := nullif(btrim(coalesce(p_note, '')), '');
  settled_appeal uuid;
begin
  if clean_note is not null and length(clean_note) > 1000 then
    raise exception 'Moderation note is limited to 1000 characters' using errcode = '22023';
  end if;
  update public.one_shot_suspensions set lifted_at = clock_timestamp(), lifted_by = moderator_id
    where id = p_suspension_id and lifted_at is null returning * into s;
  if s.id is null then raise exception 'Suspension not found or already lifted' using errcode = 'P0001'; end if;
  update public.one_shot_appeals set decided_at = clock_timestamp(), decision = 'granted',
    decided_by = moderator_id, decision_note = coalesce(clean_note, 'Suspension lifted')
    where suspension_id = s.id and decided_at is null returning id into settled_appeal;
  perform one_shot_private.log_moderation(moderator_id, 'lift_suspension', s.user_id, null, null, s.id,
    settled_appeal, null, clean_note);
  perform one_shot_private.notify(s.user_id, 'ONE: Sperre aufgehoben', 'Dein Konto ist wieder freigeschaltet.');
end;
$$;

create function public.decide_one_shot_appeal(p_appeal_id uuid, p_decision text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  moderator_id uuid := one_shot_private.require_moderator();
  a public.one_shot_appeals;
  p public.one_shot_photos;
  original_decider uuid;
  clean_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if p_decision is null or p_decision not in ('granted', 'denied') then
    raise exception 'Invalid appeal decision' using errcode = '22023';
  end if;
  if clean_note is not null and length(clean_note) > 1000 then
    raise exception 'Decision note is limited to 1000 characters' using errcode = '22023';
  end if;
  select * into a from public.one_shot_appeals where id = p_appeal_id for update;
  if a.id is null or a.decided_at is not null then
    raise exception 'Appeal not found or already decided' using errcode = 'P0001';
  end if;
  if a.photo_id is not null then
    select * into p from public.one_shot_photos where id = a.photo_id for update;
    original_decider := p.reviewed_by;
  else
    select created_by into original_decider from public.one_shot_suspensions where id = a.suspension_id;
  end if;
  -- Once a team exists, an appeal must be reviewed by someone other than the original decider.
  if original_decider = moderator_id
     and exists (select 1 from public.one_shot_moderators m where m.user_id <> moderator_id) then
    raise exception 'A different moderator must decide this appeal' using errcode = '42501';
  end if;
  update public.one_shot_appeals set decided_at = clock_timestamp(), decision = p_decision,
    decided_by = moderator_id, decision_note = clean_note where id = a.id;
  if a.photo_id is not null then
    if p_decision = 'granted' then
      update public.one_shot_photos set moderation_status = 'visible', moderation_reason = null,
        needs_review = false, hidden_at = null, reviewed_at = clock_timestamp(), reviewed_by = moderator_id
        where id = p.id;
      update public.one_shot_reports set resolved_at = clock_timestamp(), resolution = 'dismissed', resolved_by = moderator_id
        where photo_id = p.id and resolved_at is null;
    elsif p.moderation_status = 'hidden' then
      update public.one_shot_photos set moderation_status = 'removed',
        moderation_reason = coalesce(p.moderation_reason, 'other'), needs_review = false,
        reviewed_at = clock_timestamp(), reviewed_by = moderator_id where id = p.id;
      update public.one_shot_reports set resolved_at = clock_timestamp(), resolution = 'upheld', resolved_by = moderator_id
        where photo_id = p.id and resolved_at is null;
    end if;
  elsif p_decision = 'granted' then
    update public.one_shot_suspensions set lifted_at = clock_timestamp(), lifted_by = moderator_id
      where id = a.suspension_id and lifted_at is null;
  end if;
  perform one_shot_private.log_moderation(moderator_id, 'appeal_' || p_decision, a.user_id, a.photo_id,
    p.entry_id, a.suspension_id, a.id, null, clean_note);
  perform one_shot_private.notify(a.user_id, 'ONE: Einspruch entschieden',
    case when p_decision = 'granted' then 'Dein Einspruch wurde angenommen.' else 'Dein Einspruch wurde abgelehnt.' end);
  return jsonb_build_object('id', a.id, 'decision', p_decision);
end;
$$;

-- ----------------------------------------------------------------------------
-- 10. E2E cleanup also removes moderation rows of fixture accounts
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 11. Grants (new functions default to PUBLIC execute; lock them down first)
-- ----------------------------------------------------------------------------
revoke all on all functions in schema one_shot_private from public, anon, authenticated, service_role;

revoke all on function
  public.one_shot_scan_target(uuid, uuid),
  public.record_one_shot_scan(uuid, uuid, text, text, text, jsonb),
  public.report_one_shot_photo(uuid, text, text),
  public.block_one_shot_author(uuid),
  public.one_shot_my_blocks(),
  public.unblock_one_shot_user(uuid),
  public.appeal_one_shot_photo(uuid, text),
  public.appeal_one_shot_suspension(text),
  public.one_shot_is_moderator(),
  public.one_shot_moderation_queue(),
  public.moderate_one_shot_photo(uuid, text, text, text),
  public.review_one_shot_blocked_upload(uuid, text, text),
  public.suspend_one_shot_author(uuid, text, text, integer),
  public.lift_one_shot_suspension(uuid, text),
  public.decide_one_shot_appeal(uuid, text, text)
  from public, anon, authenticated;

grant execute on function
  public.one_shot_scan_target(uuid, uuid),
  public.record_one_shot_scan(uuid, uuid, text, text, text, jsonb)
  to service_role;

grant execute on function
  public.report_one_shot_photo(uuid, text, text),
  public.block_one_shot_author(uuid),
  public.one_shot_my_blocks(),
  public.unblock_one_shot_user(uuid),
  public.appeal_one_shot_photo(uuid, text),
  public.appeal_one_shot_suspension(text),
  public.one_shot_is_moderator(),
  public.one_shot_moderation_queue(),
  public.moderate_one_shot_photo(uuid, text, text, text),
  public.review_one_shot_blocked_upload(uuid, text, text),
  public.suspend_one_shot_author(uuid, text, text, integer),
  public.lift_one_shot_suspension(uuid, text),
  public.decide_one_shot_appeal(uuid, text, text)
  to authenticated;

commit;
