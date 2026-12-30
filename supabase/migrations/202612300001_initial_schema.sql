-- XDN initial production schema.
-- Apply only after confirming this is the intended Supabase project.
create extension if not exists pgcrypto;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[A-Za-z0-9_.-]{3,24}$'),
  player_name text not null,
  role text not null default 'member' check (role in ('owner','leader','admin','member')),
  preferred_language text not null default 'en' check (preferred_language in ('en','ar','fr','id','de','ru','tr')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function private.has_any_role(allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.user_id = (select auth.uid())
      and p.role = any(allowed_roles)
  );
$$;
revoke all on function private.has_any_role(text[]) from public, anon;
grant execute on function private.has_any_role(text[]) to authenticated;

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (length(body) between 1 and 3000),
  created_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id),
  title text not null check (length(title) between 1 and 180),
  body text not null check (length(body) between 1 and 10000),
  translations jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.player_guides (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id),
  title text not null check (length(title) between 1 and 180),
  body text not null check (length(body) between 1 and 15000),
  translations jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.diplomacy_entries (
  id uuid primary key default gen_random_uuid(),
  entry_type text not null check (entry_type in ('ally','enemy','open_alliance')),
  alliance_name text not null,
  kingdom text,
  notes text,
  membership_open boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.war_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  starts_at timestamptz,
  ends_at timestamptz,
  event_status text not null default 'scheduled' check (event_status in ('scheduled','active','completed','cancelled')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.war_updates (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id),
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.rank_weeks (
  id uuid primary key default gen_random_uuid(),
  week_start date not null,
  week_end date not null,
  status text not null default 'collecting' check (status in ('collecting','finalized')),
  report_path text,
  finalized_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (week_end >= week_start),
  unique (week_start)
);

create table if not exists public.rank_uploads (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references public.rank_weeks(id) on delete cascade,
  evidence_type text not null check (evidence_type in ('power_kills','hunting','dragon_arena','achievements','guild_fest')),
  storage_path text not null,
  notes text,
  uploaded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.rank_recommendations (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references public.rank_weeks(id) on delete cascade,
  player_name text not null,
  recommendation text not null,
  action text not null check (action in ('promote','keep','demote','remove','review')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.chat_messages enable row level security;
alter table public.announcements enable row level security;
alter table public.player_guides enable row level security;
alter table public.diplomacy_entries enable row level security;
alter table public.war_events enable row level security;
alter table public.war_updates enable row level security;
alter table public.rank_weeks enable row level security;
alter table public.rank_uploads enable row level security;
alter table public.rank_recommendations enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles are provisioned by a trusted server function; clients cannot set roles.
create policy "profiles_read_self_or_leadership" on public.profiles
for select to authenticated
using (user_id = (select auth.uid()) or (select private.has_any_role(array['owner','leader','admin'])));

create policy "chat_read_members" on public.chat_messages
for select to authenticated using (exists (
  select 1 from public.profiles p where p.user_id = (select auth.uid())
));
create policy "chat_insert_self" on public.chat_messages
for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.user_id = (select auth.uid())
  )
);
create policy "chat_delete_self_or_leader" on public.chat_messages
for delete to authenticated using (
  user_id = (select auth.uid()) or (select private.has_any_role(array['owner','leader']))
);

create policy "announcements_read_members" on public.announcements
for select to authenticated using (exists (
  select 1 from public.profiles p where p.user_id = (select auth.uid())
));
create policy "announcements_manage_leadership" on public.announcements
for all to authenticated
using ((select private.has_any_role(array['owner','leader','admin'])))
with check ((select private.has_any_role(array['owner','leader','admin'])) and author_id = (select auth.uid()));

create policy "guides_read_members" on public.player_guides
for select to authenticated using (exists (
  select 1 from public.profiles p where p.user_id = (select auth.uid())
));
create policy "guides_manage_leadership" on public.player_guides
for all to authenticated
using ((select private.has_any_role(array['owner','leader','admin'])))
with check ((select private.has_any_role(array['owner','leader','admin'])) and author_id = (select auth.uid()));

create policy "diplomacy_read_members" on public.diplomacy_entries
for select to authenticated using (exists (
  select 1 from public.profiles p where p.user_id = (select auth.uid())
));
create policy "diplomacy_manage_leadership" on public.diplomacy_entries
for all to authenticated
using ((select private.has_any_role(array['owner','leader','admin'])))
with check ((select private.has_any_role(array['owner','leader','admin'])) and created_by = (select auth.uid()));

create policy "war_events_read_members" on public.war_events
for select to authenticated using (exists (
  select 1 from public.profiles p where p.user_id = (select auth.uid())
));
create policy "war_events_manage_leadership" on public.war_events
for all to authenticated
using ((select private.has_any_role(array['owner','leader','admin'])))
with check ((select private.has_any_role(array['owner','leader','admin'])) and created_by = (select auth.uid()));

create policy "war_updates_read_members" on public.war_updates
for select to authenticated using (exists (
  select 1 from public.profiles p where p.user_id = (select auth.uid())
));
create policy "war_updates_insert_leadership" on public.war_updates
for insert to authenticated with check (
  author_id = (select auth.uid()) and (select private.has_any_role(array['owner','leader','admin']))
);
create policy "war_updates_delete_leadership" on public.war_updates
for delete to authenticated using ((select private.has_any_role(array['owner','leader'])));

-- Rank Bot: Owner and Leader only. Admins are deliberately excluded.
create policy "rank_weeks_owner_leader" on public.rank_weeks
for all to authenticated
using ((select private.has_any_role(array['owner','leader'])))
with check ((select private.has_any_role(array['owner','leader'])) and created_by = (select auth.uid()));
create policy "rank_uploads_owner_leader" on public.rank_uploads
for all to authenticated
using ((select private.has_any_role(array['owner','leader'])))
with check ((select private.has_any_role(array['owner','leader'])) and uploaded_by = (select auth.uid()));
create policy "rank_recommendations_owner_leader" on public.rank_recommendations
for all to authenticated
using ((select private.has_any_role(array['owner','leader'])))
with check ((select private.has_any_role(array['owner','leader'])) and created_by = (select auth.uid()));

create policy "audit_read_owner_leader" on public.audit_logs
for select to authenticated using ((select private.has_any_role(array['owner','leader'])));
create policy "audit_insert_authenticated" on public.audit_logs
for insert to authenticated with check (actor_id = (select auth.uid()));

grant select on public.profiles to authenticated;
grant select, insert, delete on public.chat_messages to authenticated;
grant select, insert, update, delete on public.announcements to authenticated;
grant select, insert, update, delete on public.player_guides to authenticated;
grant select, insert, update, delete on public.diplomacy_entries to authenticated;
grant select, insert, update, delete on public.war_events to authenticated;
grant select, insert, delete on public.war_updates to authenticated;
grant select, insert, update, delete on public.rank_weeks to authenticated;
grant select, insert, update, delete on public.rank_uploads to authenticated;
grant select, insert, update, delete on public.rank_recommendations to authenticated;
grant select, insert on public.audit_logs to authenticated;
