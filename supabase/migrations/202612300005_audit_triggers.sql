-- Server-side audit trail for sensitive alliance administration changes.
drop policy if exists "audit_insert_authenticated" on public.audit_logs;
revoke insert on public.audit_logs from authenticated;

create or replace function private.write_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid;
  v_entity_id text;
  v_old jsonb;
  v_new jsonb;
begin
  v_actor := auth.uid();
  if tg_op = 'INSERT' then
    v_new := to_jsonb(new);
    v_entity_id := v_new ->> 'id';
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    v_entity_id := v_new ->> 'id';
  else
    v_old := to_jsonb(old);
    v_entity_id := v_old ->> 'id';
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    v_actor,
    lower(tg_op),
    tg_table_name,
    v_entity_id,
    jsonb_build_object('old', v_old, 'new', v_new)
  );

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function private.write_audit_log() from public, anon, authenticated;

drop trigger if exists audit_profiles on public.profiles;
create trigger audit_profiles after update of role on public.profiles
for each row when (old.role is distinct from new.role)
execute function private.write_audit_log();

drop trigger if exists audit_announcements on public.announcements;
create trigger audit_announcements after insert or update or delete on public.announcements
for each row execute function private.write_audit_log();

drop trigger if exists audit_player_guides on public.player_guides;
create trigger audit_player_guides after insert or update or delete on public.player_guides
for each row execute function private.write_audit_log();

drop trigger if exists audit_diplomacy_entries on public.diplomacy_entries;
create trigger audit_diplomacy_entries after insert or update or delete on public.diplomacy_entries
for each row execute function private.write_audit_log();

drop trigger if exists audit_war_events on public.war_events;
create trigger audit_war_events after insert or update or delete on public.war_events
for each row execute function private.write_audit_log();

drop trigger if exists audit_war_updates on public.war_updates;
create trigger audit_war_updates after insert or update or delete on public.war_updates
for each row execute function private.write_audit_log();

drop trigger if exists audit_rank_weeks on public.rank_weeks;
create trigger audit_rank_weeks after insert or update or delete on public.rank_weeks
for each row execute function private.write_audit_log();

drop trigger if exists audit_rank_uploads on public.rank_uploads;
create trigger audit_rank_uploads after insert or update or delete on public.rank_uploads
for each row execute function private.write_audit_log();

drop trigger if exists audit_rank_recommendations on public.rank_recommendations;
create trigger audit_rank_recommendations after insert or update or delete on public.rank_recommendations
for each row execute function private.write_audit_log();
