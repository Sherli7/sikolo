-- Phase 3, lot 2 : recommandations et observations qui les fondent.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.recommandations (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.missions (id) on delete cascade,
  intitule text not null check (char_length(btrim(intitule)) between 2 and 200),
  description text not null default '' check (char_length(description) <= 4000),
  effet_attendu text not null check (effet_attendu in ('faible', 'moyen', 'fort')),
  effort text not null check (effort in ('faible', 'moyen', 'fort')),
  depend_direction boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index recommandations_mission_idx on public.recommandations (mission_id);

create table public.recommandation_observations (
  recommandation_id uuid not null references public.recommandations (id) on delete cascade,
  observation_id uuid not null references public.observations (id) on delete cascade,
  primary key (recommandation_id, observation_id)
);

create index recommandation_observations_observation_idx on public.recommandation_observations (observation_id);

create trigger recommandations_updated_at before update on public.recommandations for each row execute function public.maj_updated_at();

-- ---------------------------------------------------------------------------
-- Garde-fous
-- ---------------------------------------------------------------------------
create function public.recommandations_garde()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.mission_fermee(case when tg_op = 'DELETE' then old.mission_id else new.mission_id end)
     or (tg_op = 'UPDATE' and public.mission_fermee(old.mission_id)) then
    raise exception 'mission_close' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if tg_op = 'UPDATE' and (new.mission_id is distinct from old.mission_id or new.created_at is distinct from old.created_at) then
    raise exception 'champ_protege' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger recommandations_garde before insert or update or delete on public.recommandations
  for each row execute function public.recommandations_garde();

create function public.recommandation_observations_garde()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  lien public.recommandation_observations := case when tg_op = 'DELETE' then old else new end;
  mission_reco uuid;
  mission_obs uuid;
begin
  select r.mission_id into mission_reco from public.recommandations r where r.id = lien.recommandation_id;
  -- Recommandation déjà supprimée (cascade) : rien à vérifier.
  if mission_reco is null then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if public.mission_fermee(mission_reco) then
    raise exception 'mission_close' using errcode = 'P0001';
  end if;
  if tg_op = 'INSERT' then
    select o.mission_id into mission_obs from public.observations o where o.id = new.observation_id;
    if mission_obs is distinct from mission_reco then
      raise exception 'mission_differente' using errcode = 'P0001';
    end if;
    return new;
  end if;
  return old;
end;
$$;

create trigger recommandation_observations_garde before insert or delete on public.recommandation_observations
  for each row execute function public.recommandation_observations_garde();

-- ---------------------------------------------------------------------------
-- Enregistrement atomique d'une recommandation et de ses liens (droits de l'appelant : la RLS s'applique)
-- ---------------------------------------------------------------------------
create function public.enregistrer_recommandation(
  p_id uuid,
  p_mission uuid,
  p_intitule text,
  p_description text,
  p_effet text,
  p_effort text,
  p_depend boolean,
  p_observations uuid[]
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  rid uuid;
  liste uuid[] := coalesce(p_observations, '{}'::uuid[]);
begin
  if p_id is null then
    insert into public.recommandations (mission_id, intitule, description, effet_attendu, effort, depend_direction)
    values (p_mission, btrim(p_intitule), coalesce(p_description, ''), p_effet, p_effort, coalesce(p_depend, false))
    returning id into rid;
  else
    update public.recommandations
       set intitule = btrim(p_intitule),
           description = coalesce(p_description, ''),
           effet_attendu = p_effet,
           effort = p_effort,
           depend_direction = coalesce(p_depend, false)
     where id = p_id
    returning id into rid;
    if rid is null then
      raise exception 'introuvable' using errcode = 'P0001';
    end if;
  end if;

  delete from public.recommandation_observations where recommandation_id = rid and observation_id <> all (liste);
  insert into public.recommandation_observations (recommandation_id, observation_id)
  select rid, o from unnest(liste) as o
  on conflict do nothing;
  return rid;
end;
$$;

revoke all on function public.enregistrer_recommandation(uuid, uuid, text, text, text, text, boolean, uuid[]) from public, anon;
grant execute on function public.enregistrer_recommandation(uuid, uuid, text, text, text, text, boolean, uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Journal : l'action seulement, jamais l'intitulé ni la description
-- ---------------------------------------------------------------------------
create function public.recommandations_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.recommandations := case when tg_op = 'DELETE' then old else new end;
begin
  perform public.journaliser('recommandation', r.id,
    case tg_op when 'INSERT' then 'creation' when 'UPDATE' then 'modification' else 'suppression' end,
    'mission', r.mission_id, '{}'::jsonb);
  return null;
end;
$$;

create trigger recommandations_journal after insert or update or delete on public.recommandations
  for each row execute function public.recommandations_journal();

-- ---------------------------------------------------------------------------
-- RLS et droits
-- ---------------------------------------------------------------------------
alter table public.recommandations enable row level security;
alter table public.recommandation_observations enable row level security;
revoke all on public.recommandations, public.recommandation_observations from anon, authenticated;

grant select, delete on public.recommandations to authenticated;
grant insert (mission_id, intitule, description, effet_attendu, effort, depend_direction) on public.recommandations to authenticated;
grant update (intitule, description, effet_attendu, effort, depend_direction) on public.recommandations to authenticated;
create policy "l'equipe lit les recommandations de ses missions" on public.recommandations for select to authenticated
  using (public.est_consultant_de_mission(mission_id));
create policy "l'equipe recommande sur ses missions" on public.recommandations for insert to authenticated
  with check (public.est_consultant_de_mission(mission_id));
create policy "l'equipe modifie les recommandations de ses missions" on public.recommandations for update to authenticated
  using (public.est_consultant_de_mission(mission_id))
  with check (public.est_consultant_de_mission(mission_id));
create policy "l'equipe supprime les recommandations de ses missions" on public.recommandations for delete to authenticated
  using (public.est_consultant_de_mission(mission_id));

grant select, insert, delete on public.recommandation_observations to authenticated;
create policy "l'equipe lit les liens de ses recommandations" on public.recommandation_observations for select to authenticated
  using (exists (select 1 from public.recommandations r where r.id = recommandation_id and public.est_consultant_de_mission(r.mission_id)));
create policy "l'equipe lie ses recommandations" on public.recommandation_observations for insert to authenticated
  with check (exists (select 1 from public.recommandations r where r.id = recommandation_id and public.est_consultant_de_mission(r.mission_id)));
create policy "l'equipe delie ses recommandations" on public.recommandation_observations for delete to authenticated
  using (exists (select 1 from public.recommandations r where r.id = recommandation_id and public.est_consultant_de_mission(r.mission_id)));
