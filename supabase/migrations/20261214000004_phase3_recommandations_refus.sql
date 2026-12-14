-- Phase 3, lot 2 : une observation supprimée entre-temps se signale comme telle (et non comme « autre mission »).
create or replace function public.recommandation_observations_garde()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  lien public.recommandation_observations := case when tg_op = 'DELETE' then old else new end;
  mission_reco uuid;
  mission_obs uuid;
begin
  select r.mission_id into mission_reco from public.recommandations r where r.id = lien.recommandation_id;
  -- Recommandation déjà supprimée (cascade) : rien à vérifier.
  if mission_reco is null then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if public.mission_fermee(mission_reco) then
    raise exception 'mission_close' using errcode = 'P0001';
  end if;
  if tg_op = 'INSERT' then
    select o.mission_id into mission_obs from public.observations o where o.id = new.observation_id;
    if mission_obs is null then
      raise exception 'observation_introuvable' using errcode = 'P0001';
    end if;
    if mission_obs <> mission_reco then
      raise exception 'mission_differente' using errcode = 'P0001';
    end if;
    return new;
  end if;
  return old;
end;
$$;
