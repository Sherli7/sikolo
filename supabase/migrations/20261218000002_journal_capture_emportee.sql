-- Une capture emportée par la suppression de son observation n'est plus journalisée : l'observation n'existe
-- plus (niveau inconnu, « niveau — » dans le journal), et sa suppression est déjà notée.
create or replace function public.pieces_jointes_journal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.pieces_jointes := case when tg_op = 'DELETE' then old else new end;
  niveau smallint := (select o.niveau from public.observations o where o.id = p.observation_id);
begin
  if tg_op = 'UPDATE' or (tg_op = 'DELETE' and niveau is null) then
    return null;
  end if;
  perform public.journaliser('capture', p.id,
    case when tg_op = 'INSERT' then 'ajout_capture' else 'suppression_capture' end,
    'mission', p.mission_id,
    jsonb_build_object('niveau', niveau));
  return null;
end;
$$;
