-- Phase 2, corrections après la relecture finale.

-- 1. Le motif de clôture est un texte libre (il peut citer une personne) : il reste sur la mission, modifiable,
--    et le journal immuable ne garde que l'état et le fait qu'un motif a été donné.
create or replace function public.missions_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.journaliser('mission', new.id, 'creation', 'mission', new.id,
      jsonb_build_object('etape', new.etape, 'demande_id', new.demande_id));
    return null;
  end if;
  if new.etape is distinct from old.etape then
    perform public.journaliser('mission', new.id, 'changement_etape', 'mission', new.id,
      jsonb_build_object('avant', old.etape, 'apres', new.etape));
  end if;
  if new.consultant_id is distinct from old.consultant_id then
    perform public.journaliser('mission', new.id, 'changement_consultant', 'mission', new.id,
      jsonb_build_object('avant', old.consultant_id, 'apres', new.consultant_id));
  end if;
  if new.date_debut is distinct from old.date_debut or new.date_fin is distinct from old.date_fin then
    perform public.journaliser('mission', new.id, 'changement_dates', 'mission', new.id,
      jsonb_build_object('date_debut', new.date_debut, 'date_fin', new.date_fin));
  end if;
  if new.etat is distinct from old.etat then
    if new.etat = 'en_cours' then
      perform public.journaliser('mission', new.id, 'reouverture', 'mission', new.id, jsonb_build_object('avant', old.etat));
    else
      perform public.journaliser('mission', new.id, 'cloture', 'mission', new.id,
        jsonb_build_object('etat', new.etat, 'motif_renseigne', btrim(coalesce(new.motif_cloture, '')) <> ''));
    end if;
  end if;
  if new.titre is distinct from old.titre or new.formule is distinct from old.formule then
    perform public.journaliser('mission', new.id, 'modification', 'mission', new.id,
      jsonb_build_object('champs', public.champs_modifies(
        jsonb_build_object('titre', old.titre, 'formule', old.formule),
        jsonb_build_object('titre', new.titre, 'formule', new.formule))));
  end if;
  return null;
end;
$$;

-- 2. Une mission close est figée pour le consultant (titre, dates, motif) : la conception limite ses
--    modifications aux missions en cours. L'administration peut corriger, ou rouvrir.
create or replace function public.missions_garde()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  personne boolean := auth.uid() is not null;
  admin boolean := public.est_admin();
begin
  if tg_op = 'INSERT' then
    if new.demande_id is not null and coalesce(current_setting('sikolo.conversion', true), '') <> 'oui' then
      raise exception 'champ_protege' using errcode = 'P0001';
    end if;
    return new;
  end if;

  if personne and not admin then
    if new.consultant_id is distinct from old.consultant_id or new.formule is distinct from old.formule then
      raise exception 'reserve_admin' using errcode = 'P0001';
    end if;
    if old.etat <> 'en_cours' and new.etat = 'en_cours' then
      raise exception 'reserve_admin' using errcode = 'P0001';
    end if;
    if old.etat <> 'en_cours' and (
      new.titre is distinct from old.titre
      or new.date_debut is distinct from old.date_debut
      or new.date_fin is distinct from old.date_fin
      or new.motif_cloture is distinct from old.motif_cloture
    ) then
      raise exception 'mission_close' using errcode = 'P0001';
    end if;
  end if;
  if new.institution_id is distinct from old.institution_id or new.demande_id is distinct from old.demande_id then
    raise exception 'champ_protege' using errcode = 'P0001';
  end if;

  if new.etape is distinct from old.etape and (old.etat <> 'en_cours' or new.etat <> 'en_cours') then
    raise exception 'mission_close' using errcode = 'P0001';
  end if;
  if new.etat = 'abandonnee' and btrim(coalesce(new.motif_cloture, '')) = '' then
    raise exception 'motif_obligatoire' using errcode = 'P0001';
  end if;

  if new.etat is distinct from old.etat then
    if new.etat = 'en_cours' then
      new.cloturee_le := null;
      new.motif_cloture := null;
    elsif old.etat = 'en_cours' then
      new.cloturee_le := now();
    else
      raise exception 'mission_close' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
