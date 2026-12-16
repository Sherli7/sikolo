-- Deux administrateurs qui se désactivent l'un l'autre au même instant : chaque transaction voyait encore
-- l'autre actif. Un verrou de transaction fait passer les vérifications l'une après l'autre ; la seconde
-- voit alors la première validée et refuse.
create or replace function public.profils_dernier_admin()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('profils_dernier_admin'));
  if exists (select 1 from anciens a where a.role = 'admin' and a.actif)
     and not exists (select 1 from public.profils p where p.role = 'admin' and p.actif) then
    raise exception 'dernier_admin' using errcode = 'P0001';
  end if;
  return null;
end;
$$;
