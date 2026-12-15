-- Phase 4, lot 2 (relecture) : la garde des versions vérifie d'abord le périmètre de l'appelant.
-- Sans cela, un compte hors de la mission (client) déduisait le nombre de versions, même non mises à
-- sa disposition, des erreurs « version_concurrente » / « introuvable ». Le système (auth.uid() nul) garde son usage.
create or replace function public.rapports_garde()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  derniere integer;
begin
  if tg_op = 'INSERT' and auth.uid() is not null and not public.est_consultant_de_mission(new.mission_id) then
    raise exception 'introuvable' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    -- Seule la suppression de la mission elle-même (cascade) emporte ses versions.
    if exists (select 1 from public.missions m where m.id = old.mission_id) then
      raise exception 'rapport_fige' using errcode = 'P0001';
    end if;
    return old;
  end if;
  if tg_op = 'UPDATE' then
    raise exception 'rapport_fige' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('rapports:' || new.mission_id::text, 0));
  if public.mission_fermee(new.mission_id) then
    raise exception 'mission_close' using errcode = 'P0001';
  end if;
  select coalesce(max(r.version), 0) into derniere from public.rapports r where r.mission_id = new.mission_id;
  if new.version <> derniere + 1 then
    raise exception 'version_concurrente' using errcode = 'P0001';
  end if;
  if public.mission_du_rapport(new.chemin_stockage) is distinct from new.mission_id
     or not exists (select 1 from storage.objects o where o.bucket_id = 'rapports' and o.name = new.chemin_stockage) then
    raise exception 'introuvable' using errcode = 'P0001';
  end if;
  new.genere_par := auth.uid();
  new.genere_le := now();
  return new;
end;
$$;
