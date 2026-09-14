begin;

create function public.one_shot_latest_photo()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'storage_path', p.storage_path,
    'created_at', p.created_at, 'visible_until', p.visible_until, 'votes', p.votes, 'views', p.views,
    'is_own', coalesce(p.user_id = auth.uid(), false), 'has_voted', exists (
      select 1 from public.one_shot_engagements e
      where e.photo_id = p.id and e.user_id = auth.uid() and e.action = 'vote'
    ))
  from public.one_shot_photos p
  where p.created_at <= statement_timestamp() and p.visible_until > statement_timestamp()
  order by p.created_at desc, p.id limit 1;
$$;
revoke all on function public.one_shot_latest_photo() from public;
grant execute on function public.one_shot_latest_photo() to anon, authenticated;

-- Published originals (including retained history) can only be signed by the
-- Edge Function. The sole client SELECT exception supports draft INSERT RETURNING.
drop policy "One-shot visible or own historical photo read" on storage.objects;
create or replace function public.one_shot_can_read_photo(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.one_shot_entries e where e.user_id = auth.uid()
    and e.status = 'active' and e.created_at <= statement_timestamp()
    and e.deadline > statement_timestamp()
    and p_path = e.user_id::text || '/' || e.id::text || '.jpg'
    and not exists (select 1 from public.one_shot_photos p where p.entry_id = e.id));
$$;
revoke execute on function public.one_shot_can_read_photo(text) from anon;
create policy "One-shot active own draft read"
  on storage.objects for select to authenticated
  using (bucket_id = 'one-shot-photos' and public.one_shot_can_read_photo(name));

-- p_user_id is supplied ONLY by the server after Auth /user verification.
create function public.resolve_one_shot_image(p_path text, p_user_id uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  photo public.one_shot_photos;
  entry public.one_shot_entries;
  checked_at timestamptz := clock_timestamp();
  expires_at timestamptz;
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
    if photo.user_id = p_user_id then
      expires_at := checked_at + interval '60 seconds';
    elsif photo.visible_until > checked_at then
      expires_at := least(checked_at + interval '60 seconds', photo.visible_until);
    else
      return null;
    end if;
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
revoke all on function public.resolve_one_shot_image(text, uuid) from public, anon, authenticated;
grant execute on function public.resolve_one_shot_image(text, uuid) to service_role;

commit;
