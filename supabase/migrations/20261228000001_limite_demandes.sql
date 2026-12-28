-- Formulaire de contact : envois limités par visiteur (empreinte d'IP, jamais l'IP en clair).
-- Le public n'écrit plus directement dans « demandes » : sinon la clé publique suffirait à contourner la limite.

create table public.essais_demande (
  id bigint generated always as identity primary key,
  empreinte text not null,
  cree_le timestamptz not null default now()
);
create index essais_demande_empreinte_cree_le on public.essais_demande (empreinte, cree_le);
create index essais_demande_cree_le on public.essais_demande (cree_le);

alter table public.essais_demande enable row level security;
revoke all on public.essais_demande from public, anon, authenticated;

-- Dépose une demande si l'envoi est permis : 5 par empreinte et 100 au total sur la dernière heure.
-- Faux : limite atteinte, rien n'est enregistré. Une demande invalide lève une erreur et ne compte pas.
-- Statut, dates et assignation gardent leurs valeurs par défaut. Réservée au serveur (service_role).
create function public.deposer_demande(p_empreinte text, p_demande jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('essais_demande'));
  delete from public.essais_demande where cree_le < now() - interval '24 hours';
  if (select count(*) from public.essais_demande where empreinte = p_empreinte and cree_le > now() - interval '1 hour') >= 5
     or (select count(*) from public.essais_demande where cree_le > now() - interval '1 hour') >= 100 then
    return false;
  end if;
  insert into public.essais_demande (empreinte) values (p_empreinte);
  insert into public.demandes (institution, nom, fonction, email, telephone, besoin, pole, consentement)
  values (p_demande ->> 'institution', p_demande ->> 'nom', p_demande ->> 'fonction', p_demande ->> 'email',
          p_demande ->> 'telephone', p_demande ->> 'besoin', p_demande ->> 'pole', (p_demande ->> 'consentement')::boolean);
  return true;
end;
$$;

revoke execute on function public.deposer_demande(text, jsonb) from public, anon, authenticated;
grant execute on function public.deposer_demande(text, jsonb) to service_role;

drop policy "le public peut deposer une demande" on public.demandes;
revoke insert (institution, nom, fonction, email, telephone, besoin, pole, consentement) on public.demandes from anon, authenticated;
