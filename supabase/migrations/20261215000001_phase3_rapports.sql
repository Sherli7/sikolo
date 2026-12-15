-- Phase 3, lot 4 : rédaction du rapport, versions finales figées, envois notés.

-- ---------------------------------------------------------------------------
-- Rédaction (une ligne par mission)
-- ---------------------------------------------------------------------------
create table public.redactions_rapport (
  mission_id uuid primary key references public.missions (id) on delete cascade,
  contexte text not null default '' check (char_length(contexte) <= 6000),
  synthese text not null default '' check (char_length(synthese) <= 6000),
  conclusion text not null default '' check (char_length(conclusion) <= 6000),
  updated_at timestamptz not null default now()
);

create trigger redactions_rapport_updated_at before update on public.redactions_rapport for each row execute function public.maj_updated_at();

create function public.redactions_rapport_garde()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.mission_fermee(new.mission_id) or (tg_op = 'UPDATE' and public.mission_fermee(old.mission_id)) then
    raise exception 'mission_close' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and new.mission_id is distinct from old.mission_id then
    raise exception 'champ_protege' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger redactions_rapport_garde before insert or update on public.redactions_rapport
  for each row execute function public.redactions_rapport_garde();

-- ---------------------------------------------------------------------------
-- Bucket privé des PDF : missions/{mission_id}/{uuid}.pdf
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('rapports', 'rapports', false, 26214400, array['application/pdf']);

create function public.mission_du_rapport(chemin text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(chemin, '/', 1) = 'missions'
     and split_part(chemin, '/', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     and split_part(chemin, '/', 3) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$'
     and split_part(chemin, '/', 4) = ''
    then split_part(chemin, '/', 2)::uuid
  end;
$$;

revoke all on function public.mission_du_rapport(text) from public, anon;
grant execute on function public.mission_du_rapport(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Versions finales : numérotées sous verrou, figées
-- ---------------------------------------------------------------------------
create table public.rapports (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.missions (id) on delete cascade,
  version integer not null check (version >= 1),
  chemin_stockage text not null unique,
  genere_par uuid references public.profils (id),
  genere_le timestamptz not null default now(),
  taille integer not null check (taille > 0),
  unique (mission_id, version)
);

create function public.rapports_garde()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  derniere integer;
begin
  if tg_op = 'DELETE' then
    -- Seule la suppression de la mission elle-même (cascade) emporte ses versions.
    if exists (select 1 from public.missions m where m.id = old.mission_id) then
      raise exception 'rapport_fige' using errcode = 'P0001';
    end if;
    return old;
  end if;
  if tg_op = 'UPDATE' then
    raise exception 'rapport_fige' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('rapports:' || new.mission_id::text, 0));
  if public.mission_fermee(new.mission_id) then
    raise exception 'mission_close' using errcode = 'P0001';
  end if;
  select coalesce(max(r.version), 0) into derniere from public.rapports r where r.mission_id = new.mission_id;
  if new.version <> derniere + 1 then
    raise exception 'version_concurrente' using errcode = 'P0001';
  end if;
  if public.mission_du_rapport(new.chemin_stockage) is distinct from new.mission_id
     or not exists (select 1 from storage.objects o where o.bucket_id = 'rapports' and o.name = new.chemin_stockage) then
    raise exception 'introuvable' using errcode = 'P0001';
  end if;
  new.genere_par := auth.uid();
  new.genere_le := now();
  return new;
end;
$$;

create trigger rapports_garde before insert or update or delete on public.rapports
  for each row execute function public.rapports_garde();

create function public.rapports_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.journaliser('rapport', new.id, 'generation', 'mission', new.mission_id, jsonb_build_object('version', new.version));
  return null;
end;
$$;

create trigger rapports_journal after insert on public.rapports
  for each row execute function public.rapports_journal();

-- ---------------------------------------------------------------------------
-- Envois notés (l'application n'envoie rien elle-même)
-- ---------------------------------------------------------------------------
create table public.envois_rapport (
  id uuid primary key default gen_random_uuid(),
  rapport_id uuid not null references public.rapports (id) on delete cascade,
  mission_id uuid not null references public.missions (id) on delete cascade,
  envoye_le date not null,
  destinataire text not null check (char_length(btrim(destinataire)) between 2 and 300),
  note_par uuid references public.profils (id),
  created_at timestamptz not null default now()
);

create index envois_rapport_rapport_idx on public.envois_rapport (rapport_id);
create index envois_rapport_mission_idx on public.envois_rapport (mission_id);

create function public.envois_rapport_garde()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  mission uuid;
begin
  if tg_op = 'DELETE' then
    if public.mission_fermee(old.mission_id) then
      raise exception 'mission_close' using errcode = 'P0001';
    end if;
    return old;
  end if;
  select r.mission_id into mission from public.rapports r where r.id = new.rapport_id;
  if mission is null then
    raise exception 'introuvable' using errcode = 'P0001';
  end if;
  new.mission_id := mission;
  new.note_par := auth.uid();
  if public.mission_fermee(mission) then
    raise exception 'mission_close' using errcode = 'P0001';
  end if;
  if new.envoye_le > (now() at time zone 'Africa/Douala')::date then
    raise exception 'date_future' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger envois_rapport_garde before insert or delete on public.envois_rapport
  for each row execute function public.envois_rapport_garde();

-- Journal : la version concernée, jamais le destinataire.
create function public.envois_rapport_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.envois_rapport := case when tg_op = 'DELETE' then old else new end;
begin
  perform public.journaliser('envoi', e.id, case tg_op when 'INSERT' then 'creation' else 'suppression' end,
    'mission', e.mission_id, jsonb_build_object('version', (select r.version from public.rapports r where r.id = e.rapport_id)));
  return null;
end;
$$;

create trigger envois_rapport_journal after insert or delete on public.envois_rapport
  for each row execute function public.envois_rapport_journal();

-- ---------------------------------------------------------------------------
-- RLS et droits
-- ---------------------------------------------------------------------------
alter table public.redactions_rapport enable row level security;
alter table public.rapports enable row level security;
alter table public.envois_rapport enable row level security;
revoke all on public.redactions_rapport, public.rapports, public.envois_rapport from anon, authenticated;

grant select on public.redactions_rapport to authenticated;
grant insert (mission_id, contexte, synthese, conclusion) on public.redactions_rapport to authenticated;
grant update (contexte, synthese, conclusion) on public.redactions_rapport to authenticated;
create policy "l'equipe lit la redaction de ses missions" on public.redactions_rapport for select to authenticated
  using (public.est_consultant_de_mission(mission_id));
create policy "l'equipe redige sur ses missions" on public.redactions_rapport for insert to authenticated
  with check (public.est_consultant_de_mission(mission_id));
create policy "l'equipe modifie la redaction de ses missions" on public.redactions_rapport for update to authenticated
  using (public.est_consultant_de_mission(mission_id))
  with check (public.est_consultant_de_mission(mission_id));

-- Aucun droit de modification ni de suppression : une version est figée.
grant select on public.rapports to authenticated;
grant insert (mission_id, version, chemin_stockage, taille) on public.rapports to authenticated;
create policy "l'equipe lit les rapports de ses missions" on public.rapports for select to authenticated
  using (public.est_consultant_de_mission(mission_id));
create policy "l'equipe genere les rapports de ses missions" on public.rapports for insert to authenticated
  with check (public.est_consultant_de_mission(mission_id));

grant select, delete on public.envois_rapport to authenticated;
grant insert (rapport_id, envoye_le, destinataire) on public.envois_rapport to authenticated;
create policy "l'equipe lit les envois de ses missions" on public.envois_rapport for select to authenticated
  using (public.est_consultant_de_mission(mission_id));
create policy "l'equipe note les envois de ses missions" on public.envois_rapport for insert to authenticated
  with check (public.est_consultant_de_mission(mission_id));
create policy "l'equipe retire les envois de ses missions" on public.envois_rapport for delete to authenticated
  using (public.est_consultant_de_mission(mission_id));

-- Stockage : lecture même sur mission close ; dépôt sur mission ouverte ; jamais de remplacement ;
-- suppression seulement d'un fichier orphelin (aucune version ne le référence).
create policy "rapports : lecture des PDF de ses missions" on storage.objects for select to authenticated
  using (bucket_id = 'rapports' and public.est_consultant_de_mission(public.mission_du_rapport(name)));

create policy "rapports : depot des PDF de ses missions" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'rapports'
    and public.est_consultant_de_mission(public.mission_du_rapport(name))
    and public.mission_ouverte(public.mission_du_rapport(name))
  );

create policy "rapports : suppression des PDF orphelins" on storage.objects for delete to authenticated
  using (
    bucket_id = 'rapports'
    and public.est_consultant_de_mission(public.mission_du_rapport(name))
    and public.mission_ouverte(public.mission_du_rapport(name))
    and not exists (select 1 from public.rapports r where r.chemin_stockage = name)
  );
