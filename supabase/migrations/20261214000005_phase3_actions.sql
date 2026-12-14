-- Phase 3, lot 3 : actions du plan d'action (responsable, échéance, indicateur obligatoires).

create table public.actions (
  id uuid primary key default gen_random_uuid(),
  recommandation_id uuid not null references public.recommandations (id) on delete cascade,
  mission_id uuid not null references public.missions (id) on delete cascade,
  intitule text not null check (char_length(btrim(intitule)) between 2 and 300),
  responsable text not null check (char_length(btrim(responsable)) between 2 and 200),
  echeance date not null,
  indicateur text not null check (char_length(btrim(indicateur)) between 2 and 500),
  statut text not null default 'a_faire' check (statut in ('a_faire', 'en_cours', 'faite', 'abandonnee')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index actions_mission_idx on public.actions (mission_id);
create index actions_recommandation_idx on public.actions (recommandation_id);

create trigger actions_updated_at before update on public.actions for each row execute function public.maj_updated_at();

-- ---------------------------------------------------------------------------
-- Garde-fou : mission copiée depuis la recommandation, mission ouverte, rattachement immuable
-- ---------------------------------------------------------------------------
create function public.actions_garde()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  mission uuid;
begin
  if tg_op = 'INSERT' then
    select r.mission_id into mission from public.recommandations r where r.id = new.recommandation_id;
    if mission is null then
      raise exception 'introuvable' using errcode = 'P0001';
    end if;
    new.mission_id := mission;
  end if;
  if public.mission_fermee(case when tg_op = 'DELETE' then old.mission_id else new.mission_id end)
     or (tg_op = 'UPDATE' and public.mission_fermee(old.mission_id)) then
    raise exception 'mission_close' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if tg_op = 'UPDATE' and (new.recommandation_id is distinct from old.recommandation_id
     or new.mission_id is distinct from old.mission_id or new.created_at is distinct from old.created_at) then
    raise exception 'champ_protege' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger actions_garde before insert or update or delete on public.actions
  for each row execute function public.actions_garde();

-- ---------------------------------------------------------------------------
-- Journal : l'action seulement, jamais les textes saisis
-- ---------------------------------------------------------------------------
create function public.actions_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.actions := case when tg_op = 'DELETE' then old else new end;
begin
  perform public.journaliser('action', a.id,
    case tg_op when 'INSERT' then 'creation' when 'UPDATE' then 'modification' else 'suppression' end,
    'mission', a.mission_id, '{}'::jsonb);
  return null;
end;
$$;

create trigger actions_journal after insert or update or delete on public.actions
  for each row execute function public.actions_journal();

-- ---------------------------------------------------------------------------
-- RLS et droits
-- ---------------------------------------------------------------------------
alter table public.actions enable row level security;
revoke all on public.actions from anon, authenticated;

grant select, delete on public.actions to authenticated;
grant insert (recommandation_id, intitule, responsable, echeance, indicateur, statut) on public.actions to authenticated;
grant update (intitule, responsable, echeance, indicateur, statut) on public.actions to authenticated;
create policy "l'equipe lit les actions de ses missions" on public.actions for select to authenticated
  using (public.est_consultant_de_mission(mission_id));
create policy "l'equipe planifie sur ses missions" on public.actions for insert to authenticated
  with check (public.est_consultant_de_mission(mission_id));
create policy "l'equipe modifie les actions de ses missions" on public.actions for update to authenticated
  using (public.est_consultant_de_mission(mission_id))
  with check (public.est_consultant_de_mission(mission_id));
create policy "l'equipe supprime les actions de ses missions" on public.actions for delete to authenticated
  using (public.est_consultant_de_mission(mission_id));
