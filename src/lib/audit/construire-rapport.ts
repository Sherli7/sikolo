import "server-only";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import type { clientServeur } from "@/lib/supabase/serveur";
import type { Nature, Niveau } from "./constantes";
import type { Critere } from "./grille";
import type { ImageRapport, Traduire } from "./pdf/document-rapport";
import { preparerImagePdf } from "./pdf/image-pdf";
import { rendreRapportPdf } from "./pdf/rendre";
import type { ActionListee } from "./plan-action";
import { assemblerRapport, etatTelechargement, FIGURES_MAX, limiterFigures, verifierRapport, type DonneesRapport, type FigureRapport, type ModeleRapport, type PointVerification } from "./rapport";
import type { Intensite } from "./recommandations";

type Client = Awaited<ReturnType<typeof clientServeur>>;

export type CaptureMission = { id: string; observationId: string; niveau: Niveau; chemin: string; legende: string; capture_le: string; dans_rapport: boolean };

export type ChargementRapport = {
  mission: { id: string; titre: string; etat: string };
  donnees: DonneesRapport;
  captures: CaptureMission[];
  verification: PointVerification[];
};

type LigneObservation = {
  id: string;
  niveau: Niveau;
  critere_id: string | null;
  observe_le: string;
  nature: Nature;
  support: string;
  constat: string;
  created_at: string;
  pieces_jointes: { id: string; chemin_stockage: string; legende: string; capture_le: string; dans_rapport: boolean; created_at: string }[];
};
type LigneRecommandation = { id: string; intitule: string; description: string; effet_attendu: Intensite; effort: Intensite; depend_direction: boolean; created_at: string; recommandation_observations: { observation_id: string }[] };

/** Toutes les données du rapport d'une mission, lues sous l'identité de l'utilisateur (RLS). Null si la mission n'est pas visible. */
export async function chargerRapport(supabase: Client, missionId: string): Promise<ChargementRapport | null> {
  const { data: mission } = await supabase.from("missions").select("id, titre, etat, consultant_id, institutions(nom, sigle)").eq("id", missionId).maybeSingle();
  if (!mission) return null;
  const consultantId = mission.consultant_id as string | null;

  const [criteres, observations, recommandations, actions, redaction, consultant] = await Promise.all([
    supabase.from("criteres_audit").select("id, niveau, code, libelle, aide, ordre, actif"),
    supabase
      .from("observations")
      .select("id, niveau, critere_id, observe_le, nature, support, constat, created_at, pieces_jointes(id, chemin_stockage, legende, capture_le, dans_rapport, created_at)")
      .eq("mission_id", missionId),
    supabase.from("recommandations").select("id, intitule, description, effet_attendu, effort, depend_direction, created_at, recommandation_observations(observation_id)").eq("mission_id", missionId),
    supabase.from("actions").select("id, recommandation_id, intitule, responsable, echeance, indicateur, statut, created_at").eq("mission_id", missionId),
    supabase.from("redactions_rapport").select("contexte, synthese, conclusion").eq("mission_id", missionId).maybeSingle(),
    consultantId ? supabase.from("profils").select("nom").eq("id", consultantId).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  const obs = (observations.data ?? []) as LigneObservation[];
  const recos = (recommandations.data ?? []) as LigneRecommandation[];
  const acts = (actions.data ?? []) as ActionListee[];
  const institution = mission.institutions as unknown as { nom: string; sigle: string } | { nom: string; sigle: string }[] | null;
  const fiche = Array.isArray(institution) ? institution[0] : institution;
  const nomInstitution = fiche?.nom ?? "";

  const captures: CaptureMission[] = obs.flatMap((o) =>
    [...o.pieces_jointes]
      .sort((x, y) => x.created_at.localeCompare(y.created_at))
      .map((p) => ({ id: p.id, observationId: o.id, niveau: o.niveau, chemin: p.chemin_stockage, legende: p.legende, capture_le: p.capture_le, dans_rapport: p.dans_rapport })),
  );

  const donnees: DonneesRapport = {
    mission: { titre: mission.titre as string, institution: nomInstitution, sigle: fiche?.sigle ?? "", consultant: (consultant.data?.nom as string | undefined) ?? null },
    redaction: { contexte: redaction.data?.contexte ?? "", synthese: redaction.data?.synthese ?? "", conclusion: redaction.data?.conclusion ?? "" },
    criteres: (criteres.data ?? []) as Critere[],
    observations: obs.map(({ pieces_jointes, ...o }) => ({
      ...o,
      captures: pieces_jointes.filter((p) => p.dans_rapport).map((p) => ({ id: p.id, legende: p.legende, capture_le: p.capture_le, chemin: p.chemin_stockage })),
    })),
    recommandations: recos.map(({ recommandation_observations, ...r }) => ({ ...r, observations: recommandation_observations.map((l) => l.observation_id) })),
    actions: acts,
  };

  const verification = verifierRapport({
    synthese: donnees.redaction.synthese,
    nbObservations: obs.length,
    recommandations: recos.map((r) => ({ intitule: r.intitule, nbActions: acts.filter((a) => a.recommandation_id === r.id).length })),
    nbFigures: captures.filter((c) => c.dans_rapport).length,
  });

  return { mission: { id: mission.id as string, titre: mission.titre as string, etat: mission.etat as string }, donnees, captures, verification };
}

/**
 * Télécharge les captures retenues (bucket privé, sous RLS) pour les figures du modèle. Les figures dont la
 * capture est absente du stockage ou illisible sont relevées, et imprimées sans image dans l'aperçu.
 */
async function imagesDesFigures(supabase: Client, modele: ModeleRapport): Promise<Omit<RapportConstruit, "pdf"> & { images: Map<string, ImageRapport> }> {
  const images = new Map<string, ImageRapport>();
  const manquantes: FigureRapport[] = [];
  const illisibles: FigureRapport[] = [];
  let indisponible = false;
  await Promise.all(
    modele.figures.map(async (f) => {
      const { data, error } = await supabase.storage.from("audit").download(f.chemin);
      const etat = etatTelechargement(data ? null : ((error as { status?: number } | null) ?? {}));
      if (etat === "manquante") manquantes.push(f);
      if (etat === "indisponible") indisponible = true;
      if (!data) return;
      try {
        images.set(f.captureId, await preparerImagePdf(Buffer.from(await data.arrayBuffer())));
      } catch {
        illisibles.push(f);
      }
    }),
  );
  return { images, manquantes, illisibles, indisponible };
}

export type RapportConstruit = { pdf: Buffer; manquantes: FigureRapport[]; illisibles: FigureRapport[]; indisponible: boolean };

/**
 * Rend le rapport d'une mission en PDF : aperçu (« PROJET ») ou version finale numérotée. Les captures
 * manquantes ou illisibles sont comptées : l'aperçu se génère quand même, la version finale est refusée.
 */
export async function construireRapport(supabase: Client, chargement: ChargementRapport, options: { projet: boolean; version: number | null; genereLe: string }): Promise<RapportConstruit> {
  // L'aperçu reste sous le plafond de figures, même quand la liste de vérification signale un dépassement.
  const modele = assemblerRapport(options.projet ? limiterFigures(chargement.donnees, FIGURES_MAX) : chargement.donnees);
  const t = (await getTranslations({ locale: LOCALE, namespace: "rapportPdf" })) as unknown as Traduire;
  const { images, ...defauts } = await imagesDesFigures(supabase, modele);
  const enDefaut = defauts.indisponible || defauts.manquantes.length > 0 || defauts.illisibles.length > 0;
  if (!options.projet && enDefaut) return { pdf: Buffer.alloc(0), ...defauts };
  return { pdf: await rendreRapportPdf(modele, { ...options, images }, t), ...defauts };
}
