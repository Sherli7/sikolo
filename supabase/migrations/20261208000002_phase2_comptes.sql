-- Phase 2, lot 1 : profils de l'équipe, fonctions de droits, journal d'activité et garde-fous.
-- Les profils sont créés par la clé service_role (invitation) ; l'équipe ne peut que les lire et les modifier.

-- ---------------------------------------------------------------------------
-- Outil commun : date de mise à jour
-- ---------------------------------------------------------------------------
create function public.maj_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profils
-- ---------------------------------------------------------------------------
create table public.profils (
  id uuid primary key references auth.users (id) on delete restrict,
  nom text not null check (char_length(nom) between 2 and 200),
  email text not null check (char_length(email) <= 254),
  role text not null check (role in ('admin', 'consultant', 'client')),
  actif boolean not null default true,
  invite_par uuid references public.profils (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profils is 'Membres de l''agence (admin, consultant) et, en phase 4, comptes clients. Jamais supprimés : désactivés.';

create trigger profils_updated_at before update on public.profils
  for each row execute function public.maj_updated_at();

-- ---------------------------------------------------------------------------
-- Fonctions de droits (profil ACTIF requis)
-- ---------------------------------------------------------------------------
create function public.est_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profils p
    where p.id = auth.uid() and p.role = 'admin' and p.actif
  );
$$;

create function public.est_equipe()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profils p
    where p.id = auth.uid() and p.role in ('admin', 'consultant') and p.actif
  );
$$;

revoke all on function public.est_admin(), public.est_equipe() from public, anon;
grant execute on function public.est_admin(), public.est_equipe() to authenticated;

-- ---------------------------------------------------------------------------
-- Journal d'activité : écrit uniquement par les déclencheurs, jamais modifiable
-- ---------------------------------------------------------------------------
create table public.journal_activite (
  id bigint generated always as identity primary key,
  acteur_id uuid,
  entite text not null,
  entite_id uuid not null,
  action text not null,
  portee text not null check (portee in ('demande', 'mission', 'institution', 'admin')),
  portee_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index journal_portee_idx on public.journal_activite (portee, portee_id, created_at desc);
create index journal_entite_idx on public.journal_activite (entite, entite_id, created_at desc);

comment on table public.journal_activite is 'Trace des actions de l''équipe. Aucune donnée personnelle (ni nom, ni e-mail, ni contenu). Écrit par des déclencheurs seulement.';

create function public.journaliser(
  p_entite text,
  p_entite_id uuid,
  p_action text,
  p_portee text,
  p_portee_id uuid,
  p_details jsonb,
  p_acteur uuid default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.journal_activite (acteur_id, entite, entite_id, action, portee, portee_id, details)
  values (coalesce(auth.uid(), p_acteur), p_entite, p_entite_id, p_action, p_portee, p_portee_id, coalesce(p_details, '{}'::jsonb));
$$;

revoke all on function public.journaliser(text, uuid, text, text, uuid, jsonb, uuid) from public, anon, authenticated;

-- Le journal refuse toute modification ou suppression, quel que soit le rôle.
create function public.journal_immuable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'journal_immuable' using errcode = 'P0001';
end;
$$;

create trigger journal_activite_immuable before update or delete on public.journal_activite
  for each row execute function public.journal_immuable();

-- ---------------------------------------------------------------------------
-- Garde-fous des profils
-- ---------------------------------------------------------------------------
create function public.profils_garde()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  systeme boolean := auth.uid() is null;  -- service_role ou connexion d'administration de la base
begin
  if new.id is distinct from old.id or new.email is distinct from old.email or new.invite_par is distinct from old.invite_par then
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

create trigger profils_garde before update on public.profils
  for each row execute function public.profils_garde();

-- Après chaque instruction : il doit rester au moins un administrateur actif.
create function public.profils_dernier_admin()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from anciens a where a.role = 'admin' and a.actif)
     and not exists (select 1 from public.profils p where p.role = 'admin' and p.actif) then
    raise exception 'dernier_admin' using errcode = 'P0001';
  end if;
  return null;
end;
$$;

create trigger profils_dernier_admin after update on public.profils
  referencing old table as anciens
  for each statement execute function public.profils_dernier_admin();

-- ---------------------------------------------------------------------------
-- Journal des profils (aucun nom ni e-mail)
-- ---------------------------------------------------------------------------
create function public.profils_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.journaliser('profil', new.id, 'invitation', 'admin', null,
      jsonb_build_object('role', new.role), new.invite_par);
    return new;
  end if;

  if new.role is distinct from old.role then
    perform public.journaliser('profil', new.id, 'changement_role', 'admin', null,
      jsonb_build_object('avant', old.role, 'apres', new.role));
  end if;
  if new.actif is distinct from old.actif then
    perform public.journaliser('profil', new.id, case when new.actif then 'reactivation' else 'desactivation' end, 'admin', null, '{}'::jsonb);
  end if;
  return new;
end;
$$;

create trigger profils_journal after insert or update on public.profils
  for each row execute function public.profils_journal();

-- ---------------------------------------------------------------------------
-- RLS et droits
-- ---------------------------------------------------------------------------
alter table public.profils enable row level security;
alter table public.journal_activite enable row level security;

revoke all on public.profils, public.journal_activite from anon, authenticated;

grant select (id, nom, email, role, actif) on public.profils to authenticated;
grant update (nom, role, actif) on public.profils to authenticated;

create policy "l'equipe lit les profils" on public.profils
  for select to authenticated using (public.est_equipe());

create policy "chacun modifie son profil, l'admin tous" on public.profils
  for update to authenticated
  using (public.est_equipe() and (id = auth.uid() or public.est_admin()))
  with check (public.est_equipe() and (id = auth.uid() or public.est_admin()));

grant select on public.journal_activite to authenticated;

create policy "l'admin lit tout le journal" on public.journal_activite
  for select to authenticated using (public.est_admin());
