-- Phase 4, lot 1 : mise à disposition d'une version finale dans l'espace du client.
-- Table à part : la ligne « rapports » reste figée. Une ligne = la version est disponible ; la supprimer = la retirer.

create table public.rapports_client (
  rapport_id uuid primary key references public.rapports (id) on delete cascade,
  mission_id uuid not null references public.missions (id) on delete cascade,
  mis_a_disposition_par uuid references public.profils (id),
  mis_a_disposition_le timestamptz not null default now()
);

create index rapports_client_mission_idx on public.rapports_client (mission_id);

comment on table public.rapports_client is 'Versions finales mises à disposition du client. Ajout et retrait par l''équipe de la mission, y compris mission close.';

create function public.rapports_client_garde()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select r.mission_id into new.mission_id from public.rapports r where r.id = new.rapport_id;
  -- Hors de son périmètre, la version n'existe pas pour l'appelant (rien n'est révélé).
  if new.mission_id is null or not public.est_consultant_de_mission(new.mission_id) then
    raise exception 'introuvable' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.rapports_client c where c.rapport_id = new.rapport_id) then
    raise exception 'deja_disponible' using errcode = 'P0001';
  end if;
  new.mis_a_disposition_par := auth.uid();
  new.mis_a_disposition_le := now();
  return new;
end;
$$;

create trigger rapports_client_garde before insert on public.rapports_client
  for each row execute function public.rapports_client_garde();

create function public.rapports_client_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.rapports_client := case when tg_op = 'DELETE' then old else new end;
begin
  -- Suppression en cascade d'une mission : la mission n'existe plus, rien à journaliser.
  if tg_op = 'DELETE' and not exists (select 1 from public.missions m where m.id = c.mission_id) then
    return null;
  end if;
  perform public.journaliser('mise_a_disposition', c.rapport_id, case tg_op when 'INSERT' then 'creation' else 'suppression' end,
    'mission', c.mission_id, jsonb_build_object('version', (select r.version from public.rapports r where r.id = c.rapport_id)));
  return null;
end;
$$;

create trigger rapports_client_journal after insert or delete on public.rapports_client
  for each row execute function public.rapports_client_journal();

alter table public.rapports_client enable row level security;
revoke all on public.rapports_client from anon, authenticated;

-- mission_id est accepté à l'insertion mais toujours recopié depuis le rapport par le déclencheur.
grant select, delete on public.rapports_client to authenticated;
grant insert (rapport_id, mission_id) on public.rapports_client to authenticated;

create policy "l'equipe voit les mises a disposition de ses missions" on public.rapports_client for select to authenticated
  using (public.est_consultant_de_mission(mission_id));
create policy "l'equipe met a disposition sur ses missions" on public.rapports_client for insert to authenticated
  with check (public.est_consultant_de_mission(mission_id));
create policy "l'equipe retire sur ses missions" on public.rapports_client for delete to authenticated
  using (public.est_consultant_de_mission(mission_id));
