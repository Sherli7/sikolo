-- Phase 2, lot 2 : traitement des demandes par l'équipe (assignation, statuts, notes, purge, journal).
-- Les droits d'insertion du public (phase 1) ne changent pas.

-- ---------------------------------------------------------------------------
-- Colonnes ajoutées
-- ---------------------------------------------------------------------------
alter table public.demandes
  add column assignee_a uuid references public.profils (id),
  add column institution_id uuid,          -- clé étrangère ajoutée avec les institutions (lot 3)
  add column mission_id uuid,              -- clé étrangère ajoutée avec les missions (lot 3)
  add column statut_le timestamptz not null default now(),
  add column updated_at timestamptz not null default now();

create index demandes_assignee_idx on public.demandes (assignee_a);

create trigger demandes_updated_at before update on public.demandes
  for each row execute function public.maj_updated_at();

-- ---------------------------------------------------------------------------
-- Qui peut lire une demande (étendu au lot 3 : consultant de la mission issue de la demande)
-- ---------------------------------------------------------------------------
create function public.peut_lire_demande(d uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.est_admin()
    or (public.est_equipe() and exists (
      select 1 from public.demandes x where x.id = d and x.assignee_a = auth.uid()
    ));
$$;

revoke all on function public.peut_lire_demande(uuid) from public, anon;
grant execute on function public.peut_lire_demande(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Transitions de statut et champs réservés
-- ---------------------------------------------------------------------------
create function public.demandes_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  conversion boolean := coalesce(current_setting('sikolo.conversion', true), '') = 'oui';
  personne boolean := auth.uid() is not null;  -- faux pour la connexion d'administration de la base
begin
  if new.statut is distinct from old.statut then
    if new.statut = 'convertie' then
      if not conversion then
        raise exception 'transition_interdite' using errcode = 'P0001';
      end if;
    elsif not (
      (old.statut = 'nouvelle' and new.statut in ('en_qualification', 'sans_suite'))
      or (old.statut = 'en_qualification' and new.statut = 'sans_suite')
      or (old.statut = 'sans_suite' and new.statut = 'en_qualification')
    ) then
      raise exception 'transition_interdite' using errcode = 'P0001';
    end if;
    new.statut_le := now();
  end if;

  if personne then
    if new.assignee_a is distinct from old.assignee_a and not public.est_admin() then
      raise exception 'reserve_admin' using errcode = 'P0001';
    end if;
    if (new.institution_id is distinct from old.institution_id or new.mission_id is distinct from old.mission_id) and not conversion then
      raise exception 'champ_protege' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger demandes_transition before update on public.demandes
  for each row execute function public.demandes_transition();

-- ---------------------------------------------------------------------------
-- Notes internes (cible : demande ; institutions et missions au lot 3)
-- ---------------------------------------------------------------------------
create table public.notes_internes (
  id uuid primary key default gen_random_uuid(),
  auteur_id uuid not null default auth.uid() references public.profils (id),
  demande_id uuid references public.demandes (id) on delete cascade,
  contenu text not null check (char_length(btrim(contenu)) between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notes_une_cible check (num_nonnulls(demande_id) = 1)
);

create index notes_demande_idx on public.notes_internes (demande_id, created_at);

create trigger notes_updated_at before update on public.notes_internes
  for each row execute function public.maj_updated_at();

comment on table public.notes_internes is 'Notes de l''équipe, jamais visibles par un client. Non supprimables, sauf avec la demande purgée.';

-- ---------------------------------------------------------------------------
-- Journal des demandes et des notes (identifiants et statuts seulement)
-- ---------------------------------------------------------------------------
create function public.demandes_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.journaliser('demande', new.id, 'creation', 'demande', new.id, '{}'::jsonb);
    return new;
  end if;

  if tg_op = 'DELETE' then
    perform public.journaliser('demande', old.id, 'suppression', 'demande', old.id, jsonb_build_object('statut', old.statut));
    return old;
  end if;

  if new.statut is distinct from old.statut then
    if new.statut = 'convertie' then
      perform public.journaliser('demande', new.id, 'conversion', 'demande', new.id,
        jsonb_build_object('mission_id', new.mission_id, 'institution_id', new.institution_id));
    else
      perform public.journaliser('demande', new.id, 'changement_statut', 'demande', new.id,
        jsonb_build_object('avant', old.statut, 'apres', new.statut));
    end if;
  end if;
  if new.assignee_a is distinct from old.assignee_a then
    perform public.journaliser('demande', new.id, 'assignation', 'demande', new.id,
      jsonb_build_object('avant', old.assignee_a, 'apres', new.assignee_a));
  end if;
  return new;
end;
$$;

create trigger demandes_journal after insert or update or delete on public.demandes
  for each row execute function public.demandes_journal();

create function public.notes_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  portee text;
  portee_id uuid;
begin
  -- Rattachement de la note : sa cible (le lot 3 ajoute institutions et missions).
  portee := 'demande';
  portee_id := new.demande_id;
  perform public.journaliser('note', new.id, case when tg_op = 'INSERT' then 'creation_note' else 'modification_note' end,
    portee, portee_id, '{}'::jsonb);
  return new;
end;
$$;

create trigger notes_journal after insert or update of contenu on public.notes_internes
  for each row execute function public.notes_journal();

-- ---------------------------------------------------------------------------
-- Tableau de bord (droits de l'appelant)
-- ---------------------------------------------------------------------------
create function public.tableau_de_bord()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'demandes', jsonb_build_object(
      'nouvelle', count(*) filter (where d.statut = 'nouvelle'),
      'en_qualification', count(*) filter (where d.statut = 'en_qualification'),
      'convertie', count(*) filter (where d.statut = 'convertie'),
      'sans_suite', count(*) filter (where d.statut = 'sans_suite')
    )
  )
  from public.demandes d;
$$;

revoke all on function public.tableau_de_bord() from public, anon;
grant execute on function public.tableau_de_bord() to authenticated;

-- ---------------------------------------------------------------------------
-- RLS et droits
-- ---------------------------------------------------------------------------
grant select on public.demandes to authenticated;
grant update (statut, assignee_a, institution_id, mission_id) on public.demandes to authenticated;
grant delete on public.demandes to authenticated;

create policy "l'equipe lit ses demandes" on public.demandes
  for select to authenticated using (public.peut_lire_demande(id));

create policy "l'equipe traite ses demandes" on public.demandes
  for update to authenticated
  using (public.peut_lire_demande(id))
  with check (public.peut_lire_demande(id));

create policy "l'admin purge les demandes sans suite" on public.demandes
  for delete to authenticated using (public.est_admin() and statut = 'sans_suite');

alter table public.notes_internes enable row level security;
revoke all on public.notes_internes from anon, authenticated;
grant select on public.notes_internes to authenticated;
grant insert (demande_id, contenu) on public.notes_internes to authenticated;
grant update (contenu) on public.notes_internes to authenticated;

create policy "l'equipe lit les notes de ses demandes" on public.notes_internes
  for select to authenticated using (demande_id is not null and public.peut_lire_demande(demande_id));

create policy "l'equipe annote ses demandes" on public.notes_internes
  for insert to authenticated
  with check (auteur_id = auth.uid() and demande_id is not null and public.peut_lire_demande(demande_id));

create policy "chacun modifie ses notes" on public.notes_internes
  for update to authenticated
  using (auteur_id = auth.uid() and public.est_equipe())
  with check (auteur_id = auth.uid() and public.est_equipe());

create policy "l'equipe lit le journal de ses demandes" on public.journal_activite
  for select to authenticated using (portee = 'demande' and public.est_equipe() and public.peut_lire_demande(portee_id));
