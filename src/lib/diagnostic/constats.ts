import { TEXTE_MINIMUM, type Extraits, type Plateforme } from "./extraction";
import type { Lecture } from "./lecture";
import type { LienVerifie } from "./verification";

export type Appreciation = "appui" | "limite" | "a_noter" | "non_verifie";
export type Aspect =
  | "connexion" | "domaine" | "nom" | "moteurs" | "langue" | "telephone" | "images" | "coordonnees" | "reseaux" | "liens" | "actualisation" | "poids" | "temps";
export type Critere =
  | "coherence_standards" | "coherence" | "qualite_contenu" | "lisibilite" | "lisibilite_exploitabilite"
  | "guidage" | "coherence_erreurs" | "gestion_erreurs" | "fonctionnement_technique" | "aucun";

/** Un fait observé par la machine. `cle` désigne son texte dans `diagnostic.constats` ; les listes de `valeurs` sont des codes séparés par des virgules. */
export type Constat = { aspect: Aspect; cle: string; appreciation: Appreciation; critere: Critere; valeurs?: Record<string, string | number> };

export type EntreeConstats = {
  urlSaisie: URL;
  lecture: Lecture & { ok: true };
  extraits: Extraits;
  reseaux: LienVerifie[];
  internes: LienVerifie[];
};

const POIDS_MAX_KO = 500;
/** Titres passe-partout, qui ne nomment pas l'institution. */
export const TITRES_GENERIQUES = /^(accueil|home|homepage|page d['’]accueil|bienvenue|welcome|index|untitled|document|sans titre)$/i;

const CRITERES: Record<Aspect, Critere> = {
  connexion: "coherence_standards",
  domaine: "coherence",
  nom: "coherence",
  moteurs: "qualite_contenu",
  langue: "coherence_standards",
  telephone: "lisibilite",
  images: "lisibilite_exploitabilite",
  coordonnees: "guidage",
  reseaux: "coherence_erreurs",
  liens: "gestion_erreurs",
  actualisation: "qualite_contenu",
  poids: "fonctionnement_technique",
  temps: "aucun",
};

const memeSite = (a: URL, b: URL) => a.hostname.replace(/^www\./, "") === b.hostname.replace(/^www\./, "");
const plateformes = (liste: Plateforme[]) => [...new Set(liste)].join(",");

/** Traduit ce que la machine a relevé en constats de la grille : appui, limite, à noter ou non vérifié, jamais inventé. */
export function etablirConstats({ urlSaisie, lecture, extraits: e, reseaux, internes }: EntreeConstats): Constat[] {
  const constats: Constat[] = [];
  const ajouter = (aspect: Aspect, cle: string, appreciation: Appreciation, valeurs?: Constat["valeurs"]) =>
    constats.push({ aspect, cle, appreciation, critere: CRITERES[aspect], ...(valeurs ? { valeurs } : {}) });

  ajouter("connexion", lecture.urlFinale.protocol === "https:" ? "connexion.https" : "connexion.http", lecture.urlFinale.protocol === "https:" ? "appui" : "limite");

  if (memeSite(urlSaisie, lecture.urlFinale)) ajouter("domaine", "domaine.meme", "appui");
  else ajouter("domaine", "domaine.redirige", "a_noter", { domaine: lecture.urlFinale.hostname });

  if (!e.titre) ajouter("moteurs", "moteurs.sans_titre", "limite");
  else if (TITRES_GENERIQUES.test(e.titre)) ajouter("moteurs", "moteurs.titre_generique", "limite", { titre: e.titre });
  if (!e.description) ajouter("moteurs", "moteurs.sans_description", "limite");
  if (e.titre && !TITRES_GENERIQUES.test(e.titre) && e.description) ajouter("moteurs", "moteurs.complet", "appui");

  if (e.langue) ajouter("langue", "langue.declaree", "appui", { langue: e.langue });
  else ajouter("langue", "langue.absente", "limite");
  if (e.versionsLinguistiques < 2) ajouter("langue", "langue.une_seule", "a_noter");

  ajouter("telephone", e.viewport ? "telephone.adapte" : "telephone.non_adapte", e.viewport ? "appui" : "limite");

  if (e.texteVisible < TEXTE_MINIMUM) {
    // Presque pas de texte, ou contenu affiché par JavaScript : ce qui dépend du contenu n'a pas pu être vu.
    for (const aspect of ["images", "coordonnees", "reseaux", "liens"] as const) ajouter(aspect, "contenu_javascript", "non_verifie");
  } else {
    if (e.images.total === 0) ajouter("images", "images.aucune", "a_noter");
    else if (e.images.sansTexte === 0 && e.images.vides === 0) ajouter("images", "images.decrites", "appui", { total: e.images.total });
    else {
      if (e.images.sansTexte > 0) ajouter("images", "images.sans_texte", "limite", { sansTexte: e.images.sansTexte, total: e.images.total });
      if (e.images.vides > 0) {
        const decrites = e.images.total - e.images.sansTexte - e.images.vides;
        ajouter("images", "images.alt_vide", "a_noter", { vides: e.images.vides, total: e.images.total, decrites });
      }
    }

    const moyens = (["email", "telephone", "page"] as const).filter((m) => e.contact[m]);
    if (moyens.length > 0) ajouter("coordonnees", "coordonnees.trouvees", "appui", { moyens: moyens.join(",") });
    else ajouter("coordonnees", "coordonnees.absentes", "limite");

    if (e.reseaux.length === 0) ajouter("reseaux", "reseaux.aucun", "a_noter");
    const etatDe = (href: string) => reseaux.find((r) => r.url === href)?.etat ?? "delai";
    const parEtat = (filtre: (href: string, vide: boolean) => boolean) => plateformes(e.reseaux.filter((r) => filtre(r.href, r.vide)).map((r) => r.plateforme));
    const vides = parEtat((_, vide) => vide);
    const casses = parEtat((href, vide) => !vide && etatDe(href) === "casse");
    const refuses = parEtat((href, vide) => !vide && ["refuse", "delai"].includes(etatDe(href)));
    const valides = parEtat((href, vide) => !vide && etatDe(href) === "ok");
    // Une icône vide et un autre lien valide vers le même réseau : deux liens différents, à nommer comme tels.
    const doublons = plateformes(e.reseaux.filter((r) => r.vide && e.reseaux.some((x) => !x.vide && x.plateforme === r.plateforme)).map((r) => r.plateforme));
    if (vides && doublons) ajouter("reseaux", "reseaux.vides_en_double", "limite", { plateformes: vides, doublons });
    else if (vides) ajouter("reseaux", "reseaux.vides", "limite", { plateformes: vides });
    if (casses) ajouter("reseaux", "reseaux.casses", "limite", { plateformes: casses });
    if (refuses) ajouter("reseaux", "reseaux.refuses", "non_verifie", { plateformes: refuses });
    if (valides) ajouter("reseaux", "reseaux.valides", "appui", { plateformes: valides });

    if (internes.length === 0) ajouter("liens", "liens.aucun", "a_noter");
    const casse = internes.filter((l) => l.etat === "casse");
    const nonVerifies = internes.filter((l) => l.etat === "refuse" || l.etat === "delai");
    const ok = internes.filter((l) => l.etat === "ok");
    if (casse.length > 0) {
      ajouter("liens", "liens.casses", "limite", { n: casse.length, adresses: casse.map((l) => new URL(l.url).pathname).join(", ") });
    } else if (ok.length > 0) {
      ajouter("liens", "liens.aucun_casse", "appui", { n: ok.length });
    }
    if (nonVerifies.length > 0) ajouter("liens", "liens.non_verifies", "non_verifie", { n: nonVerifies.length });
  }

  const ko = Math.max(1, Math.round(lecture.octets / 1024));
  ajouter("poids", ko <= POIDS_MAX_KO ? "poids.leger" : "poids.lourd", ko <= POIDS_MAX_KO ? "appui" : "limite", { ko });
  ajouter("temps", "temps.mesure", "a_noter", { ms: lecture.dureeMs });
  return constats;
}
