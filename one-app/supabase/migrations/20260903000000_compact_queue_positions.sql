begin;

with ranked_entries as (
  select
    id,
    row_number() over (order by position, created_at)::integer as compact_position
  from public.queue
  where status in ('waiting', 'notified', 'active')
)
update public.queue as queue_entry
set position = ranked_entries.compact_position
from ranked_entries
where queue_entry.id = ranked_entries.id
  and queue_entry.position is distinct from ranked_entries.compact_position;

create or replace function public.join_queue()
returns public.queue
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
  entry public.queue;
  next_position integer;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('one-app-queue'));
  perform public.advance_queue_internal();

  with ranked_entries as (
    select
      id,
      row_number() over (order by position, created_at)::integer as compact_position
    from public.queue
    where status in ('waiting', 'notified', 'active')
  )
  update public.queue as queue_entry
  set position = ranked_entries.compact_position
  from ranked_entries
  where queue_entry.id = ranked_entries.id
    and queue_entry.position is distinct from ranked_entries.compact_position;

  select * into entry
  from public.queue
  where user_id = caller_id
    and status in ('waiting', 'notified', 'active')
  order by created_at desc
  limit 1;

  if entry.id is not null then
    return entry;
  end if;

  select coalesce(max(position), 0) + 1 into next_position
  from public.queue
  where status in ('waiting', 'notified', 'active');

  insert into public.queue (user_id, position, status)
  values (caller_id, next_position, 'waiting')
  returning * into entry;

  perform public.advance_queue_internal();

  select * into entry from public.queue where id = entry.id;
  return entry;
end;
$$;

commit;