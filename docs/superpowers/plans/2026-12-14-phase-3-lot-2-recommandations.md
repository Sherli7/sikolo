# Phase 3, lot 2 — Recommandations : plan de construction

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** un onglet « Recommandations » dans la fiche mission. Le consultant y décrit chaque recommandation (effet attendu, effort, dépendance à une décision de la direction) et la rattache aux observations qui la fondent. La liste est classée automatiquement selon la règle de la méthode.

**Architecture :**
- **Base de données.** Une migration crée `recommandations` et la table de lien `recommandation_observations`, avec des garde-fous (mission ouverte, même mission), le journal et la RLS.
- **Enregistrement atomique.** Une fonction SQL `enregistrer_recommandation`, aux droits de l'appelant, enregistre la recommandation et ses liens en une seule transaction.
- **Logique pure.** Le classement et le schéma Zod vivent dans `src/lib/audit/`. Le rapport du lot 4 réutilisera le même classement.
- **Interface.** Server Actions, une page, et l'onglet ajouté à `OngletsMission`.

**Tech Stack :** Next.js 16, Zod 4, next-intl, Supabase (Postgres, RLS), Vitest, Playwright + axe. Aucune nouvelle dépendance.

**Spec :** `docs/superpowers/specs/2026-12-14-phase-3-audit-design.md` (§ 6.1, § 6.3). S'y ajoutent les décisions du lot 1 consignées dans `docs/superpowers/decisions-phase-3-lot-1.md`.

## Global Constraints

- **Branche.** Travail sur `phase-3-lot-2`, créée depuis `main`. Fusion seulement avec l'accord de la commanditaire. Aucun push.
- **Accès.** La clé `service_role` n'est jamais utilisée dans `src/`. La RLS est active sur les deux nouvelles tables, avec les mêmes droits que les observations :

  | Qui | Droits |
  |---|---|
  | Anonyme | rien |
  | Consultant | ses missions (`est_consultant_de_mission`) |
  | Admin | tout |

- **Mission close.** Aucune création, modification ni suppression de recommandation ou de lien (code `mission_close`), pour tous les rôles. La lecture reste permise.
- **Liens.** Une observation liée doit appartenir à la même mission que la recommandation, sinon le code `mission_differente` est renvoyé. Supprimer une observation supprime ses liens ; la recommandation reste.
- **Valeurs** :

  | Champ | Valeurs |
  |---|---|
  | `effet_attendu`, `effort` | `faible`, `moyen` ou `fort` |
  | `intitule` | 2 à 200 caractères |
  | `description` | 0 à 4000 caractères |
  | `depend_direction` | booléen, faux par défaut |

- **Classement**, fonction pure : le groupe « service seul » (`depend_direction = faux`) passe avant le groupe « direction ». Dans chaque groupe, on trie par effet du plus fort au plus faible, puis par effort du plus faible au plus fort, puis par `created_at` croissant. Il n'y a pas de classement manuel.
- **Libellés**, à valider :
  - groupe 1 : « Actions que le service peut conduire seul » ;
  - groupe 2 : « Actions qui demandent une décision de la direction » ;
  - case du formulaire : « Dépend d'une décision de la direction ».
- **Journal.** Entité `recommandation`, actions `creation`, `modification` et `suppression`, portée `mission`, `details = {}`. L'intitulé et la description n'y figurent jamais. Phrases :
  - « Recommandation ajoutée » ;
  - « Recommandation modifiée » ;
  - « Recommandation supprimée ».
- **Textes.** Ils vont dans `messages/fr.json`, sous `espace.recommandations.*`. La garde `tests/unit/messages.test.ts` doit rester verte. Les nouveaux libellés vont dans `docs/textes-reformules.md`.
- **Accessibilité.** WCAG 2.1 AA, pas de défilement horizontal à 360 px. Effet, effort et groupe sont toujours écrits en toutes lettres.
- **Vérifications.** Avant `tsc` ou build : `rm -rf .next/dev/types`. Docker et Supabase local doivent tourner (ajouter `/c/Users/Sherl/AppData/Local/Programs/DockerDesktop/resources/bin` au PATH).
- **Commits.** Atomiques, en français, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Observation d'une autre mission.** Lier à une recommandation de la mission M1 une observation de M2, même quand le consultant est le même sur les deux missions : refus `mission_differente`, et aucun lien partiel enregistré. *(Tâche 1 : test de base.)*
2. **Échec au milieu de l'enregistrement.** Un des liens est refusé : la recommandation n'est ni créée ni modifiée (atomicité). *(Tâche 1 : test « liens refusés ⇒ rien n'est enregistré ».)*
3. **Ex aequo dans le classement.** Deux recommandations ont le même effet et le même effort : la plus ancienne passe en premier, et l'ordre reste stable d'un affichage à l'autre. *(Tâche 2 : test unitaire.)*
4. **Observation supprimée.** Une observation liée est supprimée : la recommandation reste et n'affiche plus ce constat. *(Tâche 1 : test de base.)*
5. **Mission close.** La page passe en lecture seule et aucun bouton de modification ne s'affiche. *(Tâche 3 : e2e.)*

---

### Task 1 : Migration — recommandations, liens, enregistrement atomique

**Files:**
- Create: `supabase/migrations/20261214000003_phase3_recommandations.sql`
- Modify: `src/lib/espace/erreurs.ts` (ajouter `mission_differente`)
- Modify: `tests/db/comptes.ts` (supprimer aussi les recommandations des comptes de test, comme pour les observations, si la table existe)
- Test: `tests/db/recommandations.test.ts`

**Interfaces:**
- Produces (SQL) :
  - Table `public.recommandations`, colonnes du § 6.3 ; `mission_id` en `on delete cascade` ; `updated_at` maintenu par `maj_updated_at`.
  - Table `public.recommandation_observations (recommandation_id uuid, observation_id uuid, primary key (recommandation_id, observation_id))`, les deux clés étrangères en `on delete cascade`.
  - Fonction `public.enregistrer_recommandation(p_id uuid, p_mission uuid, p_intitule text, p_description text, p_effet text, p_effort text, p_depend boolean, p_observations uuid[]) returns uuid`, en `security invoker` et `search_path=''` :
    - si `p_id` est nul, elle crée la recommandation sur `p_mission` ; sinon, elle modifie la recommandation `p_id`, et `p_mission` est ignoré ;
    - elle remplace ensuite tous les liens par `p_observations` ;
    - elle renvoie l'identifiant ;
    - si la recommandation n'est pas visible (0 ligne modifiée), elle lève `introuvable`.
  - Déclencheur `recommandations_garde` (security definer, sur le modèle de `observations_garde`) : il refuse `mission_close` et le changement de `mission_id` (`champ_protege`).
  - Déclencheur `recommandation_observations_garde` (security definer) : il refuse `mission_close` et `mission_differente`. Il laisse passer quand la recommandation n'existe plus (cascade).
  - Journal : `recommandations_journal`, après insert, update ou delete.
  - RLS :
    - `recommandations` : select, insert, update et delete si `est_consultant_de_mission(mission_id)`. Droits par colonne : insert de `mission_id, intitule, description, effet_attendu, effort, depend_direction` ; update des mêmes colonnes, sauf `mission_id`.
    - `recommandation_observations` : select, insert et delete si `exists (select 1 from public.recommandations r where r.id = recommandation_id and public.est_consultant_de_mission(r.mission_id))`. Pas d'update.
- Produces (TS) : `"mission_differente"` dans `CODES_REFUS`.

- [ ] **Step 1 : Écrire les tests qui échouent.** Mise en place : un admin, les consultants A et B, les missions M1 et M2 de A (`creerMissionDeTest`), et des observations o1 et o2 sur M1, o3 sur M2. Les tests appellent `a.client.rpc("enregistrer_recommandation", …)` :
  - `A crée une recommandation liée à o1 et o2 ; lit les liens ; la modifie en ne gardant que o2`
  - `observation d'une autre mission (o3) : refus mission_differente et rien n'est enregistré` (ni recommandation, ni lien)
  - `B ne voit ni les recommandations ni les liens de A ; anonyme ne voit rien ; B ne peut pas appeler la fonction sur la recommandation de A (introuvable)`
  - `effet ou effort inconnu : refus` (contrainte check)
  - `mission close : création, modification, suppression et liens refusés avec mission_close, même pour l'admin ; lecture permise`
  - `supprimer o1 retire le lien, la recommandation reste`
  - `journal : creation, modification, suppression en portée mission, details = {}, sans l'intitulé`
- [ ] **Step 2 : Lancer et vérifier l'échec.** Commande : `npm run test:db -- tests/db/recommandations.test.ts`. Attendu : FAIL (fonction ou table absente).
- [ ] **Step 3 : Écrire la migration et ajouter le code de refus.** L'appliquer avec `npx supabase migration up`.
- [ ] **Step 4 : Vérifier.** Commande : `npm run test:db`. Attendu : tout PASS (59 tests existants et les nouveaux).
- [ ] **Step 5 : Commit.** Message : « Ajoute les recommandations et leurs liens aux observations ».

### Task 2 : Classement et validation

**Files:**
- Create: `src/lib/audit/recommandations.ts`
- Test: `tests/unit/recommandations.test.ts`

**Interfaces:**
- Produces :
  - `NIVEAUX_EFFET = ["faible", "moyen", "fort"] as const` ; `type Intensite = (typeof NIVEAUX_EFFET)[number]`
  - `type RecommandationListee = { id: string; intitule: string; description: string; effet_attendu: Intensite; effort: Intensite; depend_direction: boolean; created_at: string; observations: { id: string; niveau: Niveau; observe_le: string; nature: Nature; constat: string }[] }`
  - `classerRecommandations<T extends Pick<RecommandationListee, "effet_attendu" | "effort" | "depend_direction" | "created_at">>(liste: T[]): { seul: T[]; direction: T[] }`. La fonction est générique pour que le lot 4 puisse la réutiliser.
  - `schemaRecommandation` : Zod sur `{ intitule, description, effet_attendu, effort, depend_direction, observations }`, où :
    - `depend_direction` reçoit `"on"` ou une valeur absente, et donne un booléen ;
    - `observations` est un tableau de chaînes, chacune un uuid (lu par `formData.getAll("observations")`).
  - `extrait(constat: string, max = 120): string` : coupe le texte à une frontière de mot et ajoute « … » s'il dépasse `max`.

- [ ] **Step 1 : Écrire les tests qui échouent :**
  - classement de six recommandations couvrant les deux groupes, les trois effets et les trois efforts, avec un ex aequo départagé par `created_at`. L'ordre attendu est écrit en dur dans le test ;
  - les deux groupes sont toujours présents, même vides ;
  - schéma : refus d'un intitulé d'un caractère, de 201 caractères, d'une description de 4001 caractères, d'un effet `"enorme"`, d'une observation `"pas-un-uuid"` ; `depend_direction` absent donne `false`, `"on"` donne `true` ; `observations` vide est accepté ;
  - `extrait` : texte court inchangé ; texte de 300 caractères coupé à au plus 121 caractères, terminé par « … », sans couper un mot.
- [ ] **Step 2 : Lancer et vérifier l'échec.** Commande : `npm test -- tests/unit/recommandations.test.ts`. Attendu : FAIL (module introuvable).
- [ ] **Step 3 : Implémenter `src/lib/audit/recommandations.ts`.** Les rangs sont : effet fort = 0, moyen = 1, faible = 2 ; effort faible = 0, moyen = 1, fort = 2.
- [ ] **Step 4 : Vérifier.** Commande : `npm test`. Attendu : PASS (192 tests existants et les nouveaux).
- [ ] **Step 5 : Commit.** Message : « Classe les recommandations selon l'effet, l'effort et la décision de la direction ».

### Task 3 : Actions, onglet et page Recommandations

**Files:**
- Create: `src/lib/audit/actions-recommandations.ts` (`"use server"`) :
  - `enregistrerRecommandation(_etat, formData)` : champs `id` (facultatif), `mission_id` et ceux du schéma ; appelle la fonction SQL ; messages `ajoutee` ou `enregistree` ;
  - `supprimerRecommandation(_etat, formData)` : supprime par `id` ; message `supprimee`.
- Modify: `src/components/espace/onglets-mission.tsx` (onglet `recommandations` → `/recommandations`) et `messages/fr.json` (`espace.missions.onglets.recommandations` : « Recommandations »)
- Create: `src/app/espace/(membre)/missions/[id]/recommandations/page.tsx`. Serveur : il lit la mission, les recommandations avec `recommandation_observations(observations(id, niveau, observe_le, nature, constat))`, et les observations de la mission pour les cases à cocher. Il range ensuite avec `classerRecommandations`.
- Create: `src/app/espace/(membre)/missions/[id]/recommandations/formulaire-recommandation.tsx` (client). Champs :
  - intitulé, description ;
  - effet et effort, en boutons radio ;
  - la case « Dépend d'une décision de la direction » ;
  - un `fieldset` par niveau, avec une case par observation (libellé : date, nature, extrait).

  Il exporte `AjoutRecommandation`, sur le modèle d'`AjoutObservation`.
- Create: `src/app/espace/(membre)/missions/[id]/recommandations/carte-recommandation.tsx` (client) : un `article` avec `h3` intitulé, une ligne « Effet attendu : fort · Effort : faible » en texte, la description, la liste « Constats liés » (niveau, date, nature, extrait), et en mission ouverte les boutons Modifier et Supprimer.
- Move: `src/app/espace/(membre)/missions/[id]/audit/commun.tsx` → `src/components/espace/audit-commun.tsx`, réutilisé par les deux pages (mettre à jour les imports de l'onglet Audit).
- Modify: `src/components/espace/journal.tsx` (entité `recommandation` → `creation_recommandation`, `modification_recommandation`, `suppression_recommandation`), `messages/fr.json`, `docs/textes-reformules.md`
- Test: `tests/e2e/espace/recommandations.spec.ts` ; `tests/e2e/espace/accessibilite.spec.ts` (ajouter `/espace/missions/{id}/recommandations` pour l'admin et le consultant, et la version `INEXISTANTE` pour le consultant)

**Interfaces :**
- Consumes : `enregistrer_recommandation`, `mission_differente` (tâche 1) ; `classerRecommandations`, `schemaRecommandation`, `extrait`, `RecommandationListee` (tâche 2) ; `SuppressionConfirmee`, `Retour` (déplacés).

**Textes de la page :**
- `h2` des groupes : les deux libellés de groupe des Global Constraints.
- Un groupe vide affiche « Aucune recommandation dans ce groupe. ».
- Sans aucune observation sur la mission, le formulaire l'indique en texte (« Aucune observation à lier pour l'instant. »).

- [ ] **Step 1 : Écrire le test e2e qui échoue :** `recommandations : classement, liens, modification, suppression, mission close`. Mise en place : consultante A, mission ouverte, deux observations insérées par `a.client` (niveau 1 « Personne n'a les codes du compte Facebook. », niveau 2 « Dernière actualité le 10 août. »). Déroulé :
  1. Ouvrir l'onglet « Recommandations » ; les deux `h2` de groupe sont visibles.
  2. Créer R1 : « Rédiger un plan de publication », effet fort, effort moyen, liée à l'observation de niveau 2.
  3. Créer R2 : « Récupérer les accès du compte Facebook », effet fort, effort faible, case direction cochée, liée à l'observation de niveau 1.
  4. Créer R3 : « Publier l'agenda des examens », effet fort, effort faible, sans case direction.
  5. Vérifier l'ordre des `h3` dans le groupe « service seul » : R3 puis R1. R2 est dans le groupe « direction ». La carte de R1 affiche « Dernière actualité le 10 août. » sous « Constats liés ».
  6. Modifier R1 en effort faible : R1 passe devant R3 (ex aequo, R1 plus ancienne).
  7. Supprimer R3 avec confirmation : elle disparaît.
  8. Le journal de l'onglet Suivi contient « Recommandation ajoutée ».
  9. L'admin clôt la mission : en lecture seule, plus aucun bouton « Ajouter une recommandation ».
  10. Accessibilité (axe, 360 px) avant et après la clôture.
- [ ] **Step 2 : Lancer et vérifier l'échec.** Commande : `npx playwright test tests/e2e/espace/recommandations.spec.ts`. Attendu : FAIL (pas d'onglet « Recommandations »).
- [ ] **Step 3 : Implémenter** les actions, l'onglet, la page, les composants, le déplacement de `commun.tsx`, le journal et les textes.
- [ ] **Step 4 : Vérifier.** Commandes : `npm run lint`, `npm test`, `npm run test:db`, `npx playwright test`. Attendu : lint 0 erreur, tout PASS. Le test `parametres` est instable de longue date : s'il échoue, le relancer seul et le noter.
- [ ] **Step 5 : Commit.** Message : « Ajoute l'onglet Recommandations à la fiche mission ».
