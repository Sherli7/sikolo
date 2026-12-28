-- Politique de confidentialité : une demande sans suite est supprimée après 12 mois.
-- Chaque nuit, la base supprime les demandes classées sans suite depuis 12 mois. Leurs notes partent avec elles ;
-- le journal garde une trace sans donnée personnelle (déclencheur demandes_journal).

create extension if not exists pg_cron with schema pg_catalog;

create function public.supprimer_demandes_echues()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.demandes where statut = 'sans_suite' and statut_le <= now() - interval '12 months';
$$;

-- Lancée par la tâche planifiée seulement, jamais par l'API.
revoke all on function public.supprimer_demandes_echues() from public, anon, authenticated, service_role;

-- 2 h UTC, soit 3 h au Cameroun.
select cron.schedule('supprimer-demandes-echues', '0 2 * * *', 'select public.supprimer_demandes_echues()');
