begin;

drop policy if exists "Authenticated users can upload photos" on storage.objects;

create policy "Block legacy photo inserts"
  on storage.objects as restrictive for insert to anon, authenticated
  with check (bucket_id <> 'photos');
create policy "Block legacy photo updates"
  on storage.objects as restrictive for update to anon, authenticated
  using (bucket_id <> 'photos') with check (bucket_id <> 'photos');
create policy "Block legacy photo deletes"
  on storage.objects as restrictive for delete to anon, authenticated
  using (bucket_id <> 'photos');

commit;