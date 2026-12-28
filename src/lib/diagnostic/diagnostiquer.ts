import "server-only";
import { normaliserAdresse, type ErreurAdresse } from "./adresse";
import { etablirConstats, type Constat } from "./constats";
import { extraire } from "./extraction";
import type { Lecture, OptionsLecture } from "./lecture";
import { constatActualisation, sourcesActualisation } from "./actualisation";
import { empreinteDe } from "@/lib/visiteur";
import { constatNom, releverNoms } from "./nom";
import { projeter, type ElementCible } from "./projection";
import { verifierLiens } from "./verification";

export type ResultatDiagnostic =
  | { statut: "ok"; adresse: string; analyseLe: string; constats: Constat[]; projection: ElementCible[] }
  | {
      statut: "erreur";
      message: "adresse_invalide" | "introuvable" | "suspendu" | "inaccessible" | "pas_html" | "trop_essais" | "serveur";
      champ?: "adresse";
      detail?: ErreurAdresse;
    };

export type Dependances = {
  ip: string;
  sel: string;
  hotesAutorises: string[];
  permis: (empreinte: string) => Promise<boolean | null>;
  lire: (url: URL, options: OptionsLecture) => Promise<Lecture>;
  maintenant?: () => Date;
};

// Des sites d'universités actifs mettent 5 à 7 secondes à répondre : plus court, ils sortiraient « non vérifiés » à tort.
const BUDGET_TOTAL_MS = 20_000;
const DELAI_ACCUEIL_MS = 12_000;
const DELAI_LIEN_MS = 6_000;
const TAILLE_MAX = 2_000_000;
const LIENS_MAX = 20;

/** Adresse → essai permis → lecture de l'accueil → extraction → liens vérifiés → constats. */
export async function diagnostiquer(saisie: string, dep: Dependances): Promise<ResultatDiagnostic> {
  try {
    return await analyser(saisie, dep);
  } catch {
    // Une page inattendue ne doit jamais afficher une erreur brute au visiteur.
    return { statut: "erreur", message: "serveur" };
  }
}

async function analyser(saisie: string, dep: Dependances): Promise<ResultatDiagnostic> {
  const adresse = normaliserAdresse(saisie, dep.hotesAutorises);
  if (!adresse.ok) return { statut: "erreur", message: "adresse_invalide", champ: "adresse", detail: adresse.erreur };

  const permis = await dep.permis(empreinteDe(dep.ip, dep.sel));
  if (permis === false) return { statut: "erreur", message: "trop_essais" };
  if (permis === null) return { statut: "erreur", message: "serveur" };

  const fin = Date.now() + BUDGET_TOTAL_MS;
  const lireAccueil = () =>
    dep.lire(adresse.url, { delaiMs: Math.min(DELAI_ACCUEIL_MS, fin - Date.now()), tailleMax: TAILLE_MAX, hotesAutorises: dep.hotesAutorises });
  let accueil = await lireAccueil();
  // Un DNS lent garde souvent la réponse en mémoire : le deuxième essai aboutit là où le premier a expiré.
  if (!accueil.ok && accueil.raison === "dns_delai") accueil = await lireAccueil();
  if (!accueil.ok && (accueil.raison === "dns" || accueil.raison === "dns_delai")) return { statut: "erreur", message: "introuvable" };
  if (!accueil.ok) return { statut: "erreur", message: "inaccessible" };
  const estHtml = /text\/html|application\/xhtml\+xml/i.test(accueil.typeContenu);
  const extraits = estHtml ? extraire(accueil.corps, accueil.urlFinale) : null;
  // Avant le statut : une page de maintenance répond souvent 503, une page suspendue 403.
  if (extraits?.enAttente) return { statut: "erreur", message: "suspendu" };
  if (accueil.statut >= 400) return { statut: "erreur", message: "inaccessible" };
  if (!extraits) return { statut: "erreur", message: "pas_html" };

  const reseaux = extraits.reseaux.filter((r) => !r.vide).map((r) => r.href);
  const internes = extraits.liensInternes.map((u) => u.href);
  const lireDansLeBudget = (url: URL, methode: "GET" | "HEAD") => {
    const restant = fin - Date.now();
    if (restant <= 0) return Promise.resolve<Lecture>({ ok: false, raison: "delai" });
    return dep.lire(url, { delaiMs: Math.min(DELAI_LIEN_MS, restant), tailleMax: TAILLE_MAX, methode, hotesAutorises: dep.hotesAutorises });
  };
  // Flux d'actualités et plan du site demandés juste avant la vérification des liens ; une page d'erreur n'est pas une source.
  const lireSource = async (url: URL) => {
    const lecture = await lireDansLeBudget(url, "GET");
    return lecture.ok && lecture.statut < 400 ? lecture.corps : null;
  };
  const [[flux, plan], verifies] = await Promise.all([
    Promise.all(sourcesActualisation(accueil.corps, accueil.urlFinale).map(lireSource)),
    verifierLiens([...reseaux, ...internes], lireDansLeBudget, { max: LIENS_MAX }),
  ]);
  const etatDe = (url: string) => verifies.find((v) => v.url === url) ?? { url, etat: "delai" as const };
  const maintenant = dep.maintenant?.() ?? new Date();
  const constats = etablirConstats({
    urlSaisie: adresse.url,
    lecture: accueil,
    extraits,
    reseaux: reseaux.map(etatDe),
    internes: internes.map(etatDe),
  });
  // Le nom de l'institution suit le nom de domaine : deux faits d'identité.
  const apresDomaine = constats.findLastIndex((c) => c.aspect === "domaine") + 1;
  constats.splice(apresDomaine, 0, constatNom(releverNoms(accueil.corps)));
  // Rangé avant le poids et le temps de réponse, avec les constats sur le contenu.
  const rang = constats.findIndex((c) => c.aspect === "poids" || c.aspect === "temps");
  constats.splice(rang === -1 ? constats.length : rang, 0, constatActualisation({ flux, plan, maintenant }));

  return {
    statut: "ok",
    adresse: adresse.url.href,
    analyseLe: maintenant.toISOString(),
    constats,
    projection: projeter({ html: accueil.corps, base: accueil.urlFinale, constats, maintenant, type: "enseignement" }),
  };
}
