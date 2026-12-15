import Link from "next/link";
import { ZoneAnnonce } from "@/components/espace/annonce";
import { getTranslations } from "next-intl/server";
import { Introuvable } from "@/components/espace/introuvable";
import { OngletsMission } from "@/components/espace/onglets-mission";
import { LOCALE } from "@/i18n/request";
import { DUREE_URL_SIGNEE } from "@/lib/audit/constantes";
import { chargerRapport } from "@/lib/audit/construire-rapport";
import { FIGURES_MAX, rapportComplet } from "@/lib/audit/rapport";
import { estUuid } from "@/lib/espace/format";
import { exigerMembre } from "@/lib/espace/session";
import { iaConfiguree } from "@/lib/ia/client";
import { clientServeur } from "@/lib/supabase/serveur";
import { Annexes, type CaptureACocher } from "./annexes";
import { Generation } from "./generation";
import { Redaction } from "./redaction";
import { CarteVersion, type VersionListee } from "./versions";

type LigneRapport = { id: string; version: number; genere_le: string; genere_par: string | null; taille: number; chemin_stockage: string; envois_rapport: { id: string; envoye_le: string; destinataire: string; created_at: string }[]; rapports_client: { mis_a_disposition_le: string } | { mis_a_disposition_le: string }[] | null };

async function urlsSignees(supabase: Awaited<ReturnType<typeof clientServeur>>, bucket: string, chemins: string[]) {
  const urls = new Map<string, string>();
  if (!chemins.length) return urls;
  const { data } = await supabase.storage.from(bucket).createSignedUrls(chemins, DUREE_URL_SIGNEE);
  for (const u of data ?? []) if (u.path && u.signedUrl) urls.set(u.path, u.signedUrl);
  return urls;
}

export default async function RapportMission({ params }: { params: Promise<{ id: string }> }) {
  await exigerMembre();
  const { id } = await params;
  if (!estUuid(id)) return <Introuvable />;

  const supabase = await clientServeur();
  const chargement = await chargerRapport(supabase, id);
  if (!chargement) return <Introuvable />;
  const { mission, donnees, captures, verification } = chargement;

  const { data: lignes } = await supabase
    .from("rapports")
    .select("id, version, genere_le, genere_par, taille, chemin_stockage, envois_rapport(id, envoye_le, destinataire, created_at), rapports_client(mis_a_disposition_le)")
    .eq("mission_id", id)
    .order("version", { ascending: false });
  const rapports = (lignes ?? []) as LigneRapport[];
  const auteursIds = [...new Set(rapports.map((r) => r.genere_par).filter((x): x is string => !!x))];
  const [{ data: visibilite }, { data: auteurs }, urlsPdf, urlsCaptures] = await Promise.all([
    supabase.from("missions").select("visible_client, ia_autorisee").eq("id", id).maybeSingle(),
    auteursIds.length ? supabase.from("profils").select("id, nom").in("id", auteursIds) : Promise.resolve({ data: [] as { id: string; nom: string }[] }),
    urlsSignees(supabase, "rapports", rapports.map((r) => r.chemin_stockage)),
    urlsSignees(supabase, "audit", captures.map((c) => c.chemin)),
  ]);
  const nomDe = new Map((auteurs ?? []).map((p) => [p.id as string, p.nom as string]));
  const versions: VersionListee[] = rapports.map((r) => ({
    id: r.id,
    version: r.version,
    genere_le: r.genere_le,
    auteur: r.genere_par ? (nomDe.get(r.genere_par) ?? null) : null,
    taille: r.taille,
    url: urlsPdf.get(r.chemin_stockage) ?? null,
    // Relation un-à-un : PostgREST renvoie un objet (ou null) ; on accepte aussi une liste.
    disponibleDepuis: [r.rapports_client].flat()[0]?.mis_a_disposition_le ?? null,
    envois: [...r.envois_rapport].sort((x, y) => x.envoye_le.localeCompare(y.envoye_le) || x.created_at.localeCompare(y.created_at)),
  }));
  const aCocher: CaptureACocher[] = captures.map((c) => ({ id: c.id, niveau: c.niveau, url: urlsCaptures.get(c.chemin) ?? null, legende: c.legende, capture_le: c.capture_le, dans_rapport: c.dans_rapport }));

  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  const ouvert = mission.etat === "en_cours";
  const complet = rapportComplet(verification);
  const nbFigures = captures.filter((c) => c.dans_rapport).length;
  const prochaine = (rapports[0]?.version ?? 0) + 1;

  const section = (cle: string, titre: string, contenu: React.ReactNode) => (
    <section aria-labelledby={`rapport-${cle}`} className="flex flex-col gap-3">
      <h2 id={`rapport-${cle}`} className="font-titre text-2xl font-semibold">
        {titre}
      </h2>
      {contenu}
    </section>
  );

  return (
    <ZoneAnnonce>
      <p>
        <Link href="/espace/missions" className="font-semibold text-bleu-fonce underline">
          {t("missions.retour")}
        </Link>
      </p>
      <h1 className="mt-4 font-titre text-3xl font-semibold break-words">{mission.titre}</h1>
      <OngletsMission id={id} actif="rapport" />
      <p className="mt-6">{t("rapport.intro")}</p>
      {!ouvert && <p className="mt-3 rounded-lg border-2 border-beige-fonce bg-white p-3 font-semibold">{t("audit.lectureSeule")}</p>}

      <div className="mt-8 flex flex-col gap-10">
        {section("redaction", t("rapport.redaction.titre"), <Redaction missionId={id} textes={donnees.redaction} ouvert={ouvert} ia={!!visibilite?.ia_autorisee && iaConfiguree()} />)}
        {section("annexes", t("rapport.annexes.titre"), <Annexes missionId={id} captures={aCocher} ouvert={ouvert} />)}
        {section(
          "verification",
          t("rapport.verification.titre"),
          <ul aria-label={t("rapport.verification.titre")} className="flex flex-col gap-2">
            {verification.map((p) => (
              <li key={p.code} className="flex flex-wrap items-baseline gap-x-3 rounded-lg border border-border bg-white px-4 py-2">
                <strong className={p.ok ? "text-bleu-fonce" : "text-destructive"}>{p.ok ? t("rapport.verification.fait") : t("rapport.verification.aFaire")}</strong>
                <span>{p.code === "figures" ? t("rapport.verification.figures", { max: FIGURES_MAX, nombre: nbFigures }) : t(`rapport.verification.${p.code}`)}</span>
                {p.details && <span className="w-full text-sm">{t("rapport.verification.sansAction", { liste: p.details.join(", ") })}</span>}
              </li>
            ))}
          </ul>,
        )}
        {section(
          "apercu",
          t("rapport.apercu.titre"),
          <>
            <p>{t("rapport.apercu.texte")}</p>
            <p>
              <a href={`/espace/missions/${id}/rapport/apercu`} target="_blank" rel="noopener" className="font-semibold text-bleu-fonce underline underline-offset-4">
                {t("rapport.apercu.lien")}
              </a>
            </p>
          </>,
        )}
        {ouvert && section("generation", t("rapport.generation.titre"), <Generation missionId={id} complet={complet} prochaine={prochaine} />)}
        {section(
          "versions",
          t("rapport.versions.titre"),
          versions.length === 0 ? (
            <p>{t("rapport.versions.aucune")}</p>
          ) : (
            <>
              {!visibilite?.visible_client && <p className="rounded-lg border-2 border-beige-fonce bg-white p-3">{t("rapport.versions.missionInvisible")}</p>}
              {versions.map((v) => (
                <CarteVersion key={v.id} version={v} ouvert={ouvert} peutPublier />
              ))}
            </>
          ),
        )}
      </div>
    </ZoneAnnonce>
  );
}
