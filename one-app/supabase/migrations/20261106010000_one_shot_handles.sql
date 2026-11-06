begin;

create table public.one_shot_handles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z][a-z0-9_]{2,23}$'),
  updated_at timestamptz not null default clock_timestamp()
);
alter table public.one_shot_handles enable row level security;
revoke all on public.one_shot_handles from public, anon, authenticated;

create function public.one_shot_my_handle()
returns text language sql stable security definer set search_path = '' as $$
  select h.handle from public.one_shot_handles h where h.user_id = auth.uid();
$$;

create function public.set_one_shot_handle(p_handle text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := auth.uid();
  normalized text := lower(btrim(p_handle));
begin
  if actor_id is null or not exists (
    select 1 from auth.users u where u.id = actor_id
      and (u.email_confirmed_at is not null or u.phone_confirmed_at is not null)
      and not coalesce(u.is_anonymous, false)
  ) or one_shot_private.is_suspended(actor_id) then
    raise exception 'Verified account required' using errcode = '42501';
  end if;
  if normalized is null or normalized !~ '^[a-z][a-z0-9_]{2,23}$'
    or normalized ~ '^(admin|support|moderator|one_)[a-z0-9_]*$' then
    raise exception 'Invalid username' using errcode = '22023';
  end if;
  insert into public.one_shot_handles(user_id, handle) values (actor_id, normalized)
    on conflict (user_id) do update
      set handle = excluded.handle, updated_at = clock_timestamp();
  return normalized;
end;
$$;

create function public.search_one_shot_handles(p_query text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  viewer_id uuid := auth.uid();
  prefix text := lower(btrim(p_query));
begin
  if viewer_id is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if prefix is null or prefix !~ '^[a-z][a-z0-9_]{1,23}$' then return '[]'::jsonb; end if;
  return (
    select coalesce(jsonb_agg(result.handle order by result.handle), '[]'::jsonb)
    from (
      select h.handle from public.one_shot_handles h
      where starts_with(h.handle, prefix)
        and h.user_id <> viewer_id
        and not one_shot_private.is_suspended(h.user_id)
        and not exists (
          select 1 from public.one_shot_blocks b
          where (b.blocker_id = viewer_id and b.blocked_id = h.user_id)
            or (b.blocker_id = h.user_id and b.blocked_id = viewer_id)
        )
      order by h.handle limit 10
    ) result
  );
end;
$$;

revoke all on function public.one_shot_my_handle(), public.set_one_shot_handle(text), public.search_one_shot_handles(text)
  from public, anon, authenticated;
grant execute on function public.one_shot_my_handle(), public.set_one_shot_handle(text), public.search_one_shot_handles(text)
  to authenticated;

commit;