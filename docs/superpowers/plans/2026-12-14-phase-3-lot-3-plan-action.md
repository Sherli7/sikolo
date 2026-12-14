# Phase 3, lot 3 — Plan d'action : plan de construction

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** un onglet « Plan d'action » dans la fiche mission. Pour chaque recommandation, le consultant saisit une ou plusieurs actions, chacune avec un responsable, une échéance, un indicateur et un statut. Un tableau les présente dans l'ordre des recommandations, et chaque échéance dépassée y est signalée en toutes lettres.

**Architecture :**
- **Base de données.** Une migration crée la table `actions`. Un déclencheur copie `mission_id` depuis la recommandation et garde la table (mission close, champs protégés). La table a son journal et sa RLS, sur le modèle des recommandations.
- **Logique pure.** `src/lib/audit/plan-action.ts` contient le schéma Zod, le tri des actions et la règle « en retard ».
- **Interface.** Les Server Actions, la page `plan-action`, l'onglet dans `OngletsMission`, et un lien « Ajouter une action » sur chaque carte de recommandation.

**Tech Stack :** Next.js 16, Zod 4, next-intl, Supabase (Postgres, RLS), Vitest, Playwright + axe. Aucune nouvelle dépendance.

**Spec :** `docs/superpowers/specs/2026-12-14-phase-3-audit-design.md` (§ 6.1, § 6.4, § 6.6). Les décisions des lots précédents sont dans `docs/superpowers/decisions-phase-3-lot-1.md` et `docs/superpowers/decisions-phase-3-lot-2.md`.

## Global Constraints

- **Branche.** Le travail se fait sur `phase-3-lot-3`, créée depuis `main`. La fusion attend l'accord de la commanditaire. Aucun push.
- **Accès.** La clé `service_role` n'est jamais utilisée dans `src/`. La RLS est active sur `actions`, avec les mêmes droits que pour les recommandations : rien pour l'anonyme, ses missions pour le consultant, tout pour l'admin.
- **Mission close.** Aucune création, modification ni suppression d'action, pour tous les rôles (`mission_close`). La lecture reste permise.
- **Valeurs** (§ 6.4) :

  | Champ | Règle |
  |---|---|
  | `intitule` | 2 à 300 caractères |
  | `responsable` | 2 à 200 caractères, en texte libre |
  | `echeance` | une date, passée ou future |
  | `indicateur` | 2 à 500 caractères |
  | `statut` | `a_faire` (par défaut), `en_cours`, `faite` ou `abandonnee` |

  Le responsable, l'échéance et l'indicateur sont obligatoires dès la saisie.
- **En retard** : l'échéance est strictement antérieure à la date du jour à Douala (`aujourdhuiADouala`), et le statut n'est ni `faite` ni `abandonnee`. Le retard s'affiche en texte (« En retard »), en plus de la couleur.
- **Tri du tableau** : les actions suivent l'ordre des recommandations (`classerRecommandations` : d'abord le groupe « seul », puis le groupe « direction »). Pour une même recommandation, elles sont triées par échéance croissante, puis par `created_at` croissant.
- **Journal.** Entité `action`, actions `creation`, `modification` et `suppression`, portée `mission`, `details = {}`. Les phrases :
  - « Action ajoutée au plan » ;
  - « Action du plan modifiée » ;
  - « Action retirée du plan ».
- **Textes.** Ils vont dans `messages/fr.json`, sous `espace.planAction.*` et `espace.erreurs.action.*`. Les libellés nouveaux sont ajoutés à `docs/textes-reformules.md`.
- **Accessibilité.** WCAG 2.1 AA. Aucun défilement horizontal de la page à 360 px : le tableau défile dans son propre conteneur, focalisable et nommé.
- **Vérifications et commits.** Comme au lot 2 : `rm -rf .next/dev/types` avant `tsc` ou le build, Docker dans le PATH. Les commits sont en français et se terminent par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Action sur une recommandation d'une autre mission ou invisible.** L'insertion est refusée, que la recommandation soit inexistante (`introuvable`) ou appartienne à une mission d'autrui (RLS). *(Tâche 1.)*
2. **Déplacer une action.** Tout changement de `recommandation_id` ou de `mission_id` par une modification est refusé (`champ_protege` ou droit de colonne). *(Tâche 1.)*
3. **Échéance du jour.** Une échéance égale à aujourd'hui n'est pas en retard ; celle de la veille l'est. Une action faite ou abandonnée n'est jamais en retard. *(Tâche 2.)*
4. **Supprimer une recommandation.** Ses actions disparaissent avec elle, et l'avertissement de suppression le dit. *(Tâches 1 et 3.)*
5. **Tableau à 360 px.** La page ne défile pas horizontalement, et le conteneur du tableau est accessible au clavier. *(Tâche 3, e2e.)*

---

### Task 1 : Migration — table `actions`

**Files:**
- Create: `supabase/migrations/20261214000005_phase3_actions.sql`
- Test: `tests/db/actions.test.ts`

**Interfaces:**
- Produces (SQL) :
  - Table `public.actions (id, recommandation_id → recommandations on delete cascade, mission_id → missions on delete cascade, intitule, responsable, echeance date, indicateur, statut, created_at, updated_at)`. Elle porte les `check` du tableau des valeurs, l'index `(mission_id)` et le déclencheur `maj_updated_at`.
  - Déclencheur `actions_garde` (`before insert or update or delete`, security definer, `search_path=''`) :
    - **à l'insertion**, il lit la recommandation et lève `introuvable` si elle n'existe pas ; sinon, il fixe `new.mission_id` à la mission de la recommandation ;
    - **dans tous les cas**, il lève `mission_close` si cette mission est fermée (`public.mission_fermee`) ;
    - **à la modification**, il lève `champ_protege` si `recommandation_id`, `mission_id` ou `created_at` change.
  - Déclencheur `actions_journal` (`after`), sur le modèle de `recommandations_journal`, avec l'entité `action`.
  - RLS sur le modèle des recommandations, avec `est_consultant_de_mission(mission_id)`. Les droits :
    - `select` et `delete` ;
    - `insert (recommandation_id, intitule, responsable, echeance, indicateur, statut)` ;
    - `update (intitule, responsable, echeance, indicateur, statut)`.

- [ ] **Step 1 : écrire `tests/db/actions.test.ts`.** Il réutilise les fabriques de `tests/db/recommandations.test.ts` (`creerMembre`, `creerMissionDeTest`, la RPC `enregistrer_recommandation`). Les tests :
  - « a crée une action : mission_id copié depuis la recommandation, statut a_faire » ;
  - « responsable, échéance ou indicateur manquant ⇒ refus » : un `insert` sans chacun des trois champs doit renvoyer une erreur ;
  - « statut inconnu ou intitulé d'un caractère ⇒ refus » ;
  - « recommandation inexistante ⇒ introuvable » ;
  - « b, consultant d'une autre mission, ne voit pas les actions de m1 et ne peut ni en créer, ni en modifier, ni en supprimer » ; l'anonyme ne voit rien ; l'admin voit tout ;
  - « changer recommandation_id ou mission_id ⇒ refus » (toute erreur suffit, comme décidé au lot 1) ;
  - « mission close ⇒ insert, update et delete refusés avec mission_close, select permis » ;
  - « supprimer la recommandation supprime ses actions » ;
  - « journal : creation, modification, suppression, details {} sans l'intitulé ».
- [ ] **Step 2 :** lancer `npm run test:db -- tests/db/actions.test.ts`. Attendu : échec (la table n'existe pas).
- [ ] **Step 3 :** écrire la migration, puis l'appliquer avec `npx supabase migration up`.
- [ ] **Step 4 :** lancer `npm run test:db`. Attendu : tout passe (67 tests existants et les nouveaux).
- [ ] **Step 5 :** commit « Ajoute les actions du plan d'action ».

### Task 2 : Logique pure — schéma, retard, tri

**Files:**
- Create: `src/lib/audit/plan-action.ts`
- Test: `tests/unit/plan-action.test.ts`

**Interfaces:**
- Consumes : `classerRecommandations` et `RecommandationListee` (`src/lib/audit/recommandations.ts`).
- Produces :
  - `STATUTS_ACTION = ["a_faire", "en_cours", "faite", "abandonnee"] as const` ; `type StatutAction`.
  - `type ActionListee = { id: string; recommandation_id: string; intitule: string; responsable: string; echeance: string; indicateur: string; statut: StatutAction; created_at: string }`.
  - `schemaAction` (Zod), avec les champs `intitule`, `responsable`, `echeance` (`z.iso.date()`), `indicateur` et `statut` (défaut `a_faire`). Toutes les chaînes sont `trim`, avec les bornes du tableau des valeurs.
  - `estEnRetard(action: Pick<ActionListee, "echeance" | "statut">, aujourdhui: string): boolean`.
  - `ordonnerPlan<R extends Pick<RecommandationListee, "id" | "effet_attendu" | "effort" | "depend_direction" | "created_at">>(recommandations: R[], actions: ActionListee[]): { recommandation: R; action: ActionListee }[]`. Elle range les actions selon le tri des Global Constraints. Une action dont la recommandation est absente est ignorée.

- [ ] **Step 1 : écrire les tests.**
  - `estEnRetard` : on prend `aujourdhui = "2026-12-14"`.

    | Échéance | Statut | Attendu |
    |---|---|---|
    | 2026-12-13 | `a_faire` | vrai |
    | 2026-12-13 | `en_cours` | vrai |
    | 2026-12-14 | `a_faire` | faux |
    | 2026-12-13 | `faite` | faux |
    | 2026-12-13 | `abandonnee` | faux |

  - `ordonnerPlan` : trois recommandations R1 (seul, fort/moyen), R2 (direction, fort/faible) et R3 (seul, fort/faible), avec des actions R1-a (échéance 2027-03-01), R1-b (2027-01-15), R2-a et R3-a. L'ordre attendu est R3-a, R1-b, R1-a, R2-a. Deux actions avec la même échéance sont départagées par `created_at`.
  - `schemaAction` :
    - un responsable vide, un indicateur vide ou une échéance « 2026-02-30 » sont refusés, chacun avec son champ en erreur ;
    - sans `statut`, la valeur obtenue est `a_faire` ;
    - un intitulé de 301 caractères est refusé.
- [ ] **Step 2 :** lancer `npm test -- tests/unit/plan-action.test.ts`. Attendu : échec (le module est introuvable).
- [ ] **Step 3 :** écrire le module.
- [ ] **Step 4 :** lancer `npm test`. Attendu : tout passe.
- [ ] **Step 5 :** commit « Ordonne le plan d'action et repère les échéances dépassées ».

### Task 3 : Onglet Plan d'action

**Files:**
- Create: `src/lib/audit/actions-plan.ts`, qui contient les Server Actions `enregistrerAction(_etat, formData)` et `supprimerAction(_etat, formData)` (`id` présent ⇒ modification ; absent ⇒ création avec `recommandation_id`).
- Create: `src/app/espace/(membre)/missions/[id]/plan-action/page.tsx`, `formulaire-action.tsx` et `ligne-action.tsx`.
- Modify: `src/components/espace/onglets-mission.tsx`, avec l'onglet `plan-action` et son libellé « Plan d'action ».
- Modify: `src/app/espace/(membre)/missions/[id]/recommandations/carte-recommandation.tsx`, avec deux ajouts :
  - le lien « Ajouter une action », visible si la mission est ouverte, vers `plan-action?recommandation=<id>#nouvelle-action` ;
  - la ligne « Actions prévues : N ».
- Modify: `messages/fr.json` (`espace.recommandations.avertissement`), dont le texte devient : « La recommandation, ses liens et ses actions seront supprimés définitivement. »
- Modify: `src/components/espace/journal.tsx` et `messages/fr.json` (`espace.journal.actions.*_action`, `espace.missions.onglets.planAction`, `espace.planAction.*`, `espace.erreurs.action.*`).
- Modify: `docs/textes-reformules.md`.
- Test: `tests/e2e/espace/plan-action.spec.ts` ; `tests/e2e/espace/accessibilite.spec.ts` (ajouter `plan-action` pour une mission existante et pour une mission inexistante).

**Interfaces:**
- Consumes : `schemaAction`, `ordonnerPlan`, `estEnRetard`, `STATUTS_ACTION` (tâche 2) ; `classerRecommandations` ; `Retour` et `SuppressionConfirmee` (`@/components/espace/audit-commun`) ; `aujourdhuiADouala`.

**Page :**
- **En-tête.** On trouve dans l'ordre :
  - le titre h1 ;
  - les onglets ;
  - une phrase d'introduction ;
  - si la mission est ouverte, une section « Nouvelle action » (`id="nouvelle-action"`) qui contient :
    - un `select` « Recommandation », avec les recommandations dans l'ordre du classement, présélectionné par `?recommandation=` ;
    - le formulaire.
- **Tableau** `<table>`, avec la légende « Plan d'action ». Les colonnes : Recommandation, Action, Responsable, Échéance, Indicateur, Statut, et Gestes si la mission est ouverte.
  - La cellule Échéance affiche la date au format `formaterDate`, suivie de « En retard » en gras si `estEnRetard`.
  - Le statut s'affiche en toutes lettres : « À faire », « En cours », « Faite », « Abandonnée ».
  - Le tableau est dans un `div` `overflow-x-auto` avec `role="region"`, `tabIndex={0}` et `aria-labelledby` vers la légende.
- **Cas vides.**
  - Sans recommandation, la page affiche : « Ajoutez d'abord une recommandation dans l'onglet Recommandations. », sans formulaire.
  - Sans action, elle affiche : « Aucune action pour l'instant. »
- **Modifier.** La ligne s'ouvre en formulaire dans une ligne pleine largeur juste en dessous. Le statut y est un `select`. Le focus revient sur le bouton « Modifier » après l'enregistrement.
- **Mission close.** La page affiche le bandeau « Lecture seule : mission close. » et aucun geste.

- [ ] **Step 1 : écrire `tests/e2e/espace/plan-action.spec.ts`**, sur le modèle de `recommandations.spec.ts`.
  1. On prépare une mission avec trois recommandations, créées par la RPC : R1 (seul, fort/moyen), R2 (direction, fort/faible) et R3 (seul, fort/faible).
  2. Sur la carte R1 de l'onglet Recommandations, cliquer « Ajouter une action ». On arrive sur Plan d'action, avec R1 présélectionnée.
  3. Saisir l'action A1 sur R1 : responsable « Chargée de communication », échéance hier, indicateur « Une publication par semaine ». La ligne affiche « En retard ».
  4. Saisir l'action A2 sur R3, puis l'action A3 sur R2 (toutes deux avec une échéance dans un mois). Les lignes doivent apparaître dans l'ordre A2, A1, A3.
  5. Envoyer le formulaire avec le responsable vide : l'erreur « Indiquez le responsable » est affichée et reliée au champ.
  6. Modifier A1 en statut « Faite ». « En retard » disparaît et la ligne affiche « Faite ».
  7. Supprimer A3 après confirmation. Le journal (onglet Suivi) contient « Action ajoutée au plan » et « Action retirée du plan ».
  8. Fermer la mission (admin) : la page est en lecture seule et n'affiche aucun bouton « Modifier ».
  9. Contrôler l'accessibilité avec `verifierAccessibilite` (axe, et 360 px sans défilement horizontal) sur la page vide, puis sur la page remplie, puis sur la page close.
- [ ] **Step 2 :** lancer `npx playwright test tests/e2e/espace/plan-action.spec.ts`. Attendu : échec (l'onglet est introuvable).
- [ ] **Step 3 :** écrire les actions, les textes, l'onglet, le journal, la page et les composants. Ajouter les chemins au test d'accessibilité.
- [ ] **Step 4 :** lancer `npm run lint`, `npm test`, `npm run test:db` et `npx playwright test`. Attendu : tout passe. Si le test `parametres` échoue, le relancer seul.
- [ ] **Step 5 :** commit « Ajoute l'onglet Plan d'action à la fiche mission ».
