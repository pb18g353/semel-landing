begin;

alter table public.push_outbox
  add column if not exists attempts integer not null default 0,
  add column if not exists next_attempt_at timestamptz not null default now(),
  add column if not exists locked_at timestamptz,
  add column if not exists ticket_id text;

create index if not exists push_outbox_dispatch
  on public.push_outbox (next_attempt_at, created_at)
  where sent_at is null;

alter table public.photos add column if not exists username text;

update public.photos photos
set username = users.username
from public.users users
where users.id = photos.user_id and photos.username is null;

alter table public.photos alter column username set not null;

create or replace function public.set_photo_username()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  select users.username into new.username
  from public.users users
  where users.id = new.user_id;

  if new.username is null then
    raise exception 'Photo user profile not found' using errcode = '23503';
  end if;

  return new;
end;
$$;

drop trigger if exists set_photo_username on public.photos;
create trigger set_photo_username
before insert or update of user_id on public.photos
for each row execute function public.set_photo_username();

revoke all on function public.set_photo_username() from public, anon, authenticated;

create or replace view public.photo_feed
with (security_invoker = true)
as
select
  photos.id,
  photos.slot_id,
  photos.user_id,
  photos.storage_url,
  photos.city,
  photos.country,
  photos.latitude,
  photos.longitude,
  photos.view_count,
  photos.sponsored,
  photos.taken_at,
  photos.username
from public.photos photos;

create or replace function public.claim_push_outbox_batch(p_limit integer default 25)
returns table (
  id uuid,
  token text,
  title text,
  body text
)
language sql
security definer
set search_path = public, pg_temp
as $$
  with claimed as (
    select o.id
    from public.push_outbox o
    where o.sent_at is null
      and o.attempts < 6
      and o.next_attempt_at <= now()
      and (o.locked_at is null or o.locked_at < now() - interval '5 minutes')
    order by o.created_at
    for update skip locked
    limit greatest(1, least(coalesce(p_limit, 25), 100))
  ), locked as (
    update public.push_outbox o
    set locked_at = now()
    from claimed
    where o.id = claimed.id
    returning o.id, o.user_id, o.title, o.body
  )
  select locked.id, tokens.token, locked.title, locked.body
  from locked
  left join public.push_tokens tokens on tokens.user_id = locked.user_id;
$$;

create or replace function public.mark_push_outbox_sent(p_id uuid, p_ticket_id text default null)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update public.push_outbox
  set sent_at = now(),
      ticket_id = nullif(trim(p_ticket_id), ''),
      error = null,
      locked_at = null
  where id = p_id and sent_at is null;
$$;

create or replace function public.mark_push_outbox_failed(
  p_id uuid,
  p_error text,
  p_permanent boolean default false
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.push_outbox
  set attempts = attempts + 1,
      next_attempt_at = case
        when p_permanent then 'infinity'::timestamptz
        else now() + make_interval(secs => least(900, 15 * power(2, attempts)::integer))
      end,
      error = left(coalesce(nullif(trim(p_error), ''), 'Unknown push error'), 1000),
      locked_at = null
  where id = p_id and sent_at is null;

  if p_permanent then
    delete from public.push_tokens tokens
    using public.push_outbox outbox
    where outbox.id = p_id and tokens.user_id = outbox.user_id;
  end if;
end;
$$;

revoke all on function public.claim_push_outbox_batch(integer) from public, anon, authenticated;
revoke all on function public.mark_push_outbox_sent(uuid, text) from public, anon, authenticated;
revoke all on function public.mark_push_outbox_failed(uuid, text, boolean) from public, anon, authenticated;

grant execute on function public.claim_push_outbox_batch(integer) to service_role;
grant execute on function public.mark_push_outbox_sent(uuid, text) to service_role;
grant execute on function public.mark_push_outbox_failed(uuid, text, boolean) to service_role;

commit;