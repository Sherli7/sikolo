/** Types de site proposés au visiteur : chacun a son plan cible (conception du 28 décembre 2026, validée). */
export const TYPES_SITE = ["enseignement", "public", "entreprise", "association", "plateforme"] as const;
export type TypeSite = (typeof TYPES_SITE)[number];

export function estTypeSite(v: unknown): v is TypeSite {
  return typeof v === "string" && (TYPES_SITE as readonly string[]).includes(v);
}

/**
 * Élément attendu repéré par mots-clés (texte sans accents, en minuscules) dans les liens et les titres de la page.
 * `domaines` : par exception, le domaine d'un lien externe suffit (boutiques d'applications).
 */
export type Repere = { cle: string; mots: RegExp; exclus?: RegExp; domaines?: string[] };

/** Éléments propres à chaque type, pour « Que peut m'offrir ce site ? » et « Services et ouverture » (avant les réseaux sociaux). */
export const PLANS: Record<TypeSite, { offre: Repere[]; ouverture: Repere[] }> = {
  enseignement: {
    offre: [
      { cle: "presentation", mots: /presentation|a propos|about|mot du (recteur|directeur|president)|historique|qui sommes[- ]nous/ },
      // Élargis aux structures qui ne sont pas des universités (programmes de formation, centres) : pôles, filiales, antennes.
      { cle: "composantes", mots: /\bfacultes?\b|\becoles?\b|\binstituts?\b|departements?|etablissements|composantes|\bpoles?\b|antennes?|faculties|schools/ },
      { cle: "formations", mots: /\bformations?\b|filieres?|\bprogrammes?\b|\bcycles?\b|\blicences?\b|\bmasters?\b|diplomes?|\bprograms?\b|\bcourses\b/ },
    ],
    ouverture: [
      { cle: "international", mots: /international|cooperation|partenariats?|partenaires (etrangers|internationaux)|mobilite|\benglish\b/ },
      { cle: "debouches", mots: /orientation|debouches?|insertion|carrieres?|\bemplois?\b(?!\s+du\s+temps)|\bstages?\b|alumni|careers?/ },
      {
        cle: "vie_etudiante",
        mots: /vie[- ]etudiante|vie[- ](de|sur le)[- ]campus|associations? (etudiantes?|des etudiants)|logement|restauration|\bauditeurs?\b|\bapprenants?\b|\bparticipants?\b|\bstagiaires?\b|student life/,
      },
      // « Inscription à la newsletter » n'est pas une inscription en ligne.
      { cle: "inscription", mots: /inscriptions?|candidatures?|admissions?|concours|\bapply\b/, exclus: /newsletter|lettre d.information|infolettre/ },
      // Pas « médiathèque » : sur les sites relevés, c'est une galerie de photos et de vidéos. Un catalogue de formations n'est pas une bibliothèque.
      { cle: "bibliotheque", mots: /bibliotheque|catalogue|library/, exclus: /catalogue des (formations|programmes|cours)/ },
    ],
  },
  public: {
    offre: [
      { cle: "missions", mots: /\bmissions?\b|attributions|organigramme|mot du (ministre|directeur|maire|president|gouverneur|prefet)|presentation|a propos/ },
      { cle: "services", mots: /demarches?|\bservices?\b|procedures?|formalites?/ },
      { cle: "documents", mots: /\btextes\b|\blois?\b|decrets?|arretes?|formulaires?|telechargements?|documentation/ },
    ],
    ouverture: [
      { cle: "demarches_en_ligne", mots: /en ligne|e-services?|teleservices?|rendez[- ]vous/ },
      { cle: "accueil_public", mots: /horaires?|accueil du public|nous rencontrer|nous trouver/ },
      { cle: "appels_offres", mots: /appels? d.offres?|marches publics|recrutements?|concours/ },
    ],
  },
  entreprise: {
    offre: [
      { cle: "presentation", mots: /a propos|qui sommes[- ]nous|notre histoire|notre equipe|presentation|about/ },
      { cle: "produits", mots: /produits?|\bservices?\b|solutions?|nos offres|boutique/ },
      { cle: "prix", mots: /tarifs?|\bprix\b|\bdevis\b|pricing/ },
    ],
    ouverture: [
      { cle: "commande", mots: /commander|panier|demander un devis|devis en ligne|acheter/ },
      { cle: "references", mots: /references?|nos clients|temoignages?|\bavis\b/ },
      { cle: "recrutement", mots: /recrutements?|carrieres?|offres d.emploi|rejoignez[- ]nous|careers?/ },
    ],
  },
  association: {
    offre: [
      { cle: "mission", mots: /qui sommes[- ]nous|notre mission|nos valeurs|a propos|presentation|about/ },
      { cle: "actions", mots: /\bactions?\b|projets?|\bprogrammes?\b|nos realisations/ },
      { cle: "rapports", mots: /rapports?|rapport annuel|bilans?|impact/ },
    ],
    ouverture: [
      { cle: "don", mots: /faire un don|\bdons?\b|soutenir|donate/ },
      { cle: "adhesion", mots: /adherer|adhesion|devenir membre|benevol|s.engager/ },
      { cle: "partenaires", mots: /partenaires?|ils nous soutiennent/ },
    ],
  },
  plateforme: {
    offre: [
      { cle: "fonctionnement", mots: /comment ca marche|fonctionnement|a propos|decouvrir/ },
      { cle: "annonces", mots: /annonces?|catalogue|\boffres?\b|explorer|parcourir/ },
      {
        cle: "application",
        mots: /telecharger l.application|application mobile|app store|google play/,
        domaines: ["play.google.com", "apps.apple.com"],
      },
    ],
    ouverture: [
      { cle: "compte", mots: /inscription|connexion|creer un compte|se connecter/, exclus: /newsletter|lettre d.information|infolettre/ },
      { cle: "publier", mots: /publier|deposer|\bproposer\b|vendre/ },
      { cle: "aide", mots: /\baide\b|\bfaq\b|questions frequentes|assistance/ },
      { cle: "conditions", mots: /conditions (generales )?d.utilisation|\bcgu\b|confidentialite/ },
    ],
  },
};
