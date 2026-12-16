import { notFound } from "next/navigation";
import { lireRapports } from "@/lib/client/lecture";
import { estUuid } from "@/lib/espace/format";
import { exigerClient } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";

/** Durée de l'URL signée : le temps que le navigateur suive la redirection. */
const DUREE_LIEN = 60;

/**
 * Téléchargement d'une version par le client : l'URL signée est créée au clic, pour une version encore
 * mise à disposition de sa mission (client_rapports, sous sa session). Sinon, page introuvable.
 */
export async function GET(_requete: Request, { params }: { params: Promise<{ id: string; rapportId: string }> }) {
  await exigerClient();
  const { id, rapportId } = await params;
  if (!estUuid(id) || !estUuid(rapportId)) notFound();
  const supabase = await clientServeur();
  const rapport = (await lireRapports(supabase, id)).find((r) => r.id === rapportId);
  if (!rapport) notFound();
  const { data } = await supabase.storage.from("rapports").createSignedUrl(rapport.chemin_stockage, DUREE_LIEN);
  if (!data?.signedUrl) notFound();
  return new Response(null, { status: 303, headers: { Location: data.signedUrl, "Cache-Control": "private, no-store" } });
}
