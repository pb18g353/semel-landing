begin;

create or replace function public.one_shot_gallery(p_sort text default 'votes')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if p_sort not in ('latest', 'votes', 'views') or p_sort is null then
    raise exception 'Invalid gallery sort';
  end if;
  if p_sort = 'latest' then
    return coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'storage_path', p.storage_path, 'created_at', p.created_at,
      'visible_until', p.visible_until, 'votes', p.votes, 'views', p.views,
      'is_own', coalesce(p.user_id = auth.uid(), false), 'has_voted', exists (
        select 1 from public.one_shot_engagements e
        where e.photo_id = p.id and e.user_id = auth.uid() and e.action = 'vote'
      )) order by p.created_at desc, p.id)
      from public.one_shot_photos p where p.visible_until > statement_timestamp()), '[]'::jsonb);
  end if;
  return coalesce((select jsonb_agg(row_data order by score desc, created_at desc, id) from (
    select p.id, p.created_at, case when p_sort = 'votes' then p.votes else p.views end score,
      jsonb_build_object('id', p.id, 'storage_path', p.storage_path, 'created_at', p.created_at,
        'visible_until', p.visible_until, 'votes', p.votes, 'views', p.views,
        'is_own', coalesce(p.user_id = auth.uid(), false), 'has_voted', exists (
          select 1 from public.one_shot_engagements e
          where e.photo_id = p.id and e.user_id = auth.uid() and e.action = 'vote'
        )) row_data
    from public.one_shot_photos p where p.visible_until > statement_timestamp()
    order by score desc, p.created_at desc, p.id limit 100
  ) ranked), '[]'::jsonb);
end;
$$;

commit;