# Phase 3 — Outil d'audit : conception

Date : 14 décembre 2026. Statut : à valider.

## 1. Intention

Dans la fiche d'une mission, le consultant de SIKOLO mène l'audit de communication numérique d'une institution selon la méthode du mémoire (§ 2.4) :

1. il observe sur trois niveaux (conditions de production, communication émise, communication reçue) ;
2. il saisit des observations datées, avec des captures d'écran ;
3. il formule des recommandations classées ;
4. il en tire un plan d'action ;
5. il génère un **rapport d'audit en PDF aux couleurs de SIKOLO**.

**Le rapport est envoyé tel quel à l'institution** (réponse de la commanditaire, 14 décembre). Il doit donc être complet et soigné dès sa génération. On doit aussi toujours savoir quelle version a été envoyée.

Approche retenue (option A, choisie le 14 décembre) : le rapport est préparé dans l'application. Le consultant rédige les parties de texte libre, choisit les captures d'écran à mettre en annexe et génère un aperçu marqué « Projet ». Il génère ensuite une version finale numérotée, archivée et figée.

## 2. Objectifs, non-objectifs, anti-objectifs

**Objectifs**
- Trois grilles d'observation, une par niveau, avec une grille de départ tirée du mémoire (§ 7 ci-dessous, à valider).
- Une saisie d'observation datée, qui distingue sa nature (fait observé, déclaration, prescription, perception) et accepte des captures d'écran jointes.
- Des recommandations décrites par l'effet attendu, l'effort et la dépendance à une décision de la direction, et classées automatiquement selon la règle du mémoire.
- Un plan d'action : pour chaque action, une personne responsable, une échéance et un indicateur.
- Un rapport PDF avec un aperçu et des versions finales numérotées, archivées et non modifiables.

**Non-objectifs (phase 3)**
- L'accès du client (phase 4) : aucune colonne `visible_client` pour l'instant ; la phase 4 l'ajoutera.
- L'IA (phase 5).
- La modification des grilles depuis l'interface : la grille vit dans une migration et se corrige par une nouvelle migration (choix de Claude ; une page d'administration pourra venir plus tard).
- L'import automatique des constats du diagnostic express : ses résultats ne sont pas conservés en base.
- Le rapport en anglais : les textes passent par `messages/fr.json`, donc l'anglais reste possible plus tard.
- Le suivi du plan d'action après l'envoi (statut, relances) au-delà d'un statut simple.

**Anti-objectifs (échec même si « ça marche »)**
- Une capture d'écran ou un constat lisible par quelqu'un qui n'est ni l'admin ni le consultant de la mission (RLS sur tables **et** stockage).
- Une version envoyée qu'on ne peut plus retrouver à l'identique, ou une version finale modifiable après coup.
- Un rapport qui mélange les natures d'observation : le mémoire exige de séparer fait observé, déclaration, prescription et perception, et chaque constat du rapport affiche sa nature.
- Un rapport qui ressemble à un export de base de données plutôt qu'à un livrable lisible par une direction.

## 3. Contraintes

- Les règles du projet : petites étapes ; lint, build et tests verts après chacune ; commits atomiques en français ; RLS sur toutes les tables ; accès minimal par rôle ; aucun secret versionné.
- La clé `service_role` reste confinée à `src/lib/supabase/admin.ts`. **Elle n'est pas utilisée en phase 3** : toutes les lectures et écritures, y compris le stockage, passent par le client de l'utilisateur connecté, sous RLS.
- Le PDF est fabriqué avec `@react-pdf/renderer`, côté serveur (cadrage § 2), avec les polices de la charte : Playfair Display pour les titres, Montserrat pour le texte. Les couleurs viennent de `globals.css` : bleu `#5b7db8`, bleu foncé `#4a6ca6`, beige `#c9a88a`, beige foncé `#7a5c42`, crème `#f8f7f5`, texte `#2e2e2e`.
- Tous les textes de l'interface et du PDF sont dans `messages/fr.json`. Ce fichier ne doit jamais contenir « mémoire », « hypothèse », « à confirmer », Bertoua ni UBe.
- Les droits suivent ceux des missions (cadrage § 5.5) :

  | Qui | Droits |
  |---|---|
  | Consultant | tout sur ses missions |
  | Admin | tout |
  | Anonyme | rien |

  On s'appuie sur la fonction existante `est_consultant_de_mission(m)`.
- Un audit est lié à une mission ouverte. **Quand la mission est close** (terminée ou abandonnée), tout l'audit est en lecture seule pour tout le monde, l'admin compris. Pour corriger, il faut rouvrir la mission, ce que seul l'admin peut faire (règle existante). Un déclencheur l'impose en base. Choix de Claude, par cohérence avec les étapes, qui ne bougent plus sur une mission close.
- Le contexte camerounais : connexions lentes. Les captures sont limitées en taille et les images de l'interface passent par des URL signées de courte durée.

## 4. Approches envisagées

| | Approche | Avantage | Limite |
|---|---|---|---|
| **A (retenue)** | Rapport préparé dans l'application : textes rédigés, choix des annexes, aperçu « Projet », versions finales figées | Document fini et traçable | Plus d'écrans à construire |
| B | PDF 100 % automatique, sans texte rédigé | Rapide à construire | Ressemble à un export ; illisible pour une direction |
| C | Export Word retouché puis converti hors de l'outil | Souplesse maximale | Charte non garantie, aucune trace de ce qui a été envoyé ; contredit « génération d'un rapport PDF » |

## 5. Découpage en quatre lots

Chaque lot est livré sur sa propre branche, vérifié (lint, build, tests unitaires, base, e2e), résumé, puis fusionné dans `main` **avec l'accord de la commanditaire**.

1. **Grilles, observations et captures**
   - Tables `criteres_audit`, `observations`, `pieces_jointes`.
   - Bucket privé `audit`.
   - Page Audit.
2. **Recommandations**
   - Table `recommandations` et lien vers les observations qui les fondent.
   - Page Recommandations.
3. **Plan d'action**
   - Table `actions`.
   - Page Plan d'action.
4. **Rapport PDF**
   - Tables `redactions_rapport`, `rapports` et `envois_rapport`.
   - Page Rapport, aperçu et versions finales.

## 6. Conception détaillée

### 6.1 Navigation dans la fiche mission

La fiche mission actuelle (`/espace/missions/[id]`) devient l'onglet « Suivi ». Une barre d'onglets commune, en liens et non en onglets JavaScript, donne accès à cinq pages, chacune avec sa propre URL :

```
Suivi | Audit | Recommandations | Plan d'action | Rapport
```

- `/espace/missions/[id]` — Suivi (existant)
- `/espace/missions/[id]/audit`
- `/espace/missions/[id]/recommandations`
- `/espace/missions/[id]/plan-action`
- `/espace/missions/[id]/rapport`

Les onglets sont disponibles quelle que soit l'étape du parcours : l'audit peut commencer dès le diagnostic initial (étape 3).

### 6.2 Lot 1 — Grilles, observations, captures

**Tables**

`criteres_audit`
- `id`
- `niveau` smallint : 1, 2 ou 3
- `code` text unique, stable (par exemple `n1_proprietaires`), pour que les migrations suivantes puissent cibler un critère
- `libelle` (≤ 200)
- `aide` (≤ 1000) : la question posée au consultant
- `ordre`
- `actif`

La table est remplie par la migration (grille du § 7). Elle est en lecture seule pour l'équipe. Aucun accès anonyme. Seules les migrations l'écrivent. Un critère désactivé reste visible sur les observations qui l'utilisent déjà, mais ne s'affiche plus dans la grille.

`observations`
- `id`
- `mission_id`
- `niveau`
- `critere_id` : facultatif ; une observation peut être « hors grille »
- `observe_le` date : non future, par défaut aujourd'hui (fuseau de Douala)
- `nature` : `fait_observe`, `declaration`, `prescription` ou `perception`
- `support` text (≤ 100) : saisie libre, avec une liste de suggestions (Site web, Facebook, WhatsApp, LinkedIn, YouTube, X, Instagram, TikTok, Document, Entretien, Questionnaire)
- `constat` text (1 à 4000)
- `auteur_id` : forcé à `auth.uid()`
- `created_at`, `updated_at`

Garde-fous :
- si `critere_id` est renseigné, `niveau` doit être celui du critère ;
- `mission_id`, `auteur_id` et `created_at` ne se modifient pas.

`pieces_jointes`
- `id`
- `observation_id` : suppression en cascade
- `mission_id` : copié de l'observation, pour simplifier la RLS et le chemin de stockage
- `chemin_stockage` unique
- `legende` (≤ 300, facultative)
- `capture_le` date : par défaut le `observe_le` de l'observation
- `type_mime`
- `taille`
- `dans_rapport` boolean : faux par défaut, réglé depuis la page Rapport
- `created_at`

**Stockage**
- Bucket privé `audit`, avec des chemins de la forme `missions/{mission_id}/observations/{observation_id}/{uuid}.{png|jpg}`.
- Les politiques sur `storage.objects` lisent le `mission_id` dans le chemin (deuxième segment). Elles autorisent lecture, création et suppression si `est_consultant_de_mission(mission_id)` et si la mission est ouverte (la lecture reste permise sur une mission close).
- Formats acceptés : **PNG et JPEG seulement**, car `@react-pdf/renderer` ne lit pas le WebP. Le type est vérifié sur les premiers octets du fichier, pas seulement sur l'extension.
- Avant l'envoi, le navigateur réduit l'image : au plus 1 600 px de large, puis réencodage en JPEG (qualité 0,85) si le fichier dépasse 1 Mo. Ainsi, une capture pèse le plus souvent moins de 500 Ko, ce qui ménage les connexions lentes. Aucune dépendance de traitement d'image côté serveur (choix de Claude).
- Le serveur refuse tout fichier de plus de **4 Mo**, sous le plafond de 4,5 Mo imposé par Vercel au corps d'une requête. Au plus **10 captures** par observation.
- L'envoi passe par une Server Action (une capture par appel), avec une limite du corps relevée à 4,5 Mo.
- Si l'insertion en base échoue après l'envoi du fichier, le fichier est supprimé.
- Supprimer une capture supprime la ligne et le fichier. Supprimer une observation supprime ses captures, lignes et fichiers.

**Page Audit**
- Trois sections, une par niveau, avec le titre du niveau et sa question (§ 7).
- Dans chaque section :
  - les critères actifs dans l'ordre, chacun avec son aide repliable, le nombre d'observations et un bouton « Ajouter une observation » ;
  - sous chaque critère, ses observations, de la plus récente à la plus ancienne : date, nature (pastille), support, constat, miniatures des captures (URL signées, 10 minutes) ;
  - un bloc final « Hors grille ».
- Le formulaire d'observation (création et modification) contient : critère (prérempli), date, nature, support, constat, captures avec légende.
- Une observation se modifie et se supprime, avec une confirmation pour la suppression.
- Sur une mission close, la page est en lecture seule.

**Journal** : création, modification et suppression d'observation, ajout et suppression de capture. Le journal enregistre l'action et l'identifiant, **jamais le contenu**.

### 6.3 Lot 2 — Recommandations

`recommandations`
- `id`
- `mission_id`
- `intitule` (2 à 200)
- `description` (≤ 4000)
- `effet_attendu` : `faible`, `moyen` ou `fort`
- `effort` : `faible`, `moyen` ou `fort`
- `depend_direction` boolean
- `created_at`, `updated_at`

`recommandation_observations` (lien n–n)
- `(recommandation_id, observation_id)`
- les deux doivent appartenir à la même mission, ce qu'un garde-fou impose

**Classement automatique**, d'après la règle du mémoire : « les actions peu coûteuses que le service conduit seul passent avant celles qui supposent un arbitrage de la direction ».
1. D'abord les recommandations que le service peut conduire seul (`depend_direction = faux`), puis celles qui demandent une décision de la direction.
2. Dans chaque groupe :
   - effet attendu, du plus fort au plus faible ;
   - puis effort, du plus faible au plus fort ;
   - puis date de création.

Pas de classement manuel : la colonne `ordre` du cadrage est abandonnée (choix de Claude). Le classement doit refléter la règle du mémoire, pas une préférence. Ce classement est une fonction pure, testée unitairement, et le rapport utilise la même.

Libellés proposés, à valider :
- groupe 1 : « Actions que le service peut conduire seul » ;
- groupe 2 : « Actions qui demandent une décision de la direction » ;
- case du formulaire : « Dépend d'une décision de la direction ».

**Page Recommandations**
- La liste classée, en deux groupes, avec effet, effort et les constats liés (date et début du constat).
- Le formulaire de création et de modification, qui permet de cocher les observations de la mission qui fondent la recommandation (regroupées par niveau).
- La suppression demande une confirmation. Elle supprime les liens et les actions de la recommandation.

### 6.4 Lot 3 — Plan d'action

`actions`
- `id`
- `recommandation_id` : suppression en cascade
- `mission_id` : copié, pour la RLS
- `intitule` (2 à 300)
- `responsable` text (2 à 200) : une personne ou une fonction côté institution, en texte libre
- `echeance` date
- `indicateur` text (2 à 500)
- `statut` : `a_faire` (par défaut), `en_cours`, `faite` ou `abandonnee`
- `created_at`, `updated_at`

Responsable, échéance et indicateur sont **obligatoires dès la saisie**, car le mémoire les exige pour chaque action. Une recommandation peut porter plusieurs actions.

**Page Plan d'action**
- Un tableau trié comme les recommandations, puis par échéance, avec les colonnes recommandation, action, responsable, échéance, indicateur et statut.
- L'ajout se fait depuis une recommandation. Une action se modifie et se supprime.
- Une échéance dépassée sur une action non faite est signalée visuellement et en texte, pas seulement par la couleur.

### 6.5 Lot 4 — Rapport PDF

`redactions_rapport` (une ligne par mission, créée au premier enregistrement)
- `mission_id` (clé primaire)
- `contexte` (≤ 6000)
- `synthese` (≤ 6000)
- `conclusion` (≤ 6000)
- `updated_at`

`rapports`
- `id`
- `mission_id`
- `version` integer : 1, 2, 3… par mission, unique par couple (mission, version), attribué en base sous verrou
- `chemin_stockage` : `missions/{mission_id}/rapports/{uuid}.pdf`. Le numéro de version n'est pas dans le chemin : il n'est connu qu'au moment de l'insertion.
- `genere_par`
- `genere_le`
- `taille`

**Pas de droit de modification ni de suppression** sur `rapports`, pour personne, admin compris : une version est figée. Dans le bucket, un fichier `rapports/` ne se remplace jamais. Il ne peut être supprimé que s'il n'est rattaché à aucune ligne de `rapports`, ce qui couvre le seul cas d'un envoi orphelin. Choix de Claude.

`envois_rapport` (décision de la commanditaire, 14 décembre : noter quelle version a été envoyée, quand et à qui)
- `id`
- `rapport_id`
- `mission_id` : copié, pour la RLS
- `envoye_le` date : non future
- `destinataire` text (2 à 300) : personne ou fonction, en texte libre
- `note_par` : forcé à `auth.uid()`
- `created_at`

L'application n'envoie rien elle-même : le consultant télécharge le PDF, l'envoie par ses propres moyens, puis note l'envoi. Une même version peut être envoyée plusieurs fois, à plusieurs destinataires. Un envoi noté par erreur peut être supprimé ; la suppression est inscrite au journal. Comme le reste de l'audit, l'enregistrement d'un envoi n'est possible que sur une mission ouverte : on clôt la mission après l'envoi (choix de Claude).

**Page Rapport**
1. Les trois zones de texte (contexte, synthèse, conclusion), avec un bouton d'enregistrement.
2. Le choix des annexes : toutes les captures de la mission, groupées par niveau, chacune avec une case « Mettre en annexe » qui règle `dans_rapport`.
3. La liste de vérification avant version finale, en texte clair. Le bouton « Générer la version finale » reste inactif tant qu'un point bloque :
   - synthèse non vide ;
   - au moins une observation ;
   - au moins une recommandation ;
   - chaque recommandation a au moins une action.
4. Le bouton « Voir l'aperçu », qui ouvre le PDF dans un nouvel onglet. L'aperçu porte la mention « PROJET » en filigrane sur chaque page. Il n'est pas archivé.
5. Le bouton « Générer la version finale », avec une confirmation qui précise que le document sera figé et numéroté.
6. La liste des versions générées (numéro, date, auteur, taille), chacune avec :
   - un lien de téléchargement (URL signée) ;
   - ses envois notés (« Envoyée le 15/12/2026 à : Secrétaire général ») ;
   - un bouton « Marquer comme envoyée », qui demande la date et le destinataire.
   Une version jamais envoyée l'indique en texte (« Pas encore envoyée »).

**Production**
- Une route serveur, `GET /espace/missions/[id]/rapport/apercu` (aperçu), et une Server Action (version finale) appellent la même fonction `construireRapport(mission)`.
- Cette fonction lit toutes les données sous l'identité de l'utilisateur, télécharge les captures retenues depuis le bucket et rend le document avec `@react-pdf/renderer`.
- La version finale est d'abord envoyée dans le bucket. Une fonction SQL attribue ensuite le numéro de version (le plus grand + 1, sous verrou de la mission) et insère la ligne. Si l'insertion échoue, le fichier orphelin est supprimé, ce que la politique de stockage autorise puisqu'aucune ligne ne le référence.
- La génération est refusée sur une mission close. Le téléchargement des versions reste possible.
- Pour que l'aperçu reste sous le plafond de réponse de Vercel, il est limité à **20 figures en annexe**. La liste de vérification le signale au-delà.

**Structure du PDF (A4 portrait)**
1. **Page de garde** :
   - logo ;
   - « Rapport d'audit de communication numérique » ;
   - nom de l'institution ;
   - titre de la mission ;
   - période d'observation, de la première à la dernière date `observe_le` ;
   - version et date de génération ;
   - nom du consultant ;
   - mention « Document confidentiel, destiné à [institution] ».
2. **Synthèse** (texte rédigé).
3. **Contexte et mandat** (texte rédigé).
4. **Méthode** (texte fixe, avec quelques chiffres) :
   - les trois niveaux et la règle des quatre natures, en quelques lignes ;
   - le nombre d'observations par niveau et par nature ;
   - les supports observés.
5. **Constats**, un chapitre par niveau :
   - pour chaque critère qui a au moins une observation : son libellé, puis ses observations (date, support, nature, constat), avec un renvoi « voir figure n » vers les annexes ;
   - les critères sans observation sont listés en fin de chapitre, sous « Non observé », pour que le lecteur sache ce qui n'a pas été vu.
6. **Recommandations** :
   - les deux groupes, dans l'ordre du classement ;
   - pour chacune : effet attendu, effort et les constats qui la fondent (renvoi au niveau et à la date).
7. **Plan d'action** : tableau recommandation, action, responsable, échéance, indicateur. Le statut est absent, car le plan est remis comme engagement et non comme suivi.
8. **Conclusion** (texte rédigé).
9. **Annexes** : les captures retenues, numérotées « Figure 1, 2… », avec légende, date de capture, support et niveau.

En pied de page : « SIKOLO Agence Conseil · Confidentiel » et « page x / y ».

**Mise en forme**
- Titres en Playfair Display, texte en Montserrat.
- Filets et en-têtes de tableau en bleu foncé, fond crème sur la page de garde, pastilles de nature et d'effort en beige.
- Les polices sont embarquées depuis des fichiers locaux, sans appel réseau au moment de la génération.
- Le logo est la version provisoire (`public/logo.png`), à remplacer par le fichier vectoriel quand il existera.

### 6.6 Tests

- **Unitaires (Vitest)** :
  - schémas Zod ;
  - classement des recommandations ;
  - vérification avant version finale ;
  - assemblage des données du rapport (numérotation des figures, critères non observés, période) ;
  - vérification du format d'image par les premiers octets.
- **Base (`test:db`)** : pour chaque table et pour le bucket, l'anonyme ne voit rien, un consultant voit ses missions et pas celles d'un autre, l'admin voit tout. Sont aussi testés :
  - le blocage d'écriture sur mission close ;
  - l'immuabilité des rapports ;
  - la cohérence niveau/critère ;
  - le lien recommandation/observation entre missions différentes, qui doit être refusé ;
  - la numérotation des versions ;
  - un envoi noté sur la version d'une autre mission, qui doit être refusé.
- **e2e (Playwright + axe)** : une observation avec capture, une recommandation liée, une action, un aperçu PDF (réponse `application/pdf`), une version finale qui apparaît dans la liste. Accessibilité des quatre nouvelles pages.

## 7. Grille de départ proposée (à valider)

Tirée du § 2.4 du mémoire et de ses leçons. **L'inventaire des propriétaires et des accès vient en premier.**

**Niveau 1 — Conditions de production** : qui décide, avec quels moyens, sur la base de quels documents.
1. Propriétaires et accès : qui détient le site, le nom de domaine, l'hébergement et chaque compte de réseau social, et qui en a les codes.
2. Décision et validation : qui décide de ce qui est publié et selon quel circuit.
3. Textes d'organisation : organigramme, arrêté, fiches de poste ou charte qui attribuent la communication numérique à une structure.
4. Documents de cadrage : ligne éditoriale, charte graphique, plan de publication.
5. Moyens humains : effectifs, temps consacré, compétences, formations suivies.
6. Moyens techniques : connexion, énergie, équipement, logiciels.
7. Budget : ligne prévue pour la communication numérique.
8. Usage de l'intelligence artificielle : outils utilisés, règles fixées.

**Niveau 2 — Communication émise** : ce que montrent réellement le site et les réseaux, à quel rythme, avec quelle cohérence d'identité.
1. Inventaire des supports : site, comptes officiels, liens entre eux.
2. Rythme de publication : relevé daté des publications sur la période.
3. Fraîcheur : date de la dernière actualité sur chaque support.
4. Cohérence d'identité : nom, logo, couleurs et ton d'un support à l'autre ; reconnaît-on l'institution si son nom est masqué ?
5. Informations utiles aux publics : calendrier, procédures, contacts, offre de formation.
6. Langues : présence et traitement du français et de l'anglais.
7. Consultation sur mobile et en connexion faible.
8. Interaction : réponses aux commentaires et aux messages, délais.

**Niveau 3 — Communication reçue** : ce que savent, utilisent et attendent les publics, et ce qu'ils pensent des réponses obtenues.
1. Connaissance des supports officiels.
2. Usages : quel support pour quelle information.
3. Attentes : informations cherchées et non trouvées.
4. Jugement sur les réponses obtenues.
5. Commentaires publics : tonalité, questions récurrentes.
6. Canaux parallèles : groupes WhatsApp, pages non officielles.

Ces libellés sont des reformulations de Claude. Ils seront ajoutés à `docs/textes-reformules.md` avec la mention « à valider ».

## 8. Ce qui reste au constructeur

- Les noms exacts des fichiers, composants et fonctions, en restant dans les conventions du projet (français, `src/lib/audit/`).
- La découpe en migrations : une par lot au minimum.
- Le détail du rendu PDF (marges, tailles), dans le respect de la charte et de la structure du § 6.5.
- Le choix des paquets de polices locales, pourvu qu'ils soient au format TTF ou WOFF, lisibles par `@react-pdf/renderer`.
