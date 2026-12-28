import "server-only";
import { normaliserAdresse, type ErreurAdresse } from "./adresse";
import { couleursDe, policeDe, sourcesCharte, type Charte } from "./charte";
import { etablirConstats, type Constat } from "./constats";
import { contenuDuSite, type ContenuSite } from "./contenu";
import { extraire } from "./extraction";
import { enDataUrl, typeImage, typePolice } from "./fichiers";
import type { Lecture, OptionsLecture } from "./lecture";
import { constatActualisation, sourcesActualisation } from "./actualisation";
import { empreinteDe } from "@/lib/visiteur";
import { constatNom, releverNoms } from "./nom";
import { projeter, type ElementCible } from "./projection";
import { estTypeSite, type TypeSite } from "./types-site";
import { verifierLiens } from "./verification";

export type ResultatDiagnostic =
  | {
      statut: "ok";
      adresse: string;
      analyseLe: string;
      type: TypeSite;
      constats: Constat[];
      projection: ElementCible[];
      contenu: ContenuSite;
      charte: Charte;
    }
  | {
      statut: "erreur";
      message: "adresse_invalide" | "type_invalide" | "introuvable" | "suspendu" | "inaccessible" | "pas_html" | "trop_essais" | "serveur";
      champ?: "adresse" | "type";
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
// Charte : de quoi lire une feuille de style courante, une police latine et un logo, sans alourdir le résultat.
const TAILLE_FEUILLE = 300_000;
const TAILLE_POLICE = 300_000;
const TAILLE_LOGO = 200_000;
const CHARTE_VIDE: Charte = { principale: null, secondaires: [], police: { nom: null, dataUrl: null, generique: "sans-serif" }, logo: null };
const CONTENU_VIDE: ContenuSite = { nom: null, description: null, menu: [], actualites: [], email: null, telephone: null };

/** Textes repris pour l'aperçu ; une panne imprévue les ôte sans faire échouer le diagnostic. */
function contenuSur(html: string, nom: string | null): ContenuSite {
  try {
    return contenuDuSite(html, nom);
  } catch (erreur) {
    console.error("Diagnostic express : textes du site non relevés.", erreur);
    return CONTENU_VIDE;
  }
}

/** Type → adresse → essai permis → lecture de l'accueil → extraction → liens et charte → constats et aperçu. */
export async function diagnostiquer(saisie: string, typeSaisi: string, dep: Dependances): Promise<ResultatDiagnostic> {
  // Avant tout : un type manquant ne coûte pas d'essai au visiteur.
  if (!estTypeSite(typeSaisi)) return { statut: "erreur", message: "type_invalide", champ: "type" };
  try {
    return await analyser(saisie, typeSaisi, dep);
  } catch {
    // Une page inattendue ne doit jamais afficher une erreur brute au visiteur.
    return { statut: "erreur", message: "serveur" };
  }
}

async function analyser(saisie: string, type: TypeSite, dep: Dependances): Promise<ResultatDiagnostic> {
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
  const lireDansLeBudget = (url: URL, methode: "GET" | "HEAD", tailleMax = TAILLE_MAX, brut = false) => {
    const restant = fin - Date.now();
    if (restant <= 0) return Promise.resolve<Lecture>({ ok: false, raison: "delai" });
    return dep.lire(url, {
      delaiMs: Math.min(DELAI_LIEN_MS, restant),
      tailleMax,
      methode,
      hotesAutorises: dep.hotesAutorises,
      ...(brut ? { brut } : {}),
    });
  };
  // Flux d'actualités et plan du site demandés juste avant la vérification des liens ; une page d'erreur n'est pas une source.
  const lireSource = async (url: URL) => {
    const lecture = await lireDansLeBudget(url, "GET");
    return lecture.ok && lecture.statut < 400 ? lecture.corps : null;
  };
  // Charte : feuilles de style (CSS seulement), puis police et logo, vérifiés sur leurs octets. Un échec n'ôte que la partie concernée.
  // Les adresses tirées de la page passent les mêmes règles que celle du visiteur : ports usuels, sans identifiants.
  const sure = (url: URL | null) => {
    if (!url) return null;
    const n = normaliserAdresse(url.href, dep.hotesAutorises);
    return n.ok ? n.url : null;
  };
  const lireCss = async (adresse: URL) => {
    const url = sure(adresse);
    if (!url) return null;
    const l = await lireDansLeBudget(url, "GET", TAILLE_FEUILLE);
    return l.ok && l.statut < 400 && (l.typeContenu === "" || /css/i.test(l.typeContenu)) ? l.corps : null;
  };
  const lireFichier = async <T extends string>(adresse: URL | null, tailleMax: number, typeDe: (o: Buffer) => T | null) => {
    const url = sure(adresse);
    if (!url) return null;
    const l = await lireDansLeBudget(url, "GET", tailleMax, true);
    const type = l.ok && l.statut < 400 && l.donnees ? typeDe(l.donnees) : null;
    return l.ok && l.donnees && type ? enDataUrl(l.donnees, type as Parameters<typeof enDataUrl>[1]) : null;
  };
  const lirePolice = async (fichier: URL | null) => {
    if (fichier?.hostname !== "fonts.googleapis.com") return lireFichier(fichier, TAILLE_POLICE, typePolice);
    // Google Fonts : la feuille donne l'adresse du fichier.
    const css = await lireCss(fichier);
    const adresse = css ? /url\(\s*["']?([^"')]+)/i.exec(css)?.[1] : undefined;
    return adresse && URL.canParse(adresse, fichier) ? lireFichier(new URL(adresse, fichier), TAILLE_POLICE, typePolice) : null;
  };
  const lireCharte = async (): Promise<Charte> => {
    try {
      const sources = sourcesCharte(accueil.corps, accueil.urlFinale);
      // Le logo ne dépend pas des feuilles : il est lu pendant qu'elles arrivent.
      const logo = lireFichier(sources.logo, TAILLE_LOGO, typeImage).catch(() => null);
      const feuilles = (await Promise.all(sources.feuilles.map(lireCss))).filter((f): f is string => f !== null);
      const css = [sources.css, ...feuilles];
      const police = policeDe(css, accueil.urlFinale);
      const [dataUrl, logoLu] = await Promise.all([lirePolice(police.fichier), logo]);
      return { ...couleursDe(css, sources.couleurTheme), police: { nom: police.nom, dataUrl, generique: police.generique }, logo: logoLu };
    } catch (erreur) {
      // Une panne imprévue n'ôte que la charte : le diagnostic aboutit quand même.
      console.error("Diagnostic express : charte non relevée.", erreur);
      return CHARTE_VIDE;
    }
  };
  const [[flux, plan], verifies, charte] = await Promise.all([
    Promise.all(sourcesActualisation(accueil.corps, accueil.urlFinale).map(lireSource)),
    verifierLiens([...reseaux, ...internes], lireDansLeBudget, { max: LIENS_MAX }),
    lireCharte(),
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
  const nom = constatNom(releverNoms(accueil.corps));
  constats.splice(apresDomaine, 0, nom);
  // Rangé avant le poids et le temps de réponse, avec les constats sur le contenu.
  const rang = constats.findIndex((c) => c.aspect === "poids" || c.aspect === "temps");
  constats.splice(rang === -1 ? constats.length : rang, 0, constatActualisation({ flux, plan, maintenant }));

  return {
    statut: "ok",
    adresse: adresse.url.href,
    analyseLe: maintenant.toISOString(),
    type,
    constats,
    projection: projeter({ html: accueil.corps, base: accueil.urlFinale, constats, maintenant, type }),
    contenu: contenuSur(accueil.corps, typeof nom.valeurs?.nom === "string" ? nom.valeurs.nom : null),
    charte,
  };
}
