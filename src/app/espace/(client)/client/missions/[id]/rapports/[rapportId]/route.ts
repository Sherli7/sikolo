import { lireRapports } from "@/lib/client/lecture";
import { estUuid } from "@/lib/espace/format";
import { exigerClient } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";

/** Durée de l'URL signée : le temps que le navigateur suive la redirection. */
const DUREE_LIEN = 60;

/**
 * Téléchargement d'une version par le client : l'URL signée est créée au clic, pour une version encore
 * mise à disposition de sa mission (client_rapports, sous sa session). Sinon, retour sur la page de la mission,
 * qui le dit (ou affiche « Introuvable » si la mission n'est pas la sienne) : jamais le fichier.
 */
export async function GET(requete: Request, { params }: { params: Promise<{ id: string; rapportId: string }> }) {
  await exigerClient();
  const { id, rapportId } = await params;
  const rediriger = (adresse: string | URL) => new Response(null, { status: 303, headers: { Location: String(adresse), "Cache-Control": "private, no-store" } });
  const indisponible = () => rediriger(new URL(`/espace/client/missions/${encodeURIComponent(id)}?version=indisponible`, requete.url));
  if (!estUuid(id) || !estUuid(rapportId)) return indisponible();
  const supabase = await clientServeur();
  const rapport = (await lireRapports(supabase, id)).find((r) => r.id === rapportId);
  if (!rapport) return indisponible();
  const { data } = await supabase.storage.from("rapports").createSignedUrl(rapport.chemin_stockage, DUREE_LIEN);
  return data?.signedUrl ? rediriger(data.signedUrl) : indisponible();
}
