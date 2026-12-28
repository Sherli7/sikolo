# Diagnostic express d'un site — conception

Date : 2026-12-09 · Branche : `diagnostic-express` (depuis `main`) · Statut : à valider par l'utilisatrice

> Depuis le 28 décembre 2026, le diagnostic sert tout type de site et le « plan cible annoté » est remplacé par un aperçu aux couleurs du site : voir [2026-12-28-apercu-par-type-design.md](2026-12-28-apercu-par-type-design.md).

## Intention

Un visiteur du site public (par exemple la personne chargée de la communication d'une université) colle l'adresse du site de son institution et obtient **immédiatement, à l'écran**, un premier diagnostic. Le but (supposition, non dit par l'utilisatrice) : montrer en quelques secondes ce que SIKOLO sait voir, et amener le visiteur à demander un vrai diagnostic.

Décidé avec l'utilisatrice :
- public visé : visiteur du site public ;
- résultat immédiat à l'écran (pas d'envoi différé relu par l'agence) ;
- approche A : notre serveur lit la page, sans navigateur et sans service extérieur.

## Objectifs

- Un formulaire d'une seule question (« Adresse du site ») et un résultat en moins de 15 s.
- Des constats tirés de la grille d'analyse du site web institutionnel (tableau 1 du chapitre 2) : pour chaque aspect, le **constat**, son **appréciation** et le **critère de référence**.
- Quatre appréciations : **Appui** ; **Limite** ; **À noter** (vu, sans jugement : redirection vers un autre domaine, aucun lien vers un réseau social, aucune image, une seule langue…) ; **Non vérifié** (nous n'avons pas pu voir : délai, refus, contenu chargé par JavaScript), toujours avec la raison.
- Le mot « nature » n'est pas employé : sur la page « Notre méthode », il désigne déjà le fait observé, la déclaration, la prescription ou la perception. La page précise que tous les constats du diagnostic express sont des **faits observés** par la machine.
- Une liste claire de ce que le diagnostic automatique **ne couvre pas** (ce qui demande un regard humain).
- Un appel « Demander un diagnostic » qui ouvre le formulaire de contact avec le pôle audit présélectionné et l'adresse analysée déjà écrite dans le besoin.

## Non-objectifs

- Pas d'intelligence artificielle : ni rédaction, ni analyse (règle du cahier des charges : aucune IA avant que les phases 1 à 3 fonctionnent, et toute sortie d'IA est relue par une personne).
- Pas de note globale ni de score sur 100 : le mémoire classe des constats, il ne note pas.
- Pas d'analyse de plusieurs pages en profondeur, ni des comptes de réseaux sociaux eux-mêmes.
- Pas de rapport PDF ni d'envoi par e-mail.
- Pas d'enregistrement de l'adresse analysée ni du résultat.

## Anti-objectifs (échec même si « ça marche »)

- Le site sert de relais pour attaquer d'autres machines : lecture d'adresses internes (réseau privé, `localhost`, métadonnées du cloud) ou envoi massif de requêtes vers un site tiers.
- Un constat faux présenté comme sûr. Un site construit entièrement en JavaScript, un refus d'accès, un délai dépassé doivent produire « non vérifié » avec la raison, jamais une « limite » inventée.
- Le visiteur confond cet outil avec le **diagnostic initial** payant (§ 4.1). Le nom et le texte de la page le distinguent explicitement.
- Le texte de la page sur l'institution analysée est affiché tel quel sans échappement (injection).

## Contraintes

- Cahier des charges : RLS sur toute table ; secrets côté serveur seulement ; la clé `service_role` reste dans `src/lib/supabase/admin.ts` ; textes en français dans `messages/fr.json` ; garde de phase 1 (ni « mémoire », ni « hypothèse », ni « à confirmer », ni le nom de l'université étudiée) ; WCAG 2.1 AA ; textes non repris mot pour mot du mémoire consignés dans `docs/textes-reformules.md` et soumis à validation.
- Stack existante : Next.js 16 (`cacheComponents`), Server Actions avec `useActionState`, Zod 4, next-intl, Supabase local, Vitest (unitaires et base), Playwright avec axe.
- Hébergement prévu sans navigateur côté serveur (même raison que le choix du PDF en phase 3).

## Approches envisagées

| | Approche | Pour | Contre |
|---|---|---|---|
| **A (choisie)** | Le serveur télécharge le HTML de la page d'accueil et l'analyse | Rapide, aucun tiers, colle à la grille du mémoire, tourne sur l'hébergement prévu | Un site 100 % JavaScript paraît presque vide (signalé comme tel) |
| B | Navigateur sans tête côté serveur (Chromium) | Rendu réel, contrôle d'accessibilité complet | Lourd, 10–30 s, incompatible avec l'hébergement prévu |
| C | API Google PageSpeed Insights | Notes reconnues | 10–30 s, clé et quotas, dépendance à Google, notes génériques hors grille |

L'utilisatrice a choisi A. C pourra compléter A plus tard (notes de vitesse).

## Parcours du visiteur

```
/diagnostic-express
  Diagnostic express de votre site
  [texte : automatique, gratuit, ne remplace pas le diagnostic initial]
  Adresse du site [ https://www.exemple.cm        ] [Analyser le site]

  → pendant l'analyse : « Analyse en cours… » (bouton désactivé, annonce aux lecteurs d'écran)

  Résultat pour www.exemple.cm  (analysé le 9 décembre 2026 à 14 h 05)
  Appuis (n) · Limites (n) · À noter (n) · Non vérifiés (n)   ← simple décompte, pas une note
  ┌ Aspect                 Constat                                 Appréciation Critère
  │ Sécurité de la connexion  Le site s'ouvre en https              Appui    Cohérence et standards
  │ Réseaux sociaux        2 icônes ne mènent nulle part (lien « # ») Limite   Cohérence / gestion des erreurs
  │ …
  Ce que ce diagnostic ne regarde pas : qualité éditoriale, cohérence de l'identité,
  actualisation, organisation de la communication (qui décide, avec quels moyens)…
  [Demander un diagnostic]  → /contact?pole=audit&site=https%3A%2F%2Fwww.exemple.cm
```

Sur mobile (360 px), le tableau devient une liste de fiches (aspect, constat, nature, critère), sans défilement horizontal.

## Vérifications (première version)

Toutes portent sur la **page d'accueil** atteinte après redirections. Les critères reprennent ceux du tableau 1 ; quand aucun ne convient, c'est signalé « (mon choix) ».

| Aspect | Ce qui est vérifié | Appui | Limite | Critère |
|---|---|---|---|---|
| Sécurité de la connexion | Adresse finale en `https` ; une adresse `http` redirige vers `https` | https | http seul | Cohérence et standards |
| Nom de domaine | L'adresse saisie et l'adresse finale ont le même domaine | même domaine | — (« redirige vers … » : à noter) | Cohérence |
| Ce qu'affichent les moteurs de recherche | `<title>` présent et non générique ; `meta description` présente | les deux | absent ou vide | Qualité du contenu |
| Langue déclarée | Attribut `lang` sur `<html>` ; versions linguistiques (`hreflang` ou liens « English/Français ») | `lang` présent | absent | Cohérence et standards (une seule version linguistique : à noter) |
| Lecture sur téléphone | Balise `viewport` adaptée | présente | absente | Lisibilité |
| Images | Part des images sans texte alternatif (`alt` absent ; `alt=""` accepté comme décoratif) | 0 % | > 0 %, avec le nombre | Lisibilité / exploitabilité des contenus (aucune image : à noter) |
| Coordonnées | Lien `mailto:`, lien `tel:` ou lien vers une page dont le texte ou l'adresse évoque « contact » | au moins un | aucun | Guidage |
| Réseaux sociaux | Liens vers Facebook, Instagram, LinkedIn, X/Twitter, YouTube, TikTok, WhatsApp ; liens vides (`#`, `javascript:`) ; liens cassés (DNS, 404, 410) | plateformes trouvées et liens valides | lien vide ou cassé, avec la plateforme | Cohérence / gestion des erreurs (aucun lien : à noter) |
| Liens internes | Échantillon de 10 liens internes de la page (menu d'abord) : réponse 4xx/5xx (un délai dépassé : non vérifié) | aucun cassé | n cassés, avec leur adresse | Gestion des erreurs (aucun lien interne : à noter) |
| Poids de la page | Taille du HTML (pas le rendu complet) | < 500 Ko (mon choix) | au-delà | Fonctionnement technique (mon choix) |
| Temps de réponse | Temps jusqu'au premier octet, mesuré depuis nos serveurs (Europe) | — | — | Toujours « à noter », avec la mention « mesuré depuis l'Europe » : depuis le Cameroun, l'expérience peut être différente |
| Contenu lisible sans JavaScript | Moins de 200 caractères de texte visible dans le HTML | — | — | « non vérifié » pour les aspects qui dépendent du contenu, avec la raison |

Un réseau social qui répond par un refus (403, 429, 999, page de connexion) est « non vérifié », jamais « cassé » : ces plateformes bloquent souvent les robots.

## Sécurité de la lecture d'adresses

- Seuls `http` et `https`, ports 80 et 443 ; pas d'identifiants dans l'adresse.
- Résolution DNS avant chaque connexion ; refus des adresses privées, de bouclage, locales au lien, multicast, réservées, IPv4 et IPv6 (y compris IPv4 mappées en IPv6 et `169.254.169.254`). La connexion utilise **l'adresse IP vérifiée** (pas de nouvelle résolution entre vérification et connexion).
- 5 redirections au plus, chacune revérifiée.
- Délai : 8 s pour la page d'accueil, 3 s par lien vérifié, 15 s au total ; 2 Mo lus au plus ; `Content-Type` HTML exigé.
- Requêtes de vérification de liens : 20 au plus par analyse, jamais plus de 3 en parallèle vers un même domaine.
- Agent utilisateur explicite : `SIKOLO-diagnostic-express (+<adresse du site>/diagnostic-express)`.
- Le contenu lu n'est jamais rendu comme HTML : seuls des textes extraits (titre, adresses) sont affichés, échappés par React.
- Les tests de bout en bout ont besoin de lire un faux site local. Le contournement de la protection « adresses internes » est réservé aux tests et **impossible en production** (à décider par le bâtisseur, mais vérifié par un test).

## Limitation des essais

- 5 analyses par visiteur et par heure, 200 par heure au total (mon choix).
- Le visiteur est reconnu par une **empreinte** de son adresse IP (hachage avec un sel secret, `DIAGNOSTIC_SEL` dans `.env.local` et `.env.example`), jamais l'adresse IP en clair.
- Table Supabase `essais_diagnostic (empreinte, cree_le)`, RLS activée sans politique ; une fonction appelée seulement par le serveur (`service_role`) enregistre l'essai et dit s'il est permis ; les lignes de plus de 24 h sont supprimées.
- Au-delà de la limite : message clair (« Vous avez fait plusieurs analyses en peu de temps. Réessayez dans une heure. »).

## Intégration au site

- Page `/diagnostic-express`, ajoutée à `PAGES_PUBLIQUES` (donc au sitemap ; le test « six pages publiques » passe à sept).
- Liens : un second bouton sous l'accroche de l'accueil (« Faire un diagnostic express »), un lien dans la page « Notre méthode », et le pied de page. Pas d'ajout au menu principal (mon choix : le menu reste centré sur l'agence).
- Formulaire de contact : lecture de `?site=` comme de `?pole=` (dans le navigateur, sans écraser une saisie) ; le besoin est prérempli par « Site analysé : <adresse> ».
- Page de confidentialité : une phrase sur l'empreinte d'adresse IP conservée 24 h pour limiter les abus.
- Textes nouveaux consignés dans `docs/textes-reformules.md`, marqués « à valider ».

## Décidé par l'utilisatrice

- Visiteur du site public ; résultat immédiat à l'écran ; approche A.

## Mes choix (à vérifier en lisant)

- Nom « Diagnostic express », pour ne pas le confondre avec le diagnostic initial.
- Quatre appréciations (appui, limite, à noter, non vérifié) et le mot « appréciation » au lieu de « nature », déjà pris par la méthode.
- Le temps de réponse est une information (« à noter »), jamais une limite : mesuré depuis l'Europe, il dirait surtout la distance.
- Pas de score global ; un décompte appuis / limites / non vérifiés.
- Liste des vérifications ci-dessus et seuils de poids et de rapidité.
- 5 analyses par heure et par visiteur, 200 au total ; empreinte d'IP conservée 24 h.
- Page hors du menu principal, liée depuis l'accueil, la méthode et le pied de page.

## Laissé au bâtisseur

- Bibliothèque d'analyse HTML (une seule, légère, côté serveur) et mise en œuvre de la connexion à l'IP vérifiée.
- Découpage en modules : validation d'adresse, lecture sûre, analyse (fonction pure testable sur des fichiers HTML d'exemple), présentation.
- Mise en œuvre du contournement réservé aux tests.
- Formulation exacte des constats, dans le registre du site.

## Projection : le plan cible annoté (ajout du 14 décembre 2026)

Demande de l'utilisatrice : le diagnostic doit aussi montrer **comment un site institutionnel devrait se présenter**. Forme choisie avec elle : un **plan cible annoté** (et non une maquette personnalisée), approuvé tel quel.

### Ce que voit le visiteur

Sous les constats, une section « Comment un site institutionnel devrait se présenter » : le schéma d'une page d'accueil type en cinq zones. Chaque élément attendu porte un marquage écrit en toutes lettres (pas seulement une couleur) :

- **Présent** : repéré sur la page d'accueil ;
- **À améliorer** : repéré, avec une limite déjà relevée par les constats ou par la fraîcheur des actualités ;
- **Non relevé** : pas repéré sur la page d'accueil — jamais « absent » (règle de Kosmos : un contenu non vu lors d'une lecture partielle est « non relevé »).

| Zone | Éléments | Repérage (page d'accueil seulement) | À améliorer si |
|---|---|---|---|
| Où suis-je ? | Nom de l'institution dans le titre | `moteurs.complet` (titre non générique) | titre absent ou générique ⇒ non relevé / à améliorer (générique) |
| | Logo ou emblème | `<img>` dont `alt`, `src` ou `class` contient « logo », « emblème », « armoiries », ou image dans `header` | — |
| | Langue et version anglaise | `lang` déclaré et ≥ 2 versions linguistiques | `lang` présent mais une seule version |
| Que peut m'offrir ce site ? | Présentation de l'institution | liens « présentation », « à propos », « about », « mot du recteur / directeur », « historique », « qui sommes-nous » | — |
| | Composantes | « facultés », « écoles », « instituts », « départements », « établissements », « composantes », « faculties », « schools » | — |
| | Formations | « formations », « filières », « programmes », « cycles », « licence », « master », « diplômes », « programs », « courses » | — |
| Qu'y a-t-il de neuf ? | Actualités | lien ou titre de section « actualités », « actus », « news », « agenda », « événements », « communiqués » | — |
| | Date récente | date la plus récente visible sur la page (formats `JJ/MM/AAAA`, « 10 août 2026 », `<time datetime>`) | plus de 90 jours avant l'analyse ; aucune date ⇒ non relevé |
| Quels chemins puis-je emprunter ? | Menu | `<nav>` ou en-tête avec au moins 3 liens internes | — |
| | Recherche dans le site | `input[type=search]`, `role="search"`, formulaire ou lien « rechercher », « search » | — |
| | Plan du site | lien « plan du site », « sitemap » | — |
| | Contact et plan d'accès | `coordonnees.trouvees` ; plan d'accès : « plan d'accès », « localisation », « nous trouver », carte (`iframe` Google Maps / OpenStreetMap) | coordonnées trouvées mais aucun plan d'accès ⇒ à améliorer |
| Ouverture et services | Accueil international | « international », « coopération », « partenariats », « English », « international students » | — |
| | Débouchés et orientation | « orientation », « débouchés », « insertion », « carrières », « emploi », « stages », « alumni », « careers » | — |
| | Vie étudiante | « vie étudiante », « vie de campus », « campus », « associations », « logement », « restauration », « student life » | — |
| | Inscription en ligne | « inscription », « préinscription », « candidature », « admission », « concours », « apply », « admissions » | — |
| | Bibliothèque en ligne | « bibliothèque », « catalogue », « médiathèque », « library » | — |
| | Réseaux sociaux | `reseaux` non vide | un lien vide ou cassé ⇒ à améliorer |

Les mots-clés sont cherchés, sans tenir compte des accents ni de la casse, dans le texte, le `title` et l'`aria-label` des liens, dans le chemin des seuls liens internes (jamais le nom de domaine, ni l'adresse d'un lien externe), et dans les titres (`h1`–`h3`) de la page. Faux amis écartés : « emploi du temps », « inscription à la newsletter », « catalogue des formations ». « Langue et version anglaise » n'est « Présent » qu'avec un `lang` déclaré et une version anglaise repérée (`hreflang="en…"`, lien « English », « EN », « Anglais » ou chemin `/en/`). Une date égale au jour de l'analyse, hors balise `<time>`, est ignorée (date affichée par le gabarit).

Si le contenu est chargé par JavaScript (moins de 200 caractères de texte visible), tous les éléments qui dépendent du contenu sont « non relevé », et la section l'explique.

### Origine du modèle

Les quatre premières zones sont les quatre questions de Hardy et Palermo (2010, p. 56), que le mémoire applique à la page d'accueil étudiée. Leurs éléments et la cinquième zone viennent des strates « plaquette », « ouverture » et « service » de la grille de Kosmos (2000, annexe A4), réduites à ce qu'une page d'accueil laisse repérer. Textes marqués « à valider » dans `docs/textes-reformules.md`.

### Approche

Repérage par mots-clés dans la page d'accueil déjà lue : aucune requête de plus, pas d'IA. Écartés : parcourir plusieurs pages (requêtes en plus chez un tiers, budget de 15 s dépassé) ; classement par IA (exclu avant la phase 5).

### Mes choix

- Seuil de fraîcheur des actualités : 90 jours (mon choix).
- Liste des mots-clés ci-dessus (mon choix, ajustable).
- Sur mobile, les zones s'empilent ; sur ordinateur, elles reprennent la disposition d'une page (en-tête, deux colonnes, bandeau, pied).

## Fréquence de mise à jour (ajout du 14 décembre 2026)

Approuvé par l'utilisatrice : le diagnostic express mesure la fréquence de mise à jour (retirée de « Ce que ce diagnostic ne regarde pas »). Les autres points hors champ vont à l'audit (phase 3), à l'humain ou à l'IA (phase 5).

**Sources** (au plus 2 lectures de plus, 3 s chacune, dans le budget de 15 s, en parallèle avec la vérification des liens, par la même lecture sûre) :

1. le **flux d'actualités** déclaré dans l'accueil (`<link rel="alternate" type="application/rss+xml|atom+xml">`), sinon `/feed/` (WordPress) ;
2. le **plan du site** `/sitemap.xml`.

**Dates lues** : `pubDate`, `published`, `updated`, `dc:date` (publications, flux) ; `lastmod` (modifications, plan du site). Ignorées : dates illisibles ou à plus d'un jour dans le futur ; un plan du site dont toutes les dates `lastmod` sont identiques (date de génération, pas de modification).

**Constat** (aspect « Mise à jour des contenus », critère « Qualité du contenu », seuil 90 jours comme le plan cible) — le flux prime sur le plan du site :

| Cas | Clé | Appréciation |
|---|---|---|
| Flux daté, dernière publication ≤ 90 jours | `actualisation.publications_recentes` `{date, n}` (n = publications des 90 derniers jours) | appui |
| Flux daté, dernière publication > 90 jours | `actualisation.publications_anciennes` `{date}` | limite |
| Pas de flux daté, plan du site daté ≤ 90 jours | `actualisation.modification_recente` `{date}` | appui |
| Pas de flux daté, plan du site daté > 90 jours | `actualisation.modification_ancienne` `{date}` | limite |
| Ni l'un ni l'autre | `actualisation.non_relevee` | non vérifié |

Date affichée au format JJ/MM/AAAA. Mon choix : `n` compte seulement les entrées du flux (qui n'en montre souvent que les 10 dernières : le texte dit « dans le flux »).

## Nom de l'institution (ajout du 14 décembre 2026)

Demandé par l'utilisatrice. Appui : « le nom est l'un des supports principaux de la personnalité » et le sigle est le plus souvent « totalement opaque », corrigé par le nom complet qui l'accompagne (Kapferer, 1988, pp. 79-80, repris au § 3.2-3.3 du chapitre de résultats) ; le mémoire relève des dénominations qui varient d'un support à l'autre, « sans l'interpréter ». Aucune requête de plus : tout est lu sur la page d'accueil.

**Sources relevées** (codes) : `titre` (parties du `<title>` séparées par « | », « – », « - », « · », « : »…), `site` (`og:site_name`, `application-name`), `logo` (texte alternatif d'une image d'en-tête ou dont l'adresse, la classe ou le texte contient « logo », « emblème »…, sans « Logo de »), `pied` (texte qui suit « © » ou « Copyright » dans le pied de page, sans l'année ni « Tous droits réservés »).

**Un relevé compte comme nom** s'il est un **sigle** (un seul mot de 2 à 10 caractères, au moins deux majuscules, majuscules au moins pour moitié des lettres : « ENSET », « U.B.E ») ou un **nom complet** contenant un mot d'institution (université, école, institut, faculté, ministère, lycée, centre, agence, mairie, hôpital, fondation…, en français ou en anglais). Un sigle entre parenthèses dans un nom complet est relevé à part. Le reste (slogans, « Accueil ») est ignoré.

**Comparaison** : sans accents ni casse ni ponctuation, sans « officiel », « site officiel », « bienvenue à/sur ». Deux noms complets dont l'un contient l'autre sont la même façon de nommer. Deux sigles qui ont les mêmes lettres mais une écriture différente (« UBe », « U.B.E ») sont deux écritures.

**Constat** (aspect « Nom de l'institution », critère « Cohérence ») — un seul, dans cet ordre :

| Cas | Clé | Appréciation |
|---|---|---|
| Plusieurs noms complets différents | `nom.variantes` `{noms}` | à noter |
| Aucun nom complet, seulement un sigle | `nom.sigle_seul` `{sigle}` | limite |
| Un nom complet, sigle écrit de plusieurs façons | `nom.sigles_differents` `{noms}` | à noter |
| Un nom complet relevé à 2 sources ou plus | `nom.coherent` `{nom, sources}` | appui |
| Un nom complet relevé à une seule source | `nom.une_source` `{nom, source}` | à noter |
| Rien | `nom.non_releve` | non vérifié |

`noms` : écritures relevées séparées par « | », mises entre guillemets et en liste à l'affichage ; `sources` : codes séparés par des virgules, mis en mots depuis `diagnostic.sources`.
