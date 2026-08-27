begin;

do $$
begin
  if exists (
    select 1
    from public.photos
    group by slot_id
    having count(*) > 1
  ) then
    raise exception 'Cannot enforce photo idempotency: duplicate slot photos exist';
  end if;

  if exists (
    select 1
    from public.photos photos
    where not exists (
      select 1
      from storage.objects objects
      where objects.bucket_id = 'photos'
        and photos.storage_url like '%/object/public/photos/' || objects.name
    )
  ) then
    raise exception 'Cannot enforce photo integrity: referenced storage objects are missing';
  end if;
end;
$$;

create unique index if not exists one_photo_per_slot
  on public.photos (slot_id);

create or replace function public.validate_photo_storage_object()
returns trigger
language plpgsql
security definer
set search_path = public, storage, pg_temp
as $$
declare
  expected_path text := new.user_id::text || '/' || new.slot_id::text || '.jpg';
begin
  if new.storage_url not like '%/object/public/photos/' || expected_path then
    raise exception 'Photo URL does not match user and slot' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from storage.objects
    where bucket_id = 'photos' and name = expected_path
  ) then
    raise exception 'Photo storage object does not exist' using errcode = '23503';
  end if;

  return new;
end;
$$;

drop trigger if exists validate_photo_storage_object on public.photos;
create trigger validate_photo_storage_object
before insert or update of user_id, slot_id, storage_url on public.photos
for each row execute function public.validate_photo_storage_object();

revoke all on function public.validate_photo_storage_object() from public, anon, authenticated;

drop policy if exists "Users update own photo files" on storage.objects;
create policy "Users update own photo files"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

commit;