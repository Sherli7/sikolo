-- Phase 2, lot 3 : institutions, contacts, missions (parcours en onze étapes) et conversion d'une demande.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  nom text not null check (char_length(btrim(nom)) between 2 and 200),
  sigle text not null default '' check (char_length(sigle) <= 30),
  type text not null default 'autre' check (type in ('universite', 'institut', 'grande_ecole', 'centre_recherche', 'autre')),
  ville text not null default '' check (char_length(ville) <= 100),
  pays text not null default 'Cameroun' check (char_length(btrim(pays)) between 2 and 100),
  site_web text not null default '' check (site_web = '' or (site_web ~ '^https://' and char_length(site_web) <= 300)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.contacts_institution (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  nom text not null check (char_length(btrim(nom)) between 2 and 200),
  fonction text not null default '' check (char_length(fonction) <= 200),
  email text not null default '' check (email = '' or (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  telephone text not null default '' check (char_length(telephone) <= 40),
  est_decideur boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index contacts_institution_idx on public.contacts_institution (institution_id);

create table public.missions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id),
  demande_id uuid unique references public.demandes (id),
  formule text check (formule in ('diagnostic', 'structuration', 'accompagnement', 'ia-responsable', 'transformation')),
  titre text not null check (char_length(btrim(titre)) between 2 and 200),
  etape smallint not null default 1 check (etape between 1 and 11),
  consultant_id uuid references public.profils (id),
  date_debut date,
  date_fin date,
  etat text not null default 'en_cours' check (etat in ('en_cours', 'terminee', 'abandonnee')),
  motif_cloture text check (char_length(motif_cloture) <= 2000),
  cloturee_le timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint missions_dates check (date_fin is null or date_debut is null or date_fin >= date_debut),
  constraint missions_motif check (etat <> 'abandonnee' or btrim(coalesce(motif_cloture, '')) <> '')
);

create index missions_consultant_idx on public.missions (consultant_id);
create index missions_institution_idx on public.missions (institution_id);
create index missions_etat_etape_idx on public.missions (etat, etape);

create trigger institutions_updated_at before update on public.institutions for each row execute function public.maj_updated_at();
create trigger contacts_updated_at before update on public.contacts_institution for each row execute function public.maj_updated_at();
create trigger missions_updated_at before update on public.missions for each row execute function public.maj_updated_at();

alter table public.demandes
  add constraint demandes_institution_fk foreign key (institution_id) references public.institutions (id),
  add constraint demandes_mission_fk foreign key (mission_id) references public.missions (id);

alter table public.notes_internes
  add column institution_id uuid references public.institutions (id) on delete cascade,
  add column mission_id uuid references public.missions (id) on delete cascade,
  drop constraint notes_une_cible,
  add constraint notes_une_cible check (num_nonnulls(demande_id, institution_id, mission_id) = 1);

create index notes_institution_idx on public.notes_internes (institution_id, created_at);
create index notes_mission_idx on public.notes_internes (mission_id, created_at);

-- ---------------------------------------------------------------------------
-- Périmètre : l'accès suit la mission
-- ---------------------------------------------------------------------------
create function public.est_consultant_de_mission(m uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.est_admin()
    or (public.est_equipe() and exists (
      select 1 from public.missions x where x.id = m and x.consultant_id = auth.uid()
    ));
$$;

create function public.institution_liee(i uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.est_admin()
    or (public.est_equipe() and exists (
      select 1 from public.missions x where x.institution_id = i and x.consultant_id = auth.uid()
    ));
$$;

-- Une demande convertie se lit par sa mission ; avant conversion, par son assignation.
create or replace function public.peut_lire_demande(d uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.est_admin()
    or (public.est_equipe() and exists (
      select 1 from public.demandes x
      where x.id = d
        and (
          (x.statut <> 'convertie' and x.assignee_a = auth.uid())
          or exists (select 1 from public.missions m where m.demande_id = x.id and m.consultant_id = auth.uid())
        )
    ));
$$;

revoke all on function public.est_consultant_de_mission(uuid) from public, anon;
revoke all on function public.institution_liee(uuid) from public, anon;
grant execute on function public.est_consultant_de_mission(uuid) to authenticated;
grant execute on function public.institution_liee(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Garde-fous des missions
-- ---------------------------------------------------------------------------
create function public.missions_garde()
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
      -- Terminée ↔ abandonnée : rouvrir d'abord.
      raise exception 'mission_close' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger missions_garde before insert or update on public.missions
  for each row execute function public.missions_garde();

-- ---------------------------------------------------------------------------
-- Conversion d'une demande en mission (atomique ; droits de l'appelant)
-- ---------------------------------------------------------------------------
create function public.convertir_demande(
  p_demande uuid,
  p_institution uuid default null,
  p_nouvelle_institution jsonb default null,
  p_contact jsonb default null,
  p_titre text default null,
  p_formule text default null,
  p_consultant uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  d public.demandes;
  inst uuid;
  mission uuid;
begin
  if not public.est_admin() then
    raise exception 'reserve_admin' using errcode = 'P0001';
  end if;

  select * into d from public.demandes where id = p_demande for update;
  if not found then
    raise exception 'introuvable' using errcode = 'P0001';
  end if;
  if d.statut = 'convertie' then
    raise exception 'deja_convertie' using errcode = 'P0001';
  end if;
  if d.statut not in ('nouvelle', 'en_qualification') then
    raise exception 'transition_interdite' using errcode = 'P0001';
  end if;

  if p_institution is not null then
    select id into inst from public.institutions where id = p_institution;
    if inst is null then
      raise exception 'introuvable' using errcode = 'P0001';
    end if;
  else
    insert into public.institutions (nom, sigle, type, ville, pays, site_web)
    values (
      coalesce(nullif(btrim(p_nouvelle_institution ->> 'nom'), ''), d.institution),
      coalesce(btrim(p_nouvelle_institution ->> 'sigle'), ''),
      coalesce(nullif(p_nouvelle_institution ->> 'type', ''), 'autre'),
      coalesce(btrim(p_nouvelle_institution ->> 'ville'), ''),
      coalesce(nullif(btrim(p_nouvelle_institution ->> 'pays'), ''), 'Cameroun'),
      coalesce(btrim(p_nouvelle_institution ->> 'site_web'), '')
    )
    returning id into inst;
  end if;

  if p_contact is not null then
    insert into public.contacts_institution (institution_id, nom, fonction, email, telephone, est_decideur)
    values (
      inst,
      btrim(p_contact ->> 'nom'),
      coalesce(btrim(p_contact ->> 'fonction'), ''),
      coalesce(btrim(p_contact ->> 'email'), ''),
      coalesce(btrim(p_contact ->> 'telephone'), ''),
      coalesce((p_contact ->> 'est_decideur')::boolean, false)
    );
  end if;

  perform set_config('sikolo.conversion', 'oui', true);
  insert into public.missions (institution_id, demande_id, formule, titre, etape, consultant_id)
  values (inst, d.id, nullif(p_formule, ''), coalesce(nullif(btrim(p_titre), ''), d.institution), 2, coalesce(p_consultant, d.assignee_a))
  returning id into mission;
  update public.demandes set statut = 'convertie', institution_id = inst, mission_id = mission where id = d.id;
  perform set_config('sikolo.conversion', '', true);
  return mission;
end;
$$;

revoke all on function public.convertir_demande(uuid, uuid, jsonb, jsonb, text, text, uuid) from public, anon;
grant execute on function public.convertir_demande(uuid, uuid, jsonb, jsonb, text, text, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Journal
-- ---------------------------------------------------------------------------
-- Noms des champs modifiés entre deux versions d'une ligne (jamais leurs valeurs).
create function public.champs_modifies(avant jsonb, apres jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_agg(n.cle order by n.cle), '[]'::jsonb)
  from jsonb_each(apres) as n (cle, valeur)
  where n.cle not in ('created_at', 'updated_at') and n.valeur is distinct from (avant -> n.cle);
$$;

create function public.institutions_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  inst uuid;
begin
  if tg_table_name = 'institutions' then
    inst := coalesce(new.id, old.id);
  else
    inst := coalesce(new.institution_id, old.institution_id);
  end if;
  if tg_op = 'INSERT' then
    perform public.journaliser(case when tg_table_name = 'institutions' then 'institution' else 'contact' end, new.id, 'creation', 'institution', inst, '{}'::jsonb);
  elsif tg_op = 'UPDATE' then
    perform public.journaliser(case when tg_table_name = 'institutions' then 'institution' else 'contact' end, new.id, 'modification', 'institution', inst,
      jsonb_build_object('champs', public.champs_modifies(to_jsonb(old), to_jsonb(new))));
  else
    perform public.journaliser('contact', old.id, 'suppression', 'institution', inst, '{}'::jsonb);
  end if;
  return null;
end;
$$;

create trigger institutions_journal after insert or update on public.institutions
  for each row execute function public.institutions_journal();
create trigger contacts_journal after insert or update or delete on public.contacts_institution
  for each row execute function public.institutions_journal();

create function public.missions_journal()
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
        jsonb_build_object('etat', new.etat, 'motif', new.motif_cloture));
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

create trigger missions_journal after insert or update on public.missions
  for each row execute function public.missions_journal();

create or replace function public.notes_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  portee text;
  portee_id uuid;
begin
  if new.demande_id is not null then
    portee := 'demande';
    portee_id := new.demande_id;
  elsif new.institution_id is not null then
    portee := 'institution';
    portee_id := new.institution_id;
  else
    portee := 'mission';
    portee_id := new.mission_id;
  end if;
  perform public.journaliser('note', new.id, case when tg_op = 'INSERT' then 'creation_note' else 'modification_note' end,
    portee, portee_id, '{}'::jsonb);
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tableau de bord complété (droits de l'appelant)
-- ---------------------------------------------------------------------------
create or replace function public.tableau_de_bord()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'demandes', (
      select jsonb_build_object(
        'nouvelle', count(*) filter (where d.statut = 'nouvelle'),
        'en_qualification', count(*) filter (where d.statut = 'en_qualification'),
        'convertie', count(*) filter (where d.statut = 'convertie'),
        'sans_suite', count(*) filter (where d.statut = 'sans_suite')
      )
      from public.demandes d
    ),
    'missions_en_cours_par_etape', (
      select jsonb_object_agg(e.n::text, coalesce(m.total, 0) order by e.n)
      from generate_series(1, 11) as e (n)
      left join (
        select etape, count(*) as total from public.missions where etat = 'en_cours' group by etape
      ) m on m.etape = e.n
    ),
    'missions_terminees', (select count(*) from public.missions where etat = 'terminee'),
    'missions_abandonnees', (select count(*) from public.missions where etat = 'abandonnee')
  );
$$;

-- ---------------------------------------------------------------------------
-- RLS et droits
-- ---------------------------------------------------------------------------
alter table public.institutions enable row level security;
alter table public.contacts_institution enable row level security;
alter table public.missions enable row level security;
revoke all on public.institutions, public.contacts_institution, public.missions from anon, authenticated;

grant select on public.institutions to authenticated;
grant insert (nom, sigle, type, ville, pays, site_web), update (nom, sigle, type, ville, pays, site_web) on public.institutions to authenticated;
create policy "l'equipe lit ses institutions" on public.institutions for select to authenticated using (public.institution_liee(id));
create policy "l'admin cree les institutions" on public.institutions for insert to authenticated with check (public.est_admin());
create policy "l'admin modifie les institutions" on public.institutions for update to authenticated using (public.est_admin()) with check (public.est_admin());

grant select, delete on public.contacts_institution to authenticated;
grant insert (institution_id, nom, fonction, email, telephone, est_decideur) on public.contacts_institution to authenticated;
grant update (nom, fonction, email, telephone, est_decideur) on public.contacts_institution to authenticated;
create policy "l'equipe lit les contacts de ses institutions" on public.contacts_institution for select to authenticated using (public.institution_liee(institution_id));
create policy "l'admin cree les contacts" on public.contacts_institution for insert to authenticated with check (public.est_admin());
create policy "l'admin modifie les contacts" on public.contacts_institution for update to authenticated using (public.est_admin()) with check (public.est_admin());
create policy "l'admin supprime les contacts" on public.contacts_institution for delete to authenticated using (public.est_admin());

grant select on public.missions to authenticated;
grant insert (institution_id, demande_id, formule, titre, etape, consultant_id, date_debut, date_fin) on public.missions to authenticated;
grant update (titre, etape, date_debut, date_fin, etat, motif_cloture, consultant_id, formule) on public.missions to authenticated;
create policy "l'equipe lit ses missions" on public.missions for select to authenticated using (public.est_consultant_de_mission(id));
create policy "l'admin cree les missions" on public.missions for insert to authenticated with check (public.est_admin());
create policy "l'equipe fait avancer ses missions" on public.missions for update to authenticated
  using (public.est_consultant_de_mission(id))
  with check (public.est_consultant_de_mission(id));

-- Notes : la cible détermine qui lit et qui écrit.
grant insert (demande_id, institution_id, mission_id, contenu) on public.notes_internes to authenticated;

drop policy "l'equipe lit les notes de ses demandes" on public.notes_internes;
drop policy "l'equipe annote ses demandes" on public.notes_internes;

create function public.peut_lire_cible_note(p_demande uuid, p_institution uuid, p_mission uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_demande is not null then public.peut_lire_demande(p_demande)
    when p_institution is not null then public.institution_liee(p_institution)
    when p_mission is not null then public.est_consultant_de_mission(p_mission)
    else false
  end;
$$;

revoke all on function public.peut_lire_cible_note(uuid, uuid, uuid) from public, anon;
grant execute on function public.peut_lire_cible_note(uuid, uuid, uuid) to authenticated;

create policy "l'equipe lit les notes de son perimetre" on public.notes_internes for select to authenticated
  using (public.peut_lire_cible_note(demande_id, institution_id, mission_id));
create policy "l'equipe annote son perimetre" on public.notes_internes for insert to authenticated
  with check (auteur_id = auth.uid() and public.peut_lire_cible_note(demande_id, institution_id, mission_id));

-- Journal : lecture étendue aux missions et institutions du périmètre.
create policy "l'equipe lit le journal de ses missions" on public.journal_activite for select to authenticated
  using (portee = 'mission' and public.est_equipe() and public.est_consultant_de_mission(portee_id));
create policy "l'equipe lit le journal de ses institutions" on public.journal_activite for select to authenticated
  using (portee = 'institution' and public.est_equipe() and public.institution_liee(portee_id));
