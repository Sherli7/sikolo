-- Phase 2, lot 4 : l'administration règle les coordonnées, les réseaux et les tarifs du site public.
-- Les droits du public (phase 1) ne changent pas ; les consultants ne reçoivent aucun droit nouveau.

-- ---------------------------------------------------------------------------
-- Garde-fou : les cinq lignes des formules ne se créent ni ne se suppriment
-- ---------------------------------------------------------------------------
create function public.tarifs_garde()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return coalesce(new, old);  -- connexion d'administration de la base (migrations, graines)
  end if;
  if tg_op = 'DELETE' and old.formule is not null then
    raise exception 'formule_protegee' using errcode = 'P0001';
  end if;
  if tg_op = 'INSERT' and new.formule is not null then
    raise exception 'formule_protegee' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger tarifs_garde before insert or delete on public.tarifs
  for each row execute function public.tarifs_garde();

-- ---------------------------------------------------------------------------
-- Journal (portée admin ; aucune donnée personnelle)
-- ---------------------------------------------------------------------------
-- Les paramètres du site forment une seule ligne, sans identifiant propre.
alter table public.journal_activite alter column entite_id drop not null;

create function public.parametres_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.afficher_tarifs is distinct from old.afficher_tarifs then
    perform public.journaliser('parametres', null, 'affichage_tarifs', 'admin', null,
      jsonb_build_object('avant', old.afficher_tarifs, 'apres', new.afficher_tarifs));
  end if;
  if (new.email_contact, new.telephone, new.adresse) is distinct from (old.email_contact, old.telephone, old.adresse) then
    perform public.journaliser('parametres', null, 'modification_coordonnees', 'admin', null,
      jsonb_build_object('champs', public.champs_modifies(
        jsonb_build_object('email_contact', old.email_contact, 'telephone', old.telephone, 'adresse', old.adresse),
        jsonb_build_object('email_contact', new.email_contact, 'telephone', new.telephone, 'adresse', new.adresse))));
  end if;
  return null;
end;
$$;

create trigger parametres_journal after update on public.parametres_site
  for each row execute function public.parametres_journal();

create function public.tarifs_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.journaliser('tarif', new.id, 'ajout_prestation', 'admin', null, jsonb_build_object('prestation', new.prestation));
  elsif tg_op = 'DELETE' then
    perform public.journaliser('tarif', old.id, 'suppression_prestation', 'admin', null, jsonb_build_object('prestation', old.prestation));
  else
    perform public.journaliser('tarif', new.id, 'modification_tarif', 'admin', null,
      jsonb_build_object('formule', new.formule, 'prestation', new.prestation,
        'champs', public.champs_modifies(to_jsonb(old), to_jsonb(new))));
  end if;
  return null;
end;
$$;

create trigger tarifs_journal after insert or update or delete on public.tarifs
  for each row execute function public.tarifs_journal();

create function public.reseaux_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.journaliser('reseau', new.id, 'ajout_reseau', 'admin', null, jsonb_build_object('plateforme', new.plateforme));
  elsif tg_op = 'DELETE' then
    perform public.journaliser('reseau', old.id, 'suppression_reseau', 'admin', null, jsonb_build_object('plateforme', old.plateforme));
  else
    perform public.journaliser('reseau', new.id, 'modification_reseau', 'admin', null,
      jsonb_build_object('plateforme', new.plateforme, 'champs', public.champs_modifies(to_jsonb(old), to_jsonb(new))));
  end if;
  return null;
end;
$$;

create trigger reseaux_journal after insert or update or delete on public.reseaux_sociaux
  for each row execute function public.reseaux_journal();

-- ---------------------------------------------------------------------------
-- Droits de l'administration
-- ---------------------------------------------------------------------------
grant update (email_contact, telephone, adresse, afficher_tarifs) on public.parametres_site to authenticated;
create policy "l'admin regle les parametres" on public.parametres_site for update to authenticated
  using (public.est_admin()) with check (public.est_admin());

grant select (id, actif), insert (plateforme, url, ordre, actif), update (plateforme, url, ordre, actif), delete
  on public.reseaux_sociaux to authenticated;
create policy "l'admin lit tous les reseaux" on public.reseaux_sociaux for select to authenticated using (public.est_admin());
create policy "l'admin ajoute un reseau" on public.reseaux_sociaux for insert to authenticated with check (public.est_admin());
create policy "l'admin modifie un reseau" on public.reseaux_sociaux for update to authenticated using (public.est_admin()) with check (public.est_admin());
create policy "l'admin supprime un reseau" on public.reseaux_sociaux for delete to authenticated using (public.est_admin());

grant select on public.tarifs to authenticated;
grant insert (prestation, montant_min, montant_max, unite, note, est_hypothese, ordre) on public.tarifs to authenticated;
grant update (montant_min, montant_max, unite, note, est_hypothese, ordre, prestation) on public.tarifs to authenticated;
grant delete on public.tarifs to authenticated;
alter table public.tarifs enable row level security;
create policy "l'admin lit les tarifs" on public.tarifs for select to authenticated using (public.est_admin());
create policy "l'admin ajoute une prestation" on public.tarifs for insert to authenticated with check (public.est_admin() and formule is null);
create policy "l'admin modifie les tarifs" on public.tarifs for update to authenticated using (public.est_admin()) with check (public.est_admin());
create policy "l'admin retire une prestation" on public.tarifs for delete to authenticated using (public.est_admin());
