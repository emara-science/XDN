create or replace function xdn_private.is_registered_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
    and exists (
      select 1 from public.profiles p
      where p.user_id = (select auth.uid())
    );
$$;
revoke all on function xdn_private.is_registered_member() from public, anon;
grant execute on function xdn_private.is_registered_member() to authenticated;

drop policy if exists "profiles_read_members" on public.profiles;
create policy "profiles_read_members" on public.profiles
for select to authenticated
using ((select xdn_private.is_registered_member()));
