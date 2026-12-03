begin;

-- One-shot engagement counters (like, applause, semel, fire) and user-to-user
-- image messaging. Additive: existing vote/view flows and ranking are untouched.

-- 1. Engagement counters on photos.
alter table public.one_shot_photos
  add column likes bigint not null default 0 check (likes >= 0),
  add column applause bigint not null default 0 check (applause >= 0),
  add column semel bigint not null default 0 check (semel >= 0),
  add column fire bigint not null default 0 check (fire >= 0);

-- 2. Extend the engagement action set (constraint is auto-named by the original
--    table definition, so drop and re-add it under the same name).
alter table public.one_shot_engagements drop constraint if exists one_shot_engagements_action_check;
alter table public.one_shot_engagements
  add constraint one_shot_engagements_action_check
  check (action in ('view', 'vote', 'like', 'applause', 'semel', 'fire'));

-- 3. In-app engagement notifications (bell icon). Push delivery reuses the
--    existing push_outbox via one_shot_private.notify.
create table public.one_shot_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.one_shot_accounts(user_id) on delete cascade,
  actor_id uuid not null references public.one_shot_accounts(user_id) on delete cascade,
  kind text not null check (kind in ('like', 'applause', 'semel', 'fire')),
  photo_id uuid references public.one_shot_photos(id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default clock_timestamp()
);
create index one_shot_notifications_user on public.one_shot_notifications(user_id, read_at, created_at);
alter table public.one_shot_notifications enable row level security;
revoke all on table public.one_shot_notifications from public, anon, authenticated;

-- 4. User-to-user messages (text and image).
create table public.one_shot_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.one_shot_accounts(user_id) on delete cascade,
  recipient_id uuid not null references public.one_shot_accounts(user_id) on delete cascade,
  kind text not null check (kind in ('text', 'image')),
  body text check (body is null or length(body) <= 500),
  storage_path text unique check (
    storage_path is null
    or storage_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/messages/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
  ),
  created_at timestamptz not null default clock_timestamp(),
  check (sender_id <> recipient_id),
  check (
    (kind = 'text' and body is not null and storage_path is null)
    or (kind = 'image' and body is null and storage_path is not null)
  )
);
create index one_shot_messages_sender on public.one_shot_messages(sender_id, recipient_id, created_at);
create index one_shot_messages_recipient on public.one_shot_messages(recipient_id, sender_id, created_at);
alter table public.one_shot_messages enable row level security;
revoke all on table public.one_shot_messages from public, anon, authenticated;

-- 5. Private storage bucket for message images (mimics the brand-media bucket).
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
  values ('one-shot-messages', 'one-shot-messages', false, 5242880, array['image/jpeg'])
  on conflict (id) do update set public = false, file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg'];

create function public.one_shot_can_upload_message(p_path text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare actor_id uuid;
begin
  actor_id := one_shot_private.actor();
  return p_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/messages/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
    and p_path like actor_id::text || '/messages/%';
exception when insufficient_privilege then return false;
end;
$$;

create function public.one_shot_can_read_message_image(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_path like auth.uid()::text || '/messages/%'
    or exists (
      select 1 from public.one_shot_messages m
      where m.storage_path = p_path
        and (m.sender_id = auth.uid() or m.recipient_id = auth.uid())
    );
$$;

create policy "One-shot message image upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'one-shot-messages' and public.one_shot_can_upload_message(name));
create policy "One-shot message image read"
  on storage.objects for select to authenticated
  using (bucket_id = 'one-shot-messages' and public.one_shot_can_read_message_image(name));

-- 6. Extend photo_json with the new counters and per-action flags.
create or replace function one_shot_private.photo_json(p public.one_shot_photos)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'storage_path', p.storage_path, 'created_at', p.created_at,
    'visible_until', p.visible_until, 'votes', p.votes, 'views', p.views,
    'likes', p.likes, 'applause', p.applause, 'semel', p.semel, 'fire', p.fire,
    'is_own', coalesce(p.user_id = auth.uid(), false),
    'has_voted', exists (
      select 1 from public.one_shot_engagements e
      where e.photo_id = p.id and e.user_id = auth.uid() and e.action = 'vote'),
    'has_liked', exists (
      select 1 from public.one_shot_engagements e
      where e.photo_id = p.id and e.user_id = auth.uid() and e.action = 'like'),
    'has_applauded', exists (
      select 1 from public.one_shot_engagements e
      where e.photo_id = p.id and e.user_id = auth.uid() and e.action = 'applause'),
    'has_semel', exists (
      select 1 from public.one_shot_engagements e
      where e.photo_id = p.id and e.user_id = auth.uid() and e.action = 'semel'),
    'has_fired', exists (
      select 1 from public.one_shot_engagements e
      where e.photo_id = p.id and e.user_id = auth.uid() and e.action = 'fire'),
    'has_reported', exists (
      select 1 from public.one_shot_reports r where r.photo_id = p.id and r.reporter_id = auth.uid()),
    'moderation_status', case when p.user_id = auth.uid() then p.moderation_status else 'visible' end,
    'moderation_reason', case when p.user_id = auth.uid() then p.moderation_reason end,
    'appeal_status', case when p.user_id = auth.uid() then (
      select coalesce(a.decision, 'pending') from public.one_shot_appeals a where a.photo_id = p.id) end);
$$;

-- 7. Extend engage_one_shot_photo with the new actions. Existing vote/view
--    behavior, self-action guard, 24h expiry, moderation check, idempotency and
--    rate limits are preserved. New actions also raise an in-app notification
--    and a push for the photo owner.
create or replace function public.engage_one_shot_photo(p_photo_id uuid, p_action text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := one_shot_private.actor();
  p public.one_shot_photos;
  minute_count integer;
  day_count integer;
begin
  if p_action not in ('view', 'vote', 'like', 'applause', 'semel', 'fire') or p_action is null then
    raise exception 'Invalid photo action';
  end if;
  select * into p from public.one_shot_photos where id = p_photo_id for update;
  if p.id is null or p.visible_until <= clock_timestamp() then
    raise exception 'Voting and public views end after 24 hours';
  end if;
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
    update public.one_shot_photos set
      votes = votes + case when p_action = 'vote' then 1 else 0 end,
      views = views + case when p_action = 'view' then 1 else 0 end,
      likes = likes + case when p_action = 'like' then 1 else 0 end,
      applause = applause + case when p_action = 'applause' then 1 else 0 end,
      semel = semel + case when p_action = 'semel' then 1 else 0 end,
      fire = fire + case when p_action = 'fire' then 1 else 0 end
      where id = p_photo_id;
    if p_action in ('like', 'applause', 'semel', 'fire') then
      insert into public.one_shot_notifications(user_id, actor_id, kind, photo_id)
        values (p.user_id, actor_id, p_action, p_photo_id);
      perform one_shot_private.notify(p.user_id,
        case p_action
          when 'like' then 'ONE: Neues Like'
          when 'applause' then 'ONE: Applaus'
          when 'semel' then 'ONE: Semel'
          else 'ONE: Fire'
        end,
        case p_action
          when 'like' then 'Jemand hat dein Foto geliked.'
          when 'applause' then 'Jemand hat dein Foto applaudiert.'
          when 'semel' then 'Jemand hat dir eine Semel geschickt.'
          else 'Jemand hat dein Foto angefeuert.'
        end);
    end if;
  end if;
end;
$$;

-- 8. In-app notifications for the current user.
create function public.one_shot_notifications()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  viewer_id uuid := auth.uid();
begin
  if viewer_id is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(item order by created_at desc, id)
    from (
      select jsonb_build_object(
        'id', n.id, 'kind', n.kind, 'photo_id', n.photo_id,
        'read', n.read_at is not null, 'created_at', n.created_at,
        'actor_handle', coalesce(h.handle, u.username),
        'photo', case when p.id is not null then one_shot_private.photo_json(p) end
      ) as item, n.created_at, n.id
      from public.one_shot_notifications n
      left join public.one_shot_handles h on h.user_id = n.actor_id
      left join public.users u on u.id = n.actor_id
      left join public.one_shot_photos p on p.id = n.photo_id
      where n.user_id = viewer_id
      order by n.created_at desc, n.id
      limit 50
    ) recent
  ), '[]'::jsonb);
end;
$$;

create function public.mark_one_shot_notifications_read()
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := one_shot_private.actor();
begin
  update public.one_shot_notifications set read_at = clock_timestamp()
    where user_id = actor_id and read_at is null;
end;
$$;

-- 9. Conversations and messages.
create function public.one_shot_conversations()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  viewer_id uuid := auth.uid();
begin
  if viewer_id is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'user_id', c.other_id,
      'handle', coalesce(h.handle, u.username),
      'last_at', c.last_at,
      'last_kind', c.last_kind
    ) order by c.last_at desc, c.other_id)
    from (
      select other_id, max(created_at) as last_at,
        (array_agg(kind order by created_at desc, id desc))[1] as last_kind
      from (
        select case when m.sender_id = viewer_id then m.recipient_id else m.sender_id end as other_id,
          m.created_at, m.kind, m.id
        from public.one_shot_messages m
        where m.sender_id = viewer_id or m.recipient_id = viewer_id
      ) msgs
      group by other_id
    ) c
    left join public.one_shot_handles h on h.user_id = c.other_id
    left join public.users u on u.id = c.other_id
  ), '[]'::jsonb);
end;
$$;

create function public.one_shot_conversation(p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  viewer_id uuid := auth.uid();
begin
  if viewer_id is null or p_user_id is null or p_user_id = viewer_id then
    raise exception 'Invalid conversation' using errcode = '22023';
  end if;
  if exists (select 1 from public.one_shot_blocks b
    where (b.blocker_id = viewer_id and b.blocked_id = p_user_id)
      or (b.blocker_id = p_user_id and b.blocked_id = viewer_id)) then
    raise exception 'You cannot message this user' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(item order by created_at desc, id)
    from (
      select jsonb_build_object(
        'id', m.id, 'kind', m.kind, 'body', m.body, 'storage_path', m.storage_path,
        'is_own', m.sender_id = viewer_id, 'created_at', m.created_at
      ) as item, m.created_at, m.id
      from public.one_shot_messages m
      where (m.sender_id = viewer_id and m.recipient_id = p_user_id)
         or (m.sender_id = p_user_id and m.recipient_id = viewer_id)
      order by m.created_at desc, m.id
      limit 100
    ) recent
  ), '[]'::jsonb);
end;
$$;

-- p_body carries the text content for kind = 'text' and the uploaded storage
-- path for kind = 'image'.
create function public.send_one_shot_message(p_user_id uuid, p_kind text, p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := one_shot_private.actor();
  message_id uuid;
begin
  if p_user_id is null or p_user_id = actor_id then
    raise exception 'Invalid message recipient' using errcode = '22023';
  end if;
  if not exists (select 1 from public.one_shot_accounts where user_id = p_user_id) then
    raise exception 'Message recipient not found' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.one_shot_blocks b
    where (b.blocker_id = actor_id and b.blocked_id = p_user_id)
      or (b.blocker_id = p_user_id and b.blocked_id = actor_id)) then
    raise exception 'You cannot message this user' using errcode = '42501';
  end if;
  if p_kind = 'text' then
    if p_body is null or btrim(p_body) = '' or length(p_body) > 500 then
      raise exception 'Invalid message' using errcode = '22023';
    end if;
    insert into public.one_shot_messages(sender_id, recipient_id, kind, body)
      values (actor_id, p_user_id, 'text', btrim(p_body))
      returning id into message_id;
  elsif p_kind = 'image' then
    if p_body is null
       or p_body !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/messages/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
       or p_body not like actor_id::text || '/messages/%' then
      raise exception 'Invalid message image' using errcode = '22023';
    end if;
    if not exists (select 1 from storage.objects where bucket_id = 'one-shot-messages' and name = p_body) then
      raise exception 'Message image not found' using errcode = 'P0001';
    end if;
    insert into public.one_shot_messages(sender_id, recipient_id, kind, storage_path)
      values (actor_id, p_user_id, 'image', p_body)
      returning id into message_id;
  else
    raise exception 'Invalid message kind' using errcode = '22023';
  end if;
  return jsonb_build_object('id', message_id);
end;
$$;

-- 10. Signed-URL resolver for message images (service-role only, called by the
--     one-shot-image edge function after Auth /user verification).
create function public.resolve_one_shot_message_image(p_path text, p_user_id uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  message public.one_shot_messages;
  checked_at timestamptz := clock_timestamp();
begin
  if p_path is null
     or p_path !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/messages/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$' then
    return null;
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'one-shot-messages' and name = p_path) then
    return null;
  end if;
  select * into message from public.one_shot_messages where storage_path = p_path;
  if message.id is null then return null; end if;
  if p_user_id is null or (message.sender_id <> p_user_id and message.recipient_id <> p_user_id) then
    return null;
  end if;
  return jsonb_build_object('path', p_path, 'bucket', 'one-shot-messages',
    'server_now', checked_at, 'expires_at', checked_at + interval '60 seconds');
end;
$$;

-- 11. Hall of Fame: top 100 by votes for a period, including historical photos.
create function public.one_shot_top100(p_period text default 'all')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  cutoff timestamptz;
begin
  if p_period is null or p_period not in ('all', 'month', 'week') then
    raise exception 'Invalid top 100 period';
  end if;
  cutoff := case p_period
    when 'month' then clock_timestamp() - interval '30 days'
    when 'week' then clock_timestamp() - interval '7 days'
    else null
  end;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'rank', pos,
      'photo', one_shot_private.photo_json(p),
      'handle', coalesce(h.handle, u.username)
    ) order by pos)
    from (
      select row_number() over (order by p.votes desc, p.created_at desc, p.id) as pos, p.id as photo_id
      from public.one_shot_photos p
      where p.moderation_status = 'visible'
        and (cutoff is null or p.created_at >= cutoff)
      order by p.votes desc, p.created_at desc, p.id
      limit 100
    ) ranked
    join public.one_shot_photos p on p.id = ranked.photo_id
    left join public.one_shot_handles h on h.user_id = p.user_id
    left join public.users u on u.id = p.user_id
  ), '[]'::jsonb);
end;
$$;

-- 12. Extend e2e_cleanup for the new tables. Preserves the reports-before-photos
--     ordering and all brand deletions from the previous version.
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
  delete from public.one_shot_notifications
    where user_id = any(p_user_ids) or actor_id = any(p_user_ids);
  delete from public.one_shot_trade_authorizations
    where buyer_id = any(p_user_ids)
       or listing_id in (select id from public.one_shot_listings where seller_id = any(p_user_ids));
  delete from public.one_shot_photos where user_id = any(p_user_ids);
  delete from public.one_shot_listings where seller_id = any(p_user_ids);
  delete from public.one_shot_entries where user_id = any(p_user_ids);
  delete from public.one_shot_messages
    where sender_id = any(p_user_ids) or recipient_id = any(p_user_ids);
  delete from one_shot_private.phone_claims where user_id = any(p_user_ids);
  delete from public.one_shot_business_approvals where user_id = any(p_user_ids);
  delete from public.one_shot_accounts where user_id = any(p_user_ids);
end;
$$;
revoke all on function public.e2e_cleanup(uuid[]) from public, anon, authenticated;
grant execute on function public.e2e_cleanup(uuid[]) to service_role;

-- 13. Grants for the new public RPCs and storage helpers.
revoke all on function
  public.one_shot_notifications(),
  public.mark_one_shot_notifications_read(),
  public.one_shot_conversations(),
  public.one_shot_conversation(uuid),
  public.send_one_shot_message(uuid, text, text),
  public.resolve_one_shot_message_image(text, uuid),
  public.one_shot_top100(text),
  public.one_shot_can_upload_message(text),
  public.one_shot_can_read_message_image(text)
  from public, anon, authenticated;

grant execute on function
  public.one_shot_notifications(),
  public.mark_one_shot_notifications_read(),
  public.one_shot_conversations(),
  public.one_shot_conversation(uuid),
  public.send_one_shot_message(uuid, text, text),
  public.one_shot_can_upload_message(text),
  public.one_shot_can_read_message_image(text)
  to authenticated;

grant execute on function public.one_shot_top100(text) to anon, authenticated;
grant execute on function public.resolve_one_shot_message_image(text, uuid) to service_role;

commit;
