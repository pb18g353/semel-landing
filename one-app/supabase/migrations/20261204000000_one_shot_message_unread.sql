begin;

-- Unread tracking for chat messages: a received message is unread until the
-- recipient opens the chat (or the conversation), which stamps read_at.
alter table public.one_shot_messages add column read_at timestamptz;

create index one_shot_messages_unread_idx
  on public.one_shot_messages (recipient_id, created_at)
  where read_at is null;

create function public.one_shot_unread_count()
returns bigint language plpgsql stable security definer set search_path = '' as $$
declare
  viewer_id uuid := auth.uid();
begin
  if viewer_id is null then return 0; end if;
  return (
    select count(*) from public.one_shot_messages
    where recipient_id = viewer_id and read_at is null
  );
end;
$$;

create function public.mark_one_shot_messages_read()
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := one_shot_private.actor();
begin
  update public.one_shot_messages
    set read_at = clock_timestamp()
    where recipient_id = actor_id and read_at is null;
end;
$$;

revoke all on function public.one_shot_unread_count() from public, anon, authenticated;
grant execute on function public.one_shot_unread_count() to authenticated;

revoke all on function public.mark_one_shot_messages_read() from public, anon, authenticated;
grant execute on function public.mark_one_shot_messages_read() to authenticated;

commit;
