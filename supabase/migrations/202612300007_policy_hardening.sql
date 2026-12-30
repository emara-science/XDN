-- Tighten XDN policies for projects where Supabase anonymous auth is enabled by other apps.
drop policy if exists "profiles_read_members" on public.profiles;
create policy "profiles_read_members" on public.profiles
for select to authenticated
using (
  (select auth.uid()) is not null
  and coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
);

-- Separate leadership write policies from member read policies to avoid permissive SELECT overlap.
drop policy if exists "announcements_manage_leadership" on public.announcements;
create policy "announcements_insert_leadership" on public.announcements
for insert to authenticated
with check ((select xdn_private.has_any_role(array['owner','leader','admin'])) and author_id = (select auth.uid()));
create policy "announcements_update_leadership" on public.announcements
for update to authenticated
using ((select xdn_private.has_any_role(array['owner','leader','admin'])))
with check ((select xdn_private.has_any_role(array['owner','leader','admin'])) and author_id = (select auth.uid()));
create policy "announcements_delete_leadership" on public.announcements
for delete to authenticated using ((select xdn_private.has_any_role(array['owner','leader','admin'])));

drop policy if exists "guides_manage_leadership" on public.player_guides;
create policy "guides_insert_leadership" on public.player_guides
for insert to authenticated
with check ((select xdn_private.has_any_role(array['owner','leader','admin'])) and author_id = (select auth.uid()));
create policy "guides_update_leadership" on public.player_guides
for update to authenticated
using ((select xdn_private.has_any_role(array['owner','leader','admin'])))
with check ((select xdn_private.has_any_role(array['owner','leader','admin'])) and author_id = (select auth.uid()));
create policy "guides_delete_leadership" on public.player_guides
for delete to authenticated using ((select xdn_private.has_any_role(array['owner','leader','admin'])));

drop policy if exists "diplomacy_manage_leadership" on public.diplomacy_entries;
create policy "diplomacy_insert_leadership" on public.diplomacy_entries
for insert to authenticated
with check ((select xdn_private.has_any_role(array['owner','leader','admin'])) and created_by = (select auth.uid()));
create policy "diplomacy_update_leadership" on public.diplomacy_entries
for update to authenticated
using ((select xdn_private.has_any_role(array['owner','leader','admin'])))
with check ((select xdn_private.has_any_role(array['owner','leader','admin'])) and created_by = (select auth.uid()));
create policy "diplomacy_delete_leadership" on public.diplomacy_entries
for delete to authenticated using ((select xdn_private.has_any_role(array['owner','leader','admin'])));

drop policy if exists "war_events_manage_leadership" on public.war_events;
create policy "war_events_insert_leadership" on public.war_events
for insert to authenticated
with check ((select xdn_private.has_any_role(array['owner','leader','admin'])) and created_by = (select auth.uid()));
create policy "war_events_update_leadership" on public.war_events
for update to authenticated
using ((select xdn_private.has_any_role(array['owner','leader','admin'])))
with check ((select xdn_private.has_any_role(array['owner','leader','admin'])) and created_by = (select auth.uid()));
create policy "war_events_delete_leadership" on public.war_events
for delete to authenticated using ((select xdn_private.has_any_role(array['owner','leader','admin'])));
