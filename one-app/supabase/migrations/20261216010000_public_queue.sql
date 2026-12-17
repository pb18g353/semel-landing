-- Oeffentliche Warteschlangen-Positionen fuer die Landingpage (anon lesbar).
-- Liefert Position + Handle + Wartezeit der wartenden Nutzer (keine sensiblen Daten).
create or replace function one_shot_public_queue(p_limit integer default 100)
returns table (queue_position integer, handle text, waiting_since timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (e.ticket)::integer as queue_position,
    coalesce(h.handle, 'nutzer-' || substr(e.user_id::text, 1, 6)) as handle,
    e.created_at as waiting_since
  from public.one_shot_entries e
  left join public.one_shot_handles h on h.user_id = e.user_id
  where e.status = 'waiting'
  order by e.ticket asc
  limit least(coalesce(p_limit, 100), 500);
$$;

revoke all on function one_shot_public_queue(integer) from public;
grant execute on function one_shot_public_queue(integer) to anon, authenticated;