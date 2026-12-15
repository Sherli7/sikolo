import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import { formaterDate, formaterDateHeure } from "@/lib/espace/format";
import { nomsDesProfils } from "@/lib/espace/profils";
import { clientServeur } from "@/lib/supabase/serveur";

export type PorteeJournal = {
  type: "demande" | "institution" | "mission" | "admin";
  id?: string;
};

type Ligne = {
  id: number;
  acteur_id: string | null;
  entite: string;
  action: string;
  details: Record<string, unknown>;
  created_at: string;
};

const STATUTS = new Set([
  "nouvelle",
  "en_qualification",
  "convertie",
  "sans_suite",
]);
const ROLES = new Set(["admin", "consultant", "client"]);

/** Journal d'activité d'une portée : qui a fait quoi et quand, en phrases. Le journal ne contient aucune donnée personnelle. */
export async function Journal({ portee }: { portee: PorteeJournal }) {
  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  const supabase = await clientServeur();
  let requete = supabase
    .from("journal_activite")
    .select("id, acteur_id, entite, action, details, created_at")
    .eq("portee", portee.type)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(200);
  if (portee.id) requete = requete.eq("portee_id", portee.id);
  const { data } = await requete;
  const lignes = (data ?? []) as Ligne[];

  const idsCites = lignes.flatMap((l) =>
    l.action === "assignation" || l.action === "changement_consultant"
      ? [l.details.apres as string | null]
      : [],
  );
  const noms = await nomsDesProfils(supabase, [
    ...lignes.map((l) => l.acteur_id),
    ...idsCites,
  ]);

  const valeur = (v: unknown): string => {
    const s = String(v ?? "");
    if (STATUTS.has(s)) return t(`statuts.${s}`);
    if (ROLES.has(s)) return t(`roles.${s === "client" ? "consultant" : s}`);
    return s;
  };

  const champs = (liste: unknown): string =>
    (Array.isArray(liste) ? liste : [])
      .map((c: string) =>
        t.has(`journal.champs.${c}`) ? t(`journal.champs.${c}`) : c,
      )
      .join(", ");

  const etape = (n: unknown): string =>
    t.has(`parcours.etapes.${String(n)}`)
      ? t(`parcours.etapes.${String(n)}`)
      : String(n);
  const jour = (d: unknown): string =>
    typeof d === "string" && d
      ? formaterDate(d)
      : t("journal.actions.dateVide");

  const phrase = (l: Ligne): string => {
    const a = (cle: string, valeurs?: Record<string, string>) =>
      t(`journal.actions.${cle}`, valeurs);
    // Audit : l'action et le niveau seulement (jamais le constat ni la légende).
    if (l.entite === "observation" || l.entite === "capture") {
      const cle = l.entite === "capture" ? l.action : `${l.action}_observation`;
      if (t.has(`journal.actions.${cle}`))
        return a(cle, { niveau: String(l.details.niveau ?? "—") });
    }
    if (
      l.entite === "recommandation" &&
      t.has(`journal.actions.${l.action}_recommandation`)
    )
      return a(`${l.action}_recommandation`);
    if (l.entite === "action" && t.has(`journal.actions.${l.action}_action`))
      return a(`${l.action}_action`);
    if (
      (l.entite === "rapport" ||
        l.entite === "envoi" ||
        l.entite === "mise_a_disposition") &&
      t.has(`journal.actions.${l.action}_${l.entite}`)
    ) {
      return a(`${l.action}_${l.entite}`, {
        version: String(l.details.version ?? "—"),
      });
    }
    switch (l.action) {
      case "changement_statut":
      case "changement_role":
        return a(l.action, {
          avant: valeur(l.details.avant),
          apres: valeur(l.details.apres),
        });
      case "assignation":
        return l.details.apres
          ? a("assignation", {
              apres: noms.get(l.details.apres as string) ?? "—",
            })
          : a("desassignation");
      case "creation":
        if (l.entite === "mission")
          return a("creation_mission", { etape: etape(l.details.etape) });
        return l.entite === "institution"
          ? a("creation_institution")
          : l.entite === "contact"
            ? a("creation_contact")
            : a("creation");
      case "modification": {
        const cle =
          l.entite === "contact"
            ? "modification_contact"
            : l.entite === "mission"
              ? "modification_mission"
              : "modification";
        return a(cle, { champs: champs(l.details.champs) });
      }
      case "changement_etape":
        return a("changement_etape", {
          avant: etape(l.details.avant),
          apres: etape(l.details.apres),
        });
      case "changement_consultant":
        return l.details.apres
          ? a("changement_consultant", {
              apres: noms.get(l.details.apres as string) ?? "—",
            })
          : a("retrait_consultant");
      case "changement_dates":
        return a("changement_dates", {
          debut: jour(l.details.date_debut),
          fin: jour(l.details.date_fin),
        });
      case "cloture": {
        const etat = t(
          `etatsMission.${l.details.etat === "abandonnee" ? "abandonnee" : "terminee"}`,
        ).toLowerCase();
        return l.details.motif
          ? a("cloture_motif", { etat, motif: String(l.details.motif) })
          : a("cloture", { etat });
      }
      case "reouverture":
        return a("reouverture");
      case "affichage_tarifs":
        return a(
          l.details.apres ? "affichage_tarifs_on" : "affichage_tarifs_off",
        );
      case "modification_coordonnees":
        return a("modification_coordonnees", {
          champs: champs(l.details.champs),
        });
      case "modification_tarif":
      case "ajout_prestation":
      case "suppression_prestation":
      case "ajout_reseau":
      case "modification_reseau":
      case "suppression_reseau": {
        const formule = l.details.formule ? String(l.details.formule) : "";
        const cible =
          formule && t.has(`journal.formules.${formule}`)
            ? t(`journal.formules.${formule}`)
            : String(l.details.prestation ?? l.details.plateforme ?? "");
        return a(l.action, { cible });
      }
      case "suppression":
        return a(
          l.entite === "contact" ? "suppression_contact" : "suppression",
        );
      case "visibilite_client":
        return a(
          l.details.visible ? "visibilite_client_oui" : "visibilite_client_non",
        );
      case "ia_autorisee":
        return a(l.details.autorisee ? "ia_autorisee_oui" : "ia_autorisee_non");
      case "premier_jet":
        return a("premier_jet", {
          champ: t(
            `journal.champsIa.${l.details.champ === "conclusion" ? "conclusion" : "synthese"}`,
          ),
        });
      case "invitation": {
        const role = String(l.details.role ?? "");
        return a("invitation", {
          role: t.has(`roles.${role}`) ? t(`roles.${role}`) : "—",
        });
      }
      case "conversion":
      case "creation_note":
      case "modification_note":
      case "desactivation":
      case "reactivation":
        return a(l.action);
      default:
        return a("inconnue", { action: l.action });
    }
  };

  const acteur = (l: Ligne): string => {
    if (l.acteur_id) return noms.get(l.acteur_id) ?? "—";
    return l.entite === "demande" && l.action === "creation"
      ? t("journal.formulaireSite")
      : t("journal.systeme");
  };

  return (
    <section aria-labelledby="titre-journal" className="mt-10">
      <h2 id="titre-journal" className="text-xl font-semibold">
        {t("journal.titre")}
      </h2>
      {lignes.length === 0 ? (
        <p className="mt-3">{t("journal.aucun")}</p>
      ) : (
        <ol
          aria-label={t("journal.liste")}
          className="mt-4 flex flex-col gap-2 border-l-2 border-border pl-4"
        >
          {lignes.map((l) => (
            <li key={l.id}>
              <span className="font-medium">{phrase(l)}</span>
              <span className="block text-sm text-muted-foreground">
                {acteur(l)},{" "}
                <time dateTime={l.created_at}>
                  {formaterDateHeure(l.created_at)}
                </time>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
