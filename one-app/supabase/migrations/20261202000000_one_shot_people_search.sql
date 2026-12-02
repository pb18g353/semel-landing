begin;

-- People search for starting a new chat: returns handle + user_id pairs.
-- Same filters as search_one_shot_handles (prefix match, exclude self,
-- exclude suspended, exclude blocked, limit 10).
create function public.search_one_shot_people(p_query text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  viewer_id uuid := auth.uid();
  prefix text := lower(btrim(p_query));
begin
  if viewer_id is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if prefix is null or prefix !~ '^[a-z][a-z0-9_]{1,23}$' then return '[]'::jsonb; end if;
  return (
    select coalesce(jsonb_agg(result.person order by result.handle), '[]'::jsonb)
    from (
      select jsonb_build_object('handle', h.handle, 'user_id', h.user_id) as person, h.handle
      from public.one_shot_handles h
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

revoke all on function public.search_one_shot_people(text) from public, anon, authenticated;
grant execute on function public.search_one_shot_people(text) to authenticated;

commit;
