begin;

-- A selected photo must remain refreshable after it leaves latest/Top 100.
create function public.one_shot_photo(p_photo_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'storage_path', p.storage_path,
    'created_at', p.created_at, 'visible_until', p.visible_until, 'votes', p.votes, 'views', p.views,
    'is_own', coalesce(p.user_id = auth.uid(), false), 'has_voted', exists (
      select 1 from public.one_shot_engagements e
      where e.photo_id = p.id and e.user_id = auth.uid() and e.action = 'vote'
    ))
  from public.one_shot_photos p
  where p.id = p_photo_id and p.created_at <= statement_timestamp()
    and (p.visible_until > statement_timestamp() or p.user_id = auth.uid());
$$;
revoke all on function public.one_shot_photo(uuid) from public;
grant execute on function public.one_shot_photo(uuid) to anon, authenticated;

commit;
