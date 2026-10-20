create or replace function one_shot_private.is_business(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.one_shot_business_approvals b join auth.users u on u.id = b.user_id
    where b.user_id = p_user and u.email_confirmed_at is not null
      and u.phone_confirmed_at is not null and coalesce(u.phone, '') <> ''
      and not coalesce(u.is_anonymous, false)
  );
$$;