-- Private Rank Bot evidence storage.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'rank-evidence',
  'rank-evidence',
  false,
  15728640,
  array['image/jpeg','image/png','image/webp','application/pdf']
)
on conflict (id) do nothing;

create policy "rank_evidence_read_owner_leader"
on storage.objects for select to authenticated
using (
  bucket_id = 'rank-evidence'
  and (select private.has_any_role(array['owner','leader']))
);

create policy "rank_evidence_upload_owner_leader"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'rank-evidence'
  and (select private.has_any_role(array['owner','leader']))
  and (storage.foldername(name))[1] = 'weeks'
);

create policy "rank_evidence_update_owner_leader"
on storage.objects for update to authenticated
using (
  bucket_id = 'rank-evidence'
  and (select private.has_any_role(array['owner','leader']))
)
with check (
  bucket_id = 'rank-evidence'
  and (select private.has_any_role(array['owner','leader']))
);

create policy "rank_evidence_delete_owner_leader"
on storage.objects for delete to authenticated
using (
  bucket_id = 'rank-evidence'
  and (select private.has_any_role(array['owner','leader']))
);
