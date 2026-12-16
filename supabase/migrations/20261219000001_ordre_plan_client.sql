-- Point reporté (relecture du lot de corrections) : deux recommandations au même instant sont départagées par
-- l'identifiant, comme classerRecommandations côté équipe et dans le PDF.
create or replace function public.client_plan(p_mission uuid)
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
          r.created_at, r.id
      ), '[]'::jsonb)
      from public.recommandations r join public.missions m on m.id = r.mission_id
      where r.mission_id = p_mission
    )
  end;
$$;
