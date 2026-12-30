create table if not exists public.rank_week_reports (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references public.rank_weeks(id) on delete cascade,
  report_type text not null check (report_type in ('hunting')),
  body text not null check (length(body) between 1 and 20000),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.rank_week_reports enable row level security;
create policy "rank_week_reports_owner_leader" on public.rank_week_reports
for all to authenticated
using ((select xdn_private.has_any_role(array['owner','leader'])))
with check ((select xdn_private.has_any_role(array['owner','leader'])) and created_by = (select auth.uid()));
grant select, insert, update, delete on public.rank_week_reports to authenticated;
create index if not exists rank_week_reports_week_idx on public.rank_week_reports (week_id, created_at desc);
