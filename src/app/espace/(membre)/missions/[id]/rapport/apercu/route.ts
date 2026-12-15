import { aujourdhuiADouala } from "@/lib/audit/constantes";
import { chargerRapport, construireRapport } from "@/lib/audit/construire-rapport";
import { estUuid } from "@/lib/espace/format";
import { exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";

/** Aperçu du rapport (filigrane « PROJET »), jamais archivé. Possible même si le rapport est incomplet. */
export async function GET(_requete: Request, { params }: { params: Promise<{ id: string }> }) {
  await exigerMembre();
  const { id } = await params;
  if (!estUuid(id)) return new Response(null, { status: 404 });
  const supabase = await clientServeur();
  const chargement = await chargerRapport(supabase, id);
  if (!chargement) return new Response(null, { status: 404 });
  const { pdf } = await construireRapport(supabase, chargement, { projet: true, version: null, genereLe: aujourdhuiADouala(new Date()) });
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="rapport-apercu.pdf"',
      "Cache-Control": "private, no-store",
    },
  });
}
