-- Diagnostic express : limite des essais par visiteur (empreinte d'IP, jamais l'IP en clair).

create table public.essais_diagnostic (
  id bigint generated always as identity primary key,
  empreinte text not null,
  cree_le timestamptz not null default now()
);
create index essais_diagnostic_empreinte_cree_le on public.essais_diagnostic (empreinte, cree_le);
create index essais_diagnostic_cree_le on public.essais_diagnostic (cree_le);

alter table public.essais_diagnostic enable row level security;
revoke all on public.essais_diagnostic from public, anon, authenticated;

-- Enregistre un essai s'il est permis : 5 par empreinte et 200 au total sur la dernière heure.
-- Les essais de plus de 24 h sont effacés à chaque appel. Réservée au serveur (service_role).
create or replace function public.enregistrer_essai_diagnostic(p_empreinte text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('essais_diagnostic'));
  delete from public.essais_diagnostic where cree_le < now() - interval '24 hours';
  if (select count(*) from public.essais_diagnostic where empreinte = p_empreinte and cree_le > now() - interval '1 hour') >= 5
     or (select count(*) from public.essais_diagnostic where cree_le > now() - interval '1 hour') >= 200 then
    return false;
  end if;
  insert into public.essais_diagnostic (empreinte) values (p_empreinte);
  return true;
end;
$$;

revoke execute on function public.enregistrer_essai_diagnostic(text) from public, anon, authenticated;
grant execute on function public.enregistrer_essai_diagnostic(text) to service_role;
