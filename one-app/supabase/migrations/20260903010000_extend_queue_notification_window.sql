begin;

alter table public.push_outbox
  alter column expires_at set default now() + interval '2 minutes';

create or replace function public.advance_queue_internal()
returns public.queue
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  next_entry public.queue;
begin
  update public.queue
  set status = 'expired'
  where status = 'notified'
    and expires_at <= now();

  if exists (select 1 from public.slots where status = 'active')
     or exists (
       select 1 from public.queue
       where status = 'notified' and expires_at > now()
     ) then
    return null;
  end if;

  select * into next_entry
  from public.queue
  where status = 'waiting'
  order by position, created_at
  for update skip locked
  limit 1;

  if next_entry.id is null then
    return null;
  end if;

  update public.queue
  set status = 'notified',
      notified_at = now(),
      expires_at = now() + interval '2 minutes'
  where id = next_entry.id
  returning * into next_entry;

  insert into public.push_outbox (user_id, title, body)
  values (next_entry.user_id, 'Du bist dran!', 'Oeffne die App und mach dein Foto!');

  return next_entry;
end;
$$;

revoke all on function public.advance_queue_internal() from public, anon, authenticated;

commit;