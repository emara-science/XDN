grant update (preferred_language) on public.profiles to authenticated;
drop policy if exists "profiles_update_language_self" on public.profiles;
create policy "profiles_update_language_self" on public.profiles
for update to authenticated
using (
  user_id = (select auth.uid())
  and coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
)
with check (
  user_id = (select auth.uid())
  and coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
);
