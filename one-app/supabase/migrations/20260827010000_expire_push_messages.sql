begin;

alter table public.push_outbox add column if not exists expires_at timestamptz;

update public.push_outbox
set expires_at = created_at + interval '30 seconds'
where expires_at is null;

alter table public.push_outbox
  alter column expires_at set default now() + interval '30 seconds',
  alter column expires_at set not null;

create or replace function public.claim_push_outbox_batch(p_limit integer default 25)
returns table (
  id uuid,
  token text,
  title text,
  body text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.push_outbox
  set attempts = 6,
      next_attempt_at = 'infinity'::timestamptz,
      error = 'Push notification expired before delivery',
      locked_at = null
  where sent_at is null
    and attempts < 6
    and expires_at <= now();

  return query
  with claimed as (
    select outbox.id
    from public.push_outbox outbox
    where outbox.sent_at is null
      and outbox.attempts < 6
      and outbox.expires_at > now()
      and outbox.next_attempt_at <= now()
      and (outbox.locked_at is null or outbox.locked_at < now() - interval '5 minutes')
    order by outbox.created_at
    for update skip locked
    limit greatest(1, least(coalesce(p_limit, 25), 100))
  ), locked as (
    update public.push_outbox outbox
    set locked_at = now()
    from claimed
    where outbox.id = claimed.id
    returning outbox.id, outbox.user_id, outbox.title, outbox.body
  )
  select locked.id, tokens.token, locked.title, locked.body
  from locked
  left join public.push_tokens tokens on tokens.user_id = locked.user_id;
end;
$$;

revoke all on function public.claim_push_outbox_batch(integer) from public, anon, authenticated;
grant execute on function public.claim_push_outbox_batch(integer) to service_role;

commit;