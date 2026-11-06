begin;

-- Keep the existing prelaunch checks fail-closed until a separately reviewed launch migration.
do $$
begin
  if (select launch_at from public.one_shot_settings where singleton)
      is distinct from timestamptz '2027-01-01 00:01:00 Europe/Zurich' then
    raise exception 'Unexpected launch setting; do not overwrite a changed launch plan';
  end if;
  update public.one_shot_settings
    set launch_at = timestamptz '9999-12-31 00:00:00+00'
    where singleton;
end;
$$;

commit;