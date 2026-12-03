-- Fix for one_shot_top100: the inner subquery selected the whole row as a
-- column, and the outer query referenced fields on it (ranked.photo.user_id).
-- PostgreSQL cannot do field access on a composite column, so select only the
-- id and join back to one_shot_photos in the outer query.
create or replace function public.one_shot_top100(p_period text default 'all')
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

revoke all on function public.one_shot_top100(text) from public, anon, authenticated;
grant execute on function public.one_shot_top100(text) to anon, authenticated;
