-- Owner-only control panel, role management and translation cache.
create table if not exists public.xdn_owner_settings (
  singleton boolean primary key default true check (singleton),
  alliance_name text not null default 'XDN Alliance' check (length(alliance_name) between 2 and 80),
  default_language text not null default 'en' check (default_language in ('en','ar','fr','id','de','ru','tr')),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
alter table public.xdn_owner_settings enable row level security;
revoke all on public.xdn_owner_settings from public, anon;
grant select, insert, update on public.xdn_owner_settings to authenticated;
drop policy if exists "xdn_owner_settings_owner_only" on public.xdn_owner_settings;
create policy "xdn_owner_settings_owner_only" on public.xdn_owner_settings
for all to authenticated
using ((select xdn_private.has_any_role(array['owner'])))
with check ((select xdn_private.has_any_role(array['owner'])) and (updated_by = (select auth.uid()) or updated_by is null));
insert into public.xdn_owner_settings(singleton) values (true) on conflict (singleton) do nothing;

create or replace function public.xdn_owner_set_member_role(p_user_id uuid, p_role text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_changed integer;
begin
  if not (select xdn_private.has_any_role(array['owner'])) then
    raise exception 'Owner access required';
  end if;
  if p_role not in ('leader','admin','member') then
    raise exception 'Only leader, admin or member can be assigned here';
  end if;
  update public.profiles
    set role = p_role, updated_at = now()
    where user_id = p_user_id and role <> 'owner';
  get diagnostics v_changed = row_count;
  return v_changed = 1;
end;
$$;
revoke all on function public.xdn_owner_set_member_role(uuid,text) from public, anon;
grant execute on function public.xdn_owner_set_member_role(uuid,text) to authenticated;

alter table public.chat_messages add column if not exists source_language text not null default 'en'
  check (source_language in ('en','ar','fr','id','de','ru','tr'));
alter table public.announcements add column if not exists source_language text not null default 'en'
  check (source_language in ('en','ar','fr','id','de','ru','tr'));
alter table public.player_guides add column if not exists source_language text not null default 'en'
  check (source_language in ('en','ar','fr','id','de','ru','tr'));

create table if not exists public.xdn_translation_cache (
  cache_key text primary key,
  source_language text not null check (source_language in ('en','ar','fr','id','de','ru','tr')),
  target_language text not null check (target_language in ('en','ar','fr','id','de','ru','tr')),
  translated_text text not null,
  created_at timestamptz not null default now()
);
alter table public.xdn_translation_cache enable row level security;
revoke all on public.xdn_translation_cache from public, anon, authenticated;
grant all on public.xdn_translation_cache to service_role;
