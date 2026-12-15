-- Phase 4, lot 1 : une mission devient visible par le client sur décision de l'équipe.

alter table public.missions add column visible_client boolean not null default false;

comment on column public.missions.visible_client is 'Vrai : l''institution voit la mission dans son espace (plan d''action et versions mises à disposition). Modifiable même mission close.';

-- Même règle que les autres champs de suivi : la RLS « l'equipe fait avancer ses missions » limite à l'admin
-- et au consultant de la mission. missions_garde ne l'interdit pas sur une mission close.
grant update (visible_client) on public.missions to authenticated;

create function public.missions_visibilite_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.visible_client is distinct from old.visible_client then
    perform public.journaliser('mission', new.id, 'visibilite_client', 'mission', new.id,
      jsonb_build_object('visible', new.visible_client));
  end if;
  return null;
end;
$$;

create trigger missions_visibilite_journal after update of visible_client on public.missions
  for each row execute function public.missions_visibilite_journal();
