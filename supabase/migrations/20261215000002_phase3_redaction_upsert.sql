-- Phase 3, lot 4 : l'enregistrement de la rédaction se fait par upsert, qui réécrit aussi mission_id.
-- Le droit de colonne est donc accordé ; le garde-fou refuse tout changement réel (champ_protege).
grant update (mission_id) on public.redactions_rapport to authenticated;
