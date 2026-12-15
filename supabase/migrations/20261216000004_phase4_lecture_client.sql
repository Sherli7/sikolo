-- Phase 4, lot 2 : lecture de l'espace client par fonctions dédiées.
-- Le client n'a aucune politique sur les tables : ces fonctions renvoient exactement ce que ses pages montrent.

-- Institution du profil appelant s'il est un client actif ; null sinon. Socle de toutes les autres.
create function public.client_institution()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.institution_id from public.profils p
  where p.id = auth.uid() and p.role = 'client' and p.actif;
$$;

-- Mission visible de l'institution du client appelant (sinon null).
create function public.client_mission_visible(p_mission uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.missions m
    where m.id = p_mission and m.visible_client and m.institution_id = public.client_institution()
  );
$$;

create function public.client_profil()
returns table (nom text, email text, institution text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.nom, p.email, i.nom
  from public.profils p join public.institutions i on i.id = p.institution_id
  where p.id = auth.uid() and p.role = 'client' and p.actif;
$$;

create function public.client_missions()
returns table (
  id uuid, titre text, etat text, date_debut date, date_fin date, cloturee_le timestamptz,
  versions int, plan_disponible boolean, actions_total int, actions_faites int, actions_en_retard int
)
language sql
stable
security definer
set search_path = ''
as $$
  with m as (
    select x.*, (select count(*)::int from public.rapports_client c where c.mission_id = x.id) as nb
    from public.missions x
    where x.visible_client and x.institution_id = public.client_institution()
  )
  select m.id, m.titre, m.etat, m.date_debut, m.date_fin, m.cloturee_le, m.nb, m.nb > 0,
    case when m.nb > 0 then (select count(*)::int from public.actions a where a.mission_id = m.id) end,
    case when m.nb > 0 then (select count(*)::int from public.actions a where a.mission_id = m.id and a.statut = 'faite') end,
    case when m.nb > 0 then
      case when m.etat <> 'en_cours' then 0 else (
        select count(*)::int from public.actions a
        where a.mission_id = m.id and a.statut in ('a_faire', 'en_cours')
          and a.echeance < (now() at time zone 'Africa/Douala')::date
      ) end
    end
  from m
  order by m.date_debut desc nulls last, m.titre;
$$;

-- Plan d'action : seulement si au moins une version est mise à disposition. Ordre de la méthode
-- (groupe « seul » puis « direction » ; effet fort→faible ; effort faible→fort ; ancienneté), comme classerRecommandations.
create function public.client_plan(p_mission uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when not public.client_mission_visible(p_mission) then null
    when not exists (select 1 from public.rapports_client c where c.mission_id = p_mission) then null
    else (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id', r.id,
          'intitule', r.intitule,
          'groupe', case when r.depend_direction then 'direction' else 'seul' end,
          'actions', coalesce((
            select jsonb_agg(jsonb_build_object(
              'id', a.id, 'intitule', a.intitule, 'responsable', a.responsable, 'echeance', a.echeance,
              'indicateur', a.indicateur, 'statut', a.statut,
              'en_retard', m.etat = 'en_cours' and a.statut in ('a_faire', 'en_cours')
                and a.echeance < (now() at time zone 'Africa/Douala')::date
            ) order by a.echeance, a.created_at)
            from public.actions a where a.recommandation_id = r.id
          ), '[]'::jsonb)
        )
        order by r.depend_direction,
          case r.effet_attendu when 'fort' then 0 when 'moyen' then 1 else 2 end,
          case r.effort when 'faible' then 0 when 'moyen' then 1 else 2 end,
          r.created_at
      ), '[]'::jsonb)
      from public.recommandations r join public.missions m on m.id = r.mission_id
      where r.mission_id = p_mission
    )
  end;
$$;

create function public.client_rapports(p_mission uuid)
returns table (id uuid, version int, genere_le timestamptz, taille int, disponible_le timestamptz, chemin_stockage text)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.version, r.genere_le, r.taille, c.mis_a_disposition_le, r.chemin_stockage
  from public.rapports r join public.rapports_client c on c.rapport_id = r.id
  where r.mission_id = p_mission and public.client_mission_visible(p_mission)
  order by r.version desc;
$$;

create function public.client_peut_lire_rapport(p_chemin text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.rapports r join public.rapports_client c on c.rapport_id = r.id
    where r.chemin_stockage = p_chemin and public.client_mission_visible(r.mission_id)
  );
$$;

revoke all on function public.client_institution(), public.client_mission_visible(uuid), public.client_profil(), public.client_missions(),
  public.client_plan(uuid), public.client_rapports(uuid), public.client_peut_lire_rapport(text) from public, anon;
grant execute on function public.client_institution(), public.client_mission_visible(uuid), public.client_profil(), public.client_missions(),
  public.client_plan(uuid), public.client_rapports(uuid), public.client_peut_lire_rapport(text) to authenticated;

create policy "rapports : lecture client des versions disponibles" on storage.objects for select to authenticated
  using (bucket_id = 'rapports' and public.client_peut_lire_rapport(name));

-- Point reporté du lot 1 : ces aides ne répondent plus qu'à l'équipe (ou au système, auth.uid() nul).
create or replace function public.mission_ouverte(m uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (auth.uid() is null or public.est_equipe())
    and exists (select 1 from public.missions x where x.id = m and x.etat = 'en_cours');
$$;

create or replace function public.mission_fermee(m uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (auth.uid() is null or public.est_equipe())
    and exists (select 1 from public.missions x where x.id = m and x.etat <> 'en_cours');
$$;
