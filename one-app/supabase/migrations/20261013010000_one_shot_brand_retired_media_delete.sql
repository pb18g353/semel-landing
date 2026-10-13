begin;

create policy "Brand owners can select retired media for deletion"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'one-shot-brand-media'
    and public.one_shot_brand_delete_allowed(name)
  );

commit;
