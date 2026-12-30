-- Prevent authenticated members from self-assigning privileged roles.
revoke update on table public.profiles from authenticated;
grant update (preferred_language) on table public.profiles to authenticated;

-- The XDN role helper lives in xdn_private, not Supabase's private schema.
drop policy if exists "rank_evidence_read_owner_leader" on storage.objects;
create policy "rank_evidence_read_owner_leader"
on storage.objects for select to authenticated
using (
  bucket_id = 'rank-evidence'
  and (select xdn_private.has_any_role(array['owner','leader']))
);

drop policy if exists "rank_evidence_upload_owner_leader" on storage.objects;
create policy "rank_evidence_upload_owner_leader"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'rank-evidence'
  and (select xdn_private.has_any_role(array['owner','leader']))
  and (storage.foldername(name))[1] = 'weeks'
);

drop policy if exists "rank_evidence_update_owner_leader" on storage.objects;
create policy "rank_evidence_update_owner_leader"
on storage.objects for update to authenticated
using (
  bucket_id = 'rank-evidence'
  and (select xdn_private.has_any_role(array['owner','leader']))
)
with check (
  bucket_id = 'rank-evidence'
  and (select xdn_private.has_any_role(array['owner','leader']))
);

drop policy if exists "rank_evidence_delete_owner_leader" on storage.objects;
create policy "rank_evidence_delete_owner_leader"
on storage.objects for delete to authenticated
using (
  bucket_id = 'rank-evidence'
  and (select xdn_private.has_any_role(array['owner','leader']))
);