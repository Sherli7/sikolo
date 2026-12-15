-- Phase 5, lot 1 : premier jet de la synthèse et de la conclusion par l'IA.
-- Rien ne part vers le service d'IA sans l'accord donné ici, mission par mission, par l'administration.

alter table public.missions add column ia_autorisee boolean not null default false;

comment on column public.missions.ia_autorisee is 'Vrai : l''équipe peut demander un premier jet à l''IA (constats et recommandations envoyés, sans nom de personne ni de l''institution). Modifiable par l''administration seule, après accord du client.';

grant update (ia_autorisee) on public.missions to authenticated;

create function public.missions_ia_garde()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.ia_autorisee is distinct from old.ia_autorisee and auth.uid() is not null and not public.est_admin() then
    raise exception 'reserve_admin' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger missions_ia_garde before update of ia_autorisee on public.missions
  for each row execute function public.missions_ia_garde();

create function public.missions_ia_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.ia_autorisee is distinct from old.ia_autorisee then
    perform public.journaliser('mission', new.id, 'ia_autorisee', 'mission', new.id,
      jsonb_build_object('autorisee', new.ia_autorisee));
  end if;
  return null;
end;
$$;

create trigger missions_ia_journal after update of ia_autorisee on public.missions
  for each row execute function public.missions_ia_journal();

-- Vérifie qu'une demande de premier jet est permise, puis la note au journal (sans aucun texte).
-- Appelée par le serveur avant tout envoi au service d'IA.
create function public.demander_premier_jet(m uuid, champ text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  etat_mission text;
  accord boolean;
begin
  if champ is null or champ not in ('synthese', 'conclusion') then
    raise exception 'champ_protege' using errcode = 'P0001';
  end if;
  if auth.uid() is null or not (public.est_admin() or public.est_consultant_de_mission(m)) then
    raise exception 'introuvable' using errcode = 'P0001';
  end if;
  select mi.etat, mi.ia_autorisee into etat_mission, accord from public.missions mi where mi.id = m;
  if not found then
    raise exception 'introuvable' using errcode = 'P0001';
  end if;
  if etat_mission <> 'en_cours' then
    raise exception 'mission_close' using errcode = 'P0001';
  end if;
  if not accord then
    raise exception 'ia_non_autorisee' using errcode = 'P0001';
  end if;
  perform public.journaliser('mission', m, 'premier_jet', 'mission', m, jsonb_build_object('champ', champ));
end;
$$;

revoke all on function public.demander_premier_jet(uuid, text) from public, anon;
grant execute on function public.demander_premier_jet(uuid, text) to authenticated;
