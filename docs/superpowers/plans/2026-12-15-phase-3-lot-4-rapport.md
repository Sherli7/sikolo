# Phase 3, lot 4 — Rapport PDF : plan de construction

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** un onglet « Rapport » dans la fiche mission. On y rédige la synthèse, le contexte et la conclusion, on choisit les captures à mettre en annexe et on vérifie que le rapport est complet. On peut ensuite voir un aperçu marqué « PROJET », puis générer des versions finales numérotées et figées, et noter à qui et quand chacune a été envoyée.

**Architecture :**
- **Base de données.** Trois tables : `redactions_rapport`, `rapports` (figée) et `envois_rapport`. Un bucket privé `rapports` reçoit les PDF. Des déclencheurs numérotent les versions sous verrou et figent les rapports.
- **Logique pure.** `src/lib/audit/rapport.ts` vérifie que le rapport est complet et assemble ses données : période, constats par critère, figures numérotées, comptages, recommandations et plan.
- **Rendu.** `src/lib/audit/pdf/` produit le document avec `@react-pdf/renderer`, côté serveur. Les polices sont embarquées en local.
- **Interface.** Une route d'aperçu, des Server Actions et la page Rapport, qui s'appuient sur une même fonction `construireRapport`.

**Tech Stack :** Next.js 16, Zod 4, next-intl, Supabase (Postgres, RLS, Storage), `@react-pdf/renderer`, polices `@fontsource` (fichiers WOFF copiés dans le dépôt), Vitest, Playwright + axe.

**Spec :** `docs/superpowers/specs/2026-12-14-phase-3-audit-design.md` (§ 3, § 6.1, § 6.5, § 6.6), plus les décisions des lots 1 à 3 (`docs/superpowers/decisions-phase-3-lot-*.md`).

## Global Constraints

- **Branche et fusion.** Le travail se fait sur la branche `phase-3-lot-4`. La fusion attend l'accord de la commanditaire. Aucun push.
- **Pas de `service_role` dans `src/`.** Toutes les lectures et écritures, y compris le stockage, passent par le client de l'utilisateur connecté, sous RLS.
- **Droits.** Rien pour l'anonyme, ses missions pour le consultant, tout pour l'admin (`est_consultant_de_mission`).
- **Mission close.** La rédaction, le choix des annexes, la génération et l'enregistrement ou la suppression d'un envoi sont refusés (`mission_close`). La lecture et le téléchargement restent permis.
- **Rapport figé.** Personne ne peut modifier ou supprimer une ligne de `rapports`, admin compris. La seule exception est la cascade, quand la mission elle-même est supprimée par le service. Aucun fichier PDF ne se remplace, et un fichier ne se supprime que si aucune ligne de `rapports` ne le référence.
- **Numérotation.** Les versions d'une mission vont 1, 2, 3… La version demandée doit valoir « la plus grande existante + 1 » : un déclencheur le vérifie sous verrou de la mission. Sinon il refuse avec `version_concurrente`, et le fichier envoyé est supprimé.
- **Valeurs :**
  - `contexte`, `synthese` et `conclusion` : 6000 caractères au plus ;
  - `destinataire` : de 2 à 300 caractères ;
  - `envoye_le` : jamais postérieur à la date du jour à Douala (sinon `date_future`) ;
  - annexes : 20 figures au plus.
- **Liste de vérification**, dans cet ordre :
  1. la synthèse n'est pas vide ;
  2. il y a au moins une observation ;
  3. il y a au moins une recommandation ;
  4. chaque recommandation a au moins une action ;
  5. il y a 20 figures au plus.

  Tant qu'un point bloque, « Générer la version finale » reste inactif, et le serveur refuse aussi la génération (`rapport_incomplet`). L'aperçu reste toujours possible.
- **PDF.** Format A4 portrait, avec la structure du § 6.5 (sections 1 à 9) :
  - titres en Playfair Display, texte en Montserrat, couleurs du § 3 ;
  - pied de page « SIKOLO Agence Conseil · Confidentiel » et « page x / y » ;
  - sur l'aperçu, « PROJET » en filigrane sur chaque page ;
  - pas de statut dans le plan d'action ;
  - chaque constat affiche sa nature.
- **Journal.** Les phrases, dans l'ordre (entité et action, `details`, texte) :

  | Entité et action | `details` | Phrase |
  |---|---|---|
  | `rapport` / `generation` | `{version}` | « Rapport : version {version} générée » |
  | `envoi` / `creation` | `{version}` | « Rapport : envoi de la version {version} noté » |
  | `envoi` / `suppression` | `{version}` | « Rapport : envoi de la version {version} retiré » |

  Le destinataire n'est jamais inscrit au journal.
- **Textes.** Ils vont dans `messages/fr.json`, sous `espace.rapport.*` (interface) et `rapportPdf.*` (document). Le garde-fou des mots interdits doit rester vert. Les nouveaux libellés sont ajoutés à `docs/textes-reformules.md`.
- **Vérifications, accessibilité et commits.** Mêmes règles qu'aux lots 2 et 3.

## Review Focus

1. **Deux générations simultanées.** Une seule obtient la version N+1. L'autre est refusée et son fichier est supprimé. *(Tâche 1 : test de la version en double.)*
2. **Toucher à une version.** La modification ou la suppression d'une ligne `rapports`, ou le remplacement de son fichier, est refusé pour tout le monde, admin compris. *(Tâche 1.)*
3. **Envoi sur la version d'une autre mission.** Il est refusé, et `mission_id` est toujours celui du rapport. *(Tâche 1.)*
4. **Rapport sans capture, sans texte de contexte ou sans conclusion.** Le PDF se génère sans section vide ni erreur. *(Tâche 3 : rendu d'un modèle minimal.)*
5. **Constat long ou figure très haute.** Le texte passe à la page suivante. Une image est réduite pour tenir dans la page. *(Tâche 3 : rendu avec un constat de 4000 caractères.)*

---

### Task 1 : Migration — rédaction, rapports, envois, bucket

**Files:**
- Create: `supabase/migrations/20261215000001_phase3_rapports.sql`
- Modify: `tests/db/fabriques.ts`, pour que `supprimerDonneesDeTest` vide aussi le bucket `rapports` des missions de test, comme pour `audit`.
- Modify: `src/lib/espace/erreurs.ts`, pour ajouter `version_concurrente`, `rapport_incomplet` et `rapport_fige`.
- Test: `tests/db/rapports.test.ts`

**Interfaces — Produces (SQL) :**
- **Table `redactions_rapport`.** Colonnes : `mission_id` (clé primaire, référence `missions`, `on delete cascade`), `contexte`, `synthese` et `conclusion` (texte, `''` par défaut, 6000 caractères au plus), `updated_at`.
  - Déclencheur garde : refuse `mission_close` et le changement de `mission_id`.
  - Droits : `select` ; `insert (mission_id, contexte, synthese, conclusion)` ; `update (contexte, synthese, conclusion)`.
- **Bucket `rapports`.** Privé, `application/pdf` uniquement, 26 214 400 octets.
  - Les chemins ont la forme `missions/{mission_id}/{uuid}.pdf`, et `mission_du_rapport(chemin)` en extrait la mission (ou renvoie null).
  - Lecture : consultant de la mission.
  - Dépôt : consultant de la mission, mission ouverte.
  - Suppression : consultant de la mission, mission ouverte, et aucune ligne de `rapports` ne référence le chemin.
  - Pas de politique de remplacement.
- **Table `rapports`.** Colonnes : `id`, `mission_id` (`on delete cascade`), `version` (entier ≥ 1), `chemin_stockage` (unique), `genere_par`, `genere_le`, `taille` (entier > 0). L'unicité porte sur `(mission_id, version)`.
  - Droits : `select` ; `insert (mission_id, version, chemin_stockage, taille)`. Aucun droit de modification ni de suppression.
  - Déclencheur `rapports_garde`, security definer :
    - **à l'insertion**, il :
      - prend le verrou `pg_advisory_xact_lock` de la mission ;
      - refuse `mission_close` ;
      - exige `version = coalesce(max, 0) + 1`, sinon `version_concurrente` ;
      - exige que le chemin commence par `missions/{mission_id}/` et que l'objet existe dans le bucket `rapports`, sinon `introuvable` ;
      - force `genere_par = auth.uid()` et `genere_le = now()` ;
    - **à la modification**, il refuse `rapport_fige` ;
    - **à la suppression**, il refuse `rapport_fige`, sauf si la mission n'existe plus (cascade).
  - Journal : `rapport` / `generation` / `{version}`.
- **Table `envois_rapport`.** Colonnes : `id`, `rapport_id` (`on delete cascade`), `mission_id`, `envoye_le` (date), `destinataire`, `note_par`, `created_at`.
  - Droits : `select`, `delete` ; `insert (rapport_id, envoye_le, destinataire)`.
  - Déclencheur garde :
    - copie `mission_id` depuis le rapport, ou refuse `introuvable` ;
    - force `note_par = auth.uid()` ;
    - refuse `mission_close` à l'insertion et à la suppression ;
    - refuse `date_future` si la date dépasse le jour à Douala.
  - Journal : `envoi` / `creation` ou `suppression` / `{version}`.
- **RLS** sur les trois tables, avec `est_consultant_de_mission(mission_id)`.

- [ ] **Step 1 : écrire `tests/db/rapports.test.ts`.** Un utilitaire `deposer(qui, mission)` envoie un petit fichier `%PDF-1.4` dans le bucket `rapports` et renvoie son chemin. Les tests :
  - **rédaction** : a enregistre puis modifie sa rédaction (upsert) ; b ne la voit pas ; une valeur de 6001 caractères est refusée ;
  - **première version** : a dépose un fichier puis insère la version 1 ; `genere_par` vaut l'identifiant de a ; le journal porte `generation` avec `{version: 1}` ;
  - **versions hors suite** : insérer la version 1 une seconde fois, ou la version 3 alors que la 2 manque, est refusé avec `version_concurrente` ;
  - **fichier absent** : un chemin qui ne correspond à aucun fichier, ou qui désigne une autre mission, est refusé ;
  - **rapport figé** : la modification et la suppression d'une version sont refusées pour a et pour l'admin ; la suppression du fichier d'une version est refusée ; le dépôt au même chemin (`upsert`) est refusé ;
  - **fichier orphelin** : un fichier qui n'est rattaché à aucune version se supprime ;
  - **envoi** : a note un envoi ; `mission_id` et `note_par` sont forcés ; une date de demain est refusée avec `date_future` ; b ne le voit pas et ne peut pas en noter ; la suppression d'un envoi est journalisée sans le destinataire ;
  - **envoi entre missions** : un envoi sur la version d'une autre mission de a garde la `mission_id` du rapport ; sur la version d'une mission de c, il est refusé ;
  - **mission close** : la rédaction, l'insertion d'une version, l'envoi et le dépôt sont refusés, avec `mission_close` pour les tables ; la lecture et le téléchargement restent permis ;
  - **anonyme** : il ne voit rien.
- [ ] **Step 2 :** lancer `npm run test:db -- tests/db/rapports.test.ts`. Attendu : échec.
- [ ] **Step 3 :** écrire la migration, l'appliquer, puis adapter `fabriques.ts` et `erreurs.ts`.
- [ ] **Step 4 :** lancer `npm run test:db`. Attendu : tout passe.
- [ ] **Step 5 :** commit « Ajoute la rédaction, les versions et les envois du rapport d'audit ».

### Task 2 : Logique pure — vérification et assemblage

**Files:**
- Create: `src/lib/audit/rapport.ts`
- Test: `tests/unit/rapport.test.ts`

**Interfaces :**
- Consumes : `classerRecommandations`, `ordonnerPlan`, `NIVEAUX`, `NATURES`, `Critere`.
- Produces :
  - `FIGURES_MAX = 20`.
  - `type PointVerification = { code: "synthese" | "observation" | "recommandation" | "actions" | "figures"; ok: boolean; details?: string[] }`. Pour `actions`, `details` donne les intitulés des recommandations sans action.
  - `verifierRapport(e: { synthese: string; nbObservations: number; recommandations: { intitule: string; nbActions: number }[]; nbFigures: number }): PointVerification[]`.
  - `rapportComplet(points: PointVerification[]): boolean`.
  - `type DonneesRapport`, l'entrée brute :
    - la mission, l'institution, le consultant et la rédaction ;
    - les critères ;
    - les observations, chacune avec ses captures retenues (`id`, `legende`, `capture_le`, `chemin`) ;
    - les recommandations, chacune avec les identifiants des observations liées ;
    - les actions.
  - `type ModeleRapport`, la sortie :
    - `periode: { debut: string; fin: string } | null` ;
    - `comptages` : pour chaque niveau, le nombre d'observations par nature ;
    - `supports` : la liste triée, sans doublon ;
    - `niveaux` : pour chaque niveau, un tableau `{ critere: string; observations: { date, support, nature, constat, figures: number[] }[] }[]` et la liste `nonObserves: string[]` ;
    - `recommandations: { seul: R[]; direction: R[] }`, où chaque `R` porte `{ intitule, description, effet, effort, constats: { niveau, date }[] }` ;
    - `plan: { recommandation, intitule, responsable, echeance, indicateur }[]` ;
    - `figures: { numero, observationId, captureId, legende, capture_le, support, niveau }[]`.
  - `assemblerRapport(d: DonneesRapport): ModeleRapport`.
  - **Ordre des figures** : celui de leur apparition dans les constats, c'est-à-dire par niveau, puis par ordre des critères, puis par date d'observation croissante, puis par date de capture.

- [ ] **Step 1 : écrire les tests.**
  - `verifierRapport` :
    - un rapport complet donne cinq points `ok` ;
    - une synthèse faite seulement d'espaces bloque ;
    - deux recommandations sans action apparaissent dans `details` ;
    - 21 figures bloquent ;
    - `rapportComplet` est faux dès qu'un point bloque.
  - `assemblerRapport` :
    - **période** : observations aux dates 2026-11-03, 2026-10-28 et 2026-11-10 ⇒ du 2026-10-28 au 2026-11-10 ; sans observation ⇒ `null` ;
    - **constats** : deux critères observés et un non observé au niveau 1 ; le critère non observé est dans `nonObserves`, et les critères gardent l'ordre de la grille ;
    - **figures** : deux captures retenues sur une observation de niveau 2 et une sur une observation de niveau 1 ⇒ figures 1 (niveau 1), puis 2 et 3, et ces numéros sont reportés dans `figures` de chaque observation ;
    - **comptages et supports** : les comptages par nature sont justes ; les supports sont dédoublonnés et triés ;
    - **recommandations** : l'ordre du classement est respecté, et chaque recommandation renvoie au niveau et à la date de ses constats ;
    - **plan** : il suit `ordonnerPlan` et ne comporte pas de statut.
- [ ] **Step 2 :** lancer `npm test -- tests/unit/rapport.test.ts`. Attendu : échec.
- [ ] **Step 3 :** écrire le module.
- [ ] **Step 4 :** lancer `npm test`. Attendu : tout passe.
- [ ] **Step 5 :** commit « Vérifie et assemble les données du rapport d'audit ».

### Task 3 : Rendu PDF

**Files:**
- Modify: `package.json` (ajout de `@react-pdf/renderer`).
- Create: `assets/polices/`, avec les fichiers WOFF de Playfair Display (600, 700) et de Montserrat (400, 400 italique, 600), copiés depuis `@fontsource/*` (polices sous licence OFL), et un fichier `LICENCE.txt`.
- Create: `src/lib/audit/pdf/polices.ts`, qui enregistre les familles avec `Font.register` à partir des chemins `path.join(process.cwd(), "assets/polices/…")`. L'enregistrement n'a lieu qu'une fois.
- Create: `src/lib/audit/pdf/document-rapport.tsx`, qui exporte `DocumentRapport({ modele, textes, images, entete })`.
- Create: `src/lib/audit/pdf/rendre.ts`, qui exporte `rendreRapportPdf(modele: ModeleRapport, options: { projet: boolean; version: number | null; genereLe: string; images: Map<string, { data: Buffer; format: "png" | "jpg" }> }): Promise<Buffer>`. Les textes viennent de `getTranslations({ locale: LOCALE, namespace: "rapportPdf" })`.
- Modify: `next.config.ts`, avec `serverExternalPackages: ["@react-pdf/renderer"]` et `outputFileTracingIncludes` pour `assets/polices/**` et `public/logo.png` sur les routes du rapport.
- Modify: `messages/fr.json`, pour ajouter `rapportPdf.*`. Le texte fixe de la méthode décrit les trois niveaux et les quatre natures en quelques lignes.
- Test: `tests/unit/rapport-pdf.test.ts`

- [ ] **Step 1 : écrire les tests.**
  - Un modèle complet, avec une figure en PNG de 1×1 pixel, et `projet: true` : le Buffer commence par `%PDF` et fait plus de 5 000 octets.
  - Le texte extrait par `pdf-parse`, s'il est déjà présent, sinon une recherche de chaîne dans le flux non compressé (`compress: false` en test), contient :
    - « PROJET » ;
    - « Rapport d'audit de communication numérique » ;
    - « Non observé » ;
    - « Figure 1 ».
  - Un modèle minimal, sans figure, sans contexte et sans conclusion : il se rend sans erreur, ne contient pas « PROJET » avec `projet: false`, et contient « Version 1 ».
  - Un constat de 4000 caractères se rend sans erreur.
- [ ] **Step 2 :** lancer `npm test -- tests/unit/rapport-pdf.test.ts`. Attendu : échec.
- [ ] **Step 3 :** installer la dépendance, copier les polices, puis écrire le rendu.
- [ ] **Step 4 :** lancer `npm test` puis `npm run build`. Attendu : tout passe.
- [ ] **Step 5 :** commit « Met en page le rapport d'audit en PDF aux couleurs de SIKOLO ».

### Task 4 : Onglet Rapport

**Files:**
- Create: `src/lib/audit/construire-rapport.ts` (`import "server-only"`), qui exporte :
  - `chargerDonneesRapport(supabase, missionId): Promise<{ donnees: DonneesRapport; captures: … } | null>` ;
  - `construireRapport(supabase, missionId, options: { projet: boolean; version: number | null }): Promise<Buffer | null>`, qui télécharge les captures retenues depuis le bucket `audit`.
- Create: `src/app/espace/(membre)/missions/[id]/rapport/apercu/route.ts`. Sa méthode `GET` exige un membre et répond `application/pdf`, en `inline`, avec `Cache-Control: private, no-store`. Elle répond 404 si la mission n'est pas visible.
- Create: `src/lib/audit/actions-rapport.ts`, avec cinq actions :
  - `enregistrerRedaction`, qui fait un upsert ;
  - `enregistrerAnnexes`, qui met `dans_rapport` à vrai pour les cases cochées et à faux pour les autres captures de la mission ;
  - `genererVersionFinale`, qui :
    - re-vérifie le rapport (`rapport_incomplet`) ;
    - prend la version maximale + 1 ;
    - construit le PDF et le dépose ;
    - insère la ligne, et supprime le fichier si l'insertion échoue ;
  - `noterEnvoi` ;
  - `supprimerEnvoi`.
- Create: la page `src/app/espace/(membre)/missions/[id]/rapport/page.tsx` et ses composants `redaction.tsx`, `annexes.tsx`, `verification.tsx`, `generation.tsx` et `versions.tsx`. Sections, dans l'ordre du § 6.5 :
  1. **Rédaction.** Trois zones de texte (contexte, synthèse, conclusion) et le bouton « Enregistrer les textes ».
  2. **Annexes.** Les miniatures en URL signées, groupées par niveau, chacune avec une case « Mettre en annexe », et le bouton « Enregistrer le choix des annexes ».
  3. **Vérification.** Une liste où chaque point affiche « Fait » ou « À faire » en texte.
  4. **Aperçu.** Un lien « Voir l'aperçu (PDF) », qui s'ouvre dans un nouvel onglet ; le texte du lien le précise.
  5. **Version finale.** Le bouton « Générer la version finale », inactif si le rapport est incomplet. Il demande une confirmation : « Le document sera figé et numéroté (version N). Il ne pourra plus être modifié. »
  6. **Versions.** Pour chacune : « Version N », la date, l'auteur, la taille en Ko, le lien de téléchargement (URL signée) et les envois (« Envoyée le … à : … ») ou « Pas encore envoyée ». Un formulaire « Marquer comme envoyée » demande la date et le destinataire. Chaque envoi peut être supprimé, avec confirmation.

  Sur une mission close : le bandeau de lecture seule, les sections 1, 2, 4 et 5 sans gestes, et la section 6 avec les téléchargements seulement.
- Modify: `onglets-mission.tsx` (onglet `rapport`), `journal.tsx`, `messages/fr.json` (`espace.rapport.*`, `espace.erreurs.redaction.*`, `espace.erreurs.envoi.*`, `espace.refus.*` pour les trois nouveaux codes, phrases du journal), `docs/textes-reformules.md`.
- Test: `tests/e2e/espace/rapport.spec.ts` ; `tests/e2e/espace/accessibilite.spec.ts` (ajouter `rapport` pour une mission existante et pour une mission inexistante).

- [ ] **Step 1 : écrire `tests/e2e/espace/rapport.spec.ts`.**
  1. **Préparation**, par le client de a : une observation de niveau 2, une capture PNG déposée dans `audit` avec sa ligne `pieces_jointes`, une recommandation liée et une action.
  2. Ouvrir l'onglet Rapport. La vérification affiche « À faire » pour la synthèse, et le bouton de génération est inactif. Contrôler l'accessibilité.
  3. Saisir la synthèse et enregistrer. Tous les points passent à « Fait ».
  4. Cocher « Mettre en annexe » et enregistrer. Recharger la page : la case reste cochée.
  5. Demander `GET …/rapport/apercu` (`page.request`). Attendu : statut 200, `content-type` `application/pdf`, et un corps qui commence par `%PDF`.
  6. Générer la version finale et confirmer. La version 1 apparaît avec « Pas encore envoyée » et un lien de téléchargement, qui répond 200 en `application/pdf`.
  7. Marquer la version comme envoyée, avec la date du jour et le destinataire « Secrétaire général ». La page affiche « Envoyée le … à : Secrétaire général ».
  8. Le journal contient « Rapport : version 1 générée » et « envoi de la version 1 noté ».
  9. Fermer la mission. La page est en lecture seule, le bouton de génération et le formulaire d'envoi ont disparu, et le lien de téléchargement reste. Contrôler l'accessibilité.
- [ ] **Step 2 :** lancer le test. Attendu : échec.
- [ ] **Step 3 :** écrire l'ensemble.
- [ ] **Step 4 :** lancer lint, `npm test`, `npm run test:db`, `npx playwright test` et `npm run build`. Attendu : tout passe.
- [ ] **Step 5 :** commit « Ajoute l'onglet Rapport : rédaction, annexes, aperçu, versions finales et envois ».
