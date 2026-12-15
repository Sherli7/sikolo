-- Phase 4, lot 1 : comptes client rattachés à une institution.

alter table public.profils
  add column institution_id uuid references public.institutions (id) on delete restrict;

alter table public.profils
  add constraint profils_institution_client check ((role = 'client') = (institution_id is not null));

create index profils_institution_idx on public.profils (institution_id) where institution_id is not null;

comment on column public.profils.institution_id is 'Institution d''un compte client (obligatoire pour ce rôle, absente pour l''équipe). Jamais modifiée : on désactive et on réinvite.';

-- Garde-fous : en plus des règles de la phase 2, un compte client ne change ni d'institution ni de rôle,
-- et un membre de l'équipe ne devient pas client (l'administration comprise ; seule la base peut le faire).
create or replace function public.profils_garde()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  systeme boolean := auth.uid() is null;  -- service_role ou connexion d'administration de la base
begin
  if new.id is distinct from old.id or new.email is distinct from old.email or new.invite_par is distinct from old.invite_par
     or new.institution_id is distinct from old.institution_id
     or (new.role is distinct from old.role and (new.role = 'client' or old.role = 'client')) then
    if not systeme then
      raise exception 'champ_protege' using errcode = 'P0001';
    end if;
  end if;

  if new.role is distinct from old.role or new.actif is distinct from old.actif then
    if not systeme then
      if new.id = auth.uid() then
        raise exception 'soi_meme' using errcode = 'P0001';
      end if;
      if not public.est_admin() then
        raise exception 'reserve_admin' using errcode = 'P0001';
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- Lecture : l'administration voit tous les comptes ; un consultant ne voit que l'équipe ; un client rien.
drop policy "l'equipe lit les profils" on public.profils;
create policy "l'equipe lit les profils" on public.profils
  for select to authenticated using (public.est_admin() or (public.est_equipe() and role <> 'client'));

grant select (institution_id) on public.profils to authenticated;
