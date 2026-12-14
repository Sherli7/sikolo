-- Phase 3, lot 1 : grilles d'audit, observations datées et pièces jointes (captures d'écran).

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.criteres_audit (
  id uuid primary key default gen_random_uuid(),
  niveau smallint not null check (niveau between 1 and 3),
  code text not null unique check (code ~ '^n[1-3]_[a-z_]+$'),
  libelle text not null check (char_length(btrim(libelle)) between 2 and 200),
  aide text not null default '' check (char_length(aide) <= 1000),
  ordre smallint not null,
  actif boolean not null default true,
  unique (niveau, ordre)
);

create table public.observations (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.missions (id) on delete cascade,
  niveau smallint not null check (niveau between 1 and 3),
  critere_id uuid references public.criteres_audit (id),
  observe_le date not null,
  nature text not null check (nature in ('fait_observe', 'declaration', 'prescription', 'perception')),
  support text not null check (char_length(btrim(support)) between 1 and 100),
  constat text not null check (char_length(btrim(constat)) between 1 and 4000),
  auteur_id uuid not null references public.profils (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index observations_mission_idx on public.observations (mission_id, niveau, observe_le desc);

create table public.pieces_jointes (
  id uuid primary key default gen_random_uuid(),
  observation_id uuid not null references public.observations (id) on delete cascade,
  mission_id uuid not null references public.missions (id) on delete cascade,
  chemin_stockage text not null unique check (char_length(chemin_stockage) <= 300),
  legende text not null default '' check (char_length(legende) <= 300),
  capture_le date not null,
  type_mime text not null check (type_mime in ('image/png', 'image/jpeg')),
  taille integer not null check (taille between 1 and 4194304),
  dans_rapport boolean not null default false,
  created_at timestamptz not null default now()
);

create index pieces_jointes_observation_idx on public.pieces_jointes (observation_id);
create index pieces_jointes_mission_idx on public.pieces_jointes (mission_id);

create trigger observations_updated_at before update on public.observations for each row execute function public.maj_updated_at();

-- ---------------------------------------------------------------------------
-- Grille de départ (reformulation du § 2.4 de la méthode ; à valider)
-- ---------------------------------------------------------------------------
insert into public.criteres_audit (niveau, code, ordre, libelle, aide) values
  (1, 'n1_proprietaires', 1, 'Propriétaires et accès', 'Qui détient le site, le nom de domaine, l’hébergement et chaque compte de réseau social, et qui en a les codes ?'),
  (1, 'n1_decision', 2, 'Décision et validation', 'Qui décide de ce qui est publié, et selon quel circuit ?'),
  (1, 'n1_textes', 3, 'Textes d’organisation', 'Organigramme, arrêté, fiches de poste ou charte attribuent-ils la communication numérique à une structure ?'),
  (1, 'n1_cadrage', 4, 'Documents de cadrage', 'Existe-t-il une ligne éditoriale, une charte graphique, un plan de publication ?'),
  (1, 'n1_humains', 5, 'Moyens humains', 'Effectifs, temps consacré, compétences, formations suivies.'),
  (1, 'n1_techniques', 6, 'Moyens techniques', 'Connexion, énergie, équipement, logiciels.'),
  (1, 'n1_budget', 7, 'Budget', 'Une ligne est-elle prévue pour la communication numérique ?'),
  (1, 'n1_ia', 8, 'Usage de l’intelligence artificielle', 'Quels outils sont utilisés, et quelles règles sont fixées ?'),
  (2, 'n2_supports', 1, 'Inventaire des supports', 'Site, comptes officiels, liens entre eux.'),
  (2, 'n2_rythme', 2, 'Rythme de publication', 'Relevé daté des publications sur la période.'),
  (2, 'n2_fraicheur', 3, 'Fraîcheur', 'Date de la dernière actualité sur chaque support.'),
  (2, 'n2_identite', 4, 'Cohérence d’identité', 'Nom, logo, couleurs et ton d’un support à l’autre ; reconnaît-on l’institution si son nom est masqué ?'),
  (2, 'n2_informations', 5, 'Informations utiles aux publics', 'Calendrier, procédures, contacts, offre de formation.'),
  (2, 'n2_langues', 6, 'Langues', 'Présence et traitement du français et de l’anglais.'),
  (2, 'n2_mobile', 7, 'Consultation sur mobile et en connexion faible', 'Les pages s’affichent-elles correctement sur un téléphone et avec une connexion lente ?'),
  (2, 'n2_interaction', 8, 'Interaction', 'Réponses aux commentaires et aux messages, délais.'),
  (3, 'n3_connaissance', 1, 'Connaissance des supports officiels', 'Les publics savent-ils quels supports sont officiels ?'),
  (3, 'n3_usages', 2, 'Usages', 'Quel support pour quelle information ?'),
  (3, 'n3_attentes', 3, 'Attentes', 'Quelles informations sont cherchées et non trouvées ?'),
  (3, 'n3_jugement', 4, 'Jugement sur les réponses obtenues', 'Que pensent les publics des réponses qu’ils reçoivent ?'),
  (3, 'n3_commentaires', 5, 'Commentaires publics', 'Tonalité, questions récurrentes.'),
  (3, 'n3_paralleles', 6, 'Canaux parallèles', 'Groupes WhatsApp, pages non officielles.');

-- ---------------------------------------------------------------------------
-- Aides : état de la mission (lus sans dépendre de la RLS de l'appelant)
-- ---------------------------------------------------------------------------
-- Vraie si la mission existe et est ouverte.
create function public.mission_ouverte(m uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.missions x where x.id = m and x.etat = 'en_cours');
$$;

-- Vraie si la mission existe et est close (une mission supprimée, en cascade, n'est pas « close »).
create function public.mission_fermee(m uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.missions x where x.id = m and x.etat <> 'en_cours');
$$;

revoke all on function public.mission_ouverte(uuid), public.mission_fermee(uuid) from public, anon;
grant execute on function public.mission_ouverte(uuid), public.mission_fermee(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Garde-fous
-- ---------------------------------------------------------------------------
create function public.observations_garde()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  niveau_critere smallint;
begin
  if public.mission_fermee(case when tg_op = 'DELETE' then old.mission_id else new.mission_id end)
     or (tg_op = 'UPDATE' and public.mission_fermee(old.mission_id)) then
    raise exception 'mission_close' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;

  if new.observe_le > (now() at time zone 'Africa/Douala')::date then
    raise exception 'date_future' using errcode = 'P0001';
  end if;
  if new.critere_id is not null then
    select c.niveau into niveau_critere from public.criteres_audit c where c.id = new.critere_id;
    if niveau_critere is distinct from new.niveau then
      raise exception 'critere_niveau' using errcode = 'P0001';
    end if;
  end if;

  if tg_op = 'INSERT' then
    new.auteur_id := coalesce(auth.uid(), new.auteur_id);
  elsif new.mission_id is distinct from old.mission_id
     or new.auteur_id is distinct from old.auteur_id
     or new.created_at is distinct from old.created_at then
    raise exception 'champ_protege' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger observations_garde before insert or update or delete on public.observations
  for each row execute function public.observations_garde();

create function public.pieces_jointes_garde()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  obs public.observations;
begin
  if tg_op = 'DELETE' then
    if public.mission_fermee(old.mission_id) then
      raise exception 'mission_close' using errcode = 'P0001';
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' then
    if new.observation_id is distinct from old.observation_id
       or new.mission_id is distinct from old.mission_id
       or new.chemin_stockage is distinct from old.chemin_stockage then
      raise exception 'champ_protege' using errcode = 'P0001';
    end if;
    if public.mission_fermee(old.mission_id) then
      raise exception 'mission_close' using errcode = 'P0001';
    end if;
  else
    -- Verrou sur l'observation : deux envois simultanés ne dépassent pas la limite.
    select * into obs from public.observations o where o.id = new.observation_id for update;
    if not found then
      raise exception 'introuvable' using errcode = 'P0001';
    end if;
    new.mission_id := obs.mission_id;
    new.capture_le := coalesce(new.capture_le, obs.observe_le);
    if public.mission_fermee(new.mission_id) then
      raise exception 'mission_close' using errcode = 'P0001';
    end if;
    if (select count(*) from public.pieces_jointes p where p.observation_id = new.observation_id) >= 10 then
      raise exception 'trop_de_captures' using errcode = 'P0001';
    end if;
  end if;

  if new.capture_le > (now() at time zone 'Africa/Douala')::date then
    raise exception 'date_future' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger pieces_jointes_garde before insert or update or delete on public.pieces_jointes
  for each row execute function public.pieces_jointes_garde();

-- ---------------------------------------------------------------------------
-- Journal : l'action et le niveau, jamais le constat, la légende ni le chemin
-- ---------------------------------------------------------------------------
create function public.observations_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.observations := case when tg_op = 'DELETE' then old else new end;
begin
  perform public.journaliser('observation', o.id,
    case tg_op when 'INSERT' then 'creation' when 'UPDATE' then 'modification' else 'suppression' end,
    'mission', o.mission_id, jsonb_build_object('niveau', o.niveau));
  return null;
end;
$$;

create trigger observations_journal after insert or update or delete on public.observations
  for each row execute function public.observations_journal();

create function public.pieces_jointes_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.pieces_jointes := case when tg_op = 'DELETE' then old else new end;
begin
  if tg_op = 'UPDATE' then
    return null;
  end if;
  perform public.journaliser('capture', p.id,
    case when tg_op = 'INSERT' then 'ajout_capture' else 'suppression_capture' end,
    'mission', p.mission_id,
    jsonb_build_object('niveau', (select o.niveau from public.observations o where o.id = p.observation_id)));
  return null;
end;
$$;

create trigger pieces_jointes_journal after insert or update or delete on public.pieces_jointes
  for each row execute function public.pieces_jointes_journal();

-- ---------------------------------------------------------------------------
-- RLS et droits
-- ---------------------------------------------------------------------------
alter table public.criteres_audit enable row level security;
alter table public.observations enable row level security;
alter table public.pieces_jointes enable row level security;
revoke all on public.criteres_audit, public.observations, public.pieces_jointes from anon, authenticated;

grant select on public.criteres_audit to authenticated;
create policy "l'equipe lit la grille" on public.criteres_audit for select to authenticated using (public.est_equipe());

grant select, delete on public.observations to authenticated;
grant insert (mission_id, niveau, critere_id, observe_le, nature, support, constat) on public.observations to authenticated;
grant update (niveau, critere_id, observe_le, nature, support, constat) on public.observations to authenticated;
create policy "l'equipe lit les observations de ses missions" on public.observations for select to authenticated
  using (public.est_consultant_de_mission(mission_id));
create policy "l'equipe observe ses missions" on public.observations for insert to authenticated
  with check (public.est_consultant_de_mission(mission_id));
create policy "l'equipe modifie les observations de ses missions" on public.observations for update to authenticated
  using (public.est_consultant_de_mission(mission_id))
  with check (public.est_consultant_de_mission(mission_id));
create policy "l'equipe supprime les observations de ses missions" on public.observations for delete to authenticated
  using (public.est_consultant_de_mission(mission_id));

grant select, delete on public.pieces_jointes to authenticated;
grant insert (observation_id, chemin_stockage, legende, capture_le, type_mime, taille) on public.pieces_jointes to authenticated;
grant update (dans_rapport) on public.pieces_jointes to authenticated;
create policy "l'equipe lit les captures de ses missions" on public.pieces_jointes for select to authenticated
  using (public.est_consultant_de_mission(mission_id));
create policy "l'equipe joint des captures a ses missions" on public.pieces_jointes for insert to authenticated
  with check (public.est_consultant_de_mission(mission_id));
create policy "l'equipe choisit les annexes de ses missions" on public.pieces_jointes for update to authenticated
  using (public.est_consultant_de_mission(mission_id))
  with check (public.est_consultant_de_mission(mission_id));
create policy "l'equipe supprime les captures de ses missions" on public.pieces_jointes for delete to authenticated
  using (public.est_consultant_de_mission(mission_id));
