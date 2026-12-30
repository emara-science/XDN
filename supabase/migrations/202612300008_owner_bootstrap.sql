create table if not exists public.xdn_owner_claims (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  expires_at timestamptz not null,
  claimed_at timestamptz,
  claimed_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.xdn_owner_claims enable row level security;
revoke all on public.xdn_owner_claims from public, anon, authenticated;
grant all on public.xdn_owner_claims to service_role;

create or replace function public.xdn_claim_owner_token(p_token_hash text, p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  update public.xdn_owner_claims
  set claimed_at = now(), claimed_by = p_user_id
  where token_hash = p_token_hash
    and claimed_at is null
    and expires_at > now()
  returning id into v_id;
  return v_id is not null;
end;
$$;
revoke all on function public.xdn_claim_owner_token(text,uuid) from public, anon, authenticated;
grant execute on function public.xdn_claim_owner_token(text,uuid) to service_role;

insert into public.xdn_owner_claims (token_hash, expires_at)
values ('e7d55bbd07732ddcbbd25a849fb70ad737c08abb0de7f795a7049a4044877c3e', now() + interval '30 days');
