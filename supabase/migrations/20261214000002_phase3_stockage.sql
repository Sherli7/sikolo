-- Phase 3, lot 1 : espace de stockage privé des captures d'audit.
-- Chemins : missions/{mission_id}/observations/{observation_id}/{uuid}.{png|jpg}

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('audit', 'audit', false, 4194304, array['image/png', 'image/jpeg']);

-- Mission désignée par un chemin de capture ; null si le chemin n'a pas la forme attendue (jamais d'erreur).
create function public.mission_du_chemin(chemin text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(chemin, '/', 1) = 'missions'
     and split_part(chemin, '/', 3) = 'observations'
     and split_part(chemin, '/', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(chemin, '/', 2)::uuid
  end;
$$;

revoke all on function public.mission_du_chemin(text) from public, anon;
grant execute on function public.mission_du_chemin(text) to authenticated;

-- Lecture : le consultant de la mission et l'admin, même sur une mission close.
create policy "audit : lecture des captures de ses missions" on storage.objects for select to authenticated
  using (bucket_id = 'audit' and public.est_consultant_de_mission(public.mission_du_chemin(name)));

-- Dépôt et suppression : seulement sur une mission ouverte. Aucun remplacement (pas de politique update).
create policy "audit : depot des captures de ses missions" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'audit'
    and public.est_consultant_de_mission(public.mission_du_chemin(name))
    and public.mission_ouverte(public.mission_du_chemin(name))
  );

create policy "audit : suppression des captures de ses missions" on storage.objects for delete to authenticated
  using (
    bucket_id = 'audit'
    and public.est_consultant_de_mission(public.mission_du_chemin(name))
    and public.mission_ouverte(public.mission_du_chemin(name))
  );
