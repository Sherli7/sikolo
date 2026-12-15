import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Introuvable } from "@/components/espace/introuvable";
import { OngletsMission } from "@/components/espace/onglets-mission";
import { LOCALE } from "@/i18n/request";
import { DUREE_URL_SIGNEE, NIVEAUX, type Niveau } from "@/lib/audit/constantes";
import {
  regrouperParNiveau,
  type Critere,
  type ObservationListee,
} from "@/lib/audit/grille";
import { estUuid } from "@/lib/espace/format";
import { exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import type { CaptureAffichee } from "./captures";
import { ZoneAnnonce } from "@/components/espace/annonce";
import { CarteObservation } from "./carte-observation";
import { AjoutObservation } from "./formulaire-observation";

type LigneObservation = Omit<ObservationListee, "pieces"> & {
  pieces_jointes: {
    id: string;
    chemin_stockage: string;
    legende: string;
    capture_le: string;
    created_at: string;
  }[];
};

export default async function AuditMission({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await exigerMembre();
  const { id } = await params;
  if (!estUuid(id)) return <Introuvable />;

  const supabase = await clientServeur();
  const { data: mission } = await supabase
    .from("missions")
    .select("id, titre, etat")
    .eq("id", id)
    .maybeSingle();
  if (!mission) return <Introuvable />;

  const [{ data: criteres }, { data: lignes }] = await Promise.all([
    supabase
      .from("criteres_audit")
      .select("id, niveau, code, libelle, aide, ordre, actif")
      .order("niveau")
      .order("ordre"),
    supabase
      .from("observations")
      .select(
        "id, niveau, critere_id, observe_le, nature, support, constat, created_at, pieces_jointes(id, chemin_stockage, legende, capture_le, created_at)",
      )
      .eq("mission_id", id),
  ]);

  const observations: ObservationListee[] = (
    (lignes ?? []) as LigneObservation[]
  ).map(({ pieces_jointes, ...o }) => ({
    ...o,
    pieces: [...pieces_jointes].sort((x, y) =>
      x.created_at.localeCompare(y.created_at),
    ),
  }));
  const chemins = observations.flatMap((o) =>
    o.pieces.map((p) => p.chemin_stockage),
  );
  const urls = new Map<string, string>();
  if (chemins.length) {
    const { data } = await supabase.storage
      .from("audit")
      .createSignedUrls(chemins, DUREE_URL_SIGNEE);
    for (const u of data ?? [])
      if (u.path && u.signedUrl) urls.set(u.path, u.signedUrl);
  }
  const captures = (o: ObservationListee): CaptureAffichee[] =>
    o.pieces.map((p) => ({
      id: p.id,
      url: urls.get(p.chemin_stockage) ?? null,
      legende: p.legende,
      capture_le: p.capture_le,
    }));

  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  const ouvert = mission.etat === "en_cours";
  const groupes = regrouperParNiveau(
    (criteres ?? []) as Critere[],
    observations,
  );

  // Reclassement : les critères actifs du niveau, plus le critère actuel s'il a été retiré de la grille.
  const criteresDe = (o: ObservationListee) =>
    ((criteres ?? []) as Critere[])
      .filter(
        (c) => c.niveau === o.niveau && (c.actif || c.id === o.critere_id),
      )
      .map((c) => ({ id: c.id, libelle: c.libelle }));

  const cartes = (liste: ObservationListee[]) =>
    liste.length > 0 && (
      <div className="mt-3 flex flex-col gap-3">
        {liste.map((o) => (
          <CarteObservation
            key={o.id}
            missionId={id}
            observation={o}
            captures={captures(o)}
            criteres={criteresDe(o)}
            ouvert={ouvert}
          />
        ))}
      </div>
    );

  const blocNiveau = (niveau: Niveau) => {
    const g = groupes[niveau];
    const titreHors = `hors-grille-${niveau}`;
    return (
      <section
        key={niveau}
        aria-labelledby={`niveau-${niveau}`}
        className="flex flex-col gap-4"
      >
        <div>
          <h2
            id={`niveau-${niveau}`}
            className="font-titre text-2xl font-semibold"
          >
            {t(`audit.niveaux.${niveau}.titre`)}
          </h2>
          <p className="mt-1">{t(`audit.niveaux.${niveau}.question`)}</p>
        </div>
        {g.criteres.map(({ critere, observations: liste }) => {
          const titre = `critere-${critere.id}`;
          return (
            <section
              key={critere.id}
              aria-labelledby={titre}
              className="rounded-lg border border-border bg-white/60 p-4"
            >
              <h3 id={titre} className="text-lg font-semibold">
                {critere.libelle}
              </h3>
              {!critere.actif && (
                <p className="text-sm">{t("audit.critereRetire")}</p>
              )}
              {critere.aide && (
                <details className="mt-1">
                  <summary className="cursor-pointer text-sm text-bleu-fonce underline">
                    {t("audit.aide")}
                  </summary>
                  <p className="mt-1 text-sm">{critere.aide}</p>
                </details>
              )}
              <p className="mt-1 text-sm text-muted-foreground">
                {t("audit.nombre", { n: liste.length })}
              </p>
              {cartes(liste)}
              {ouvert && critere.actif && (
                <AjoutObservation
                  missionId={id}
                  niveau={niveau}
                  critereId={critere.id}
                  prefixe={`ajout-${critere.id}-`}
                />
              )}
            </section>
          );
        })}
        {(ouvert || g.horsGrille.length > 0) && (
          <section
            aria-labelledby={titreHors}
            className="rounded-lg border border-dashed border-border p-4"
          >
            <h3 id={titreHors} className="text-lg font-semibold">
              {t("audit.horsGrille")}
            </h3>
            <p className="text-sm">{t("audit.horsGrilleAide")}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("audit.nombre", { n: g.horsGrille.length })}
            </p>
            {cartes(g.horsGrille)}
            {ouvert && (
              <AjoutObservation
                missionId={id}
                niveau={niveau}
                critereId={null}
                prefixe={`ajout-hors-${niveau}-`}
              />
            )}
          </section>
        )}
      </section>
    );
  };

  return (
    <>
      <p>
        <Link
          href="/espace/missions"
          className="font-semibold text-bleu-fonce underline"
        >
          {t("missions.retour")}
        </Link>
      </p>
      <h1 className="mt-4 font-titre text-3xl font-semibold break-words">
        {mission.titre}
      </h1>
      <OngletsMission id={id} actif="audit" />
      <p className="mt-6">{t("audit.intro")}</p>
      {!ouvert && (
        <p className="mt-3 rounded-lg border-2 border-beige-fonce bg-white p-3 font-semibold">
          {t("audit.lectureSeule")}
        </p>
      )}
      <ZoneAnnonce>
        <div className="mt-8 flex flex-col gap-12">
          {NIVEAUX.map(blocNiveau)}
        </div>
      </ZoneAnnonce>
    </>
  );
}
