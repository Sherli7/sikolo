# Phase 4, lot 2 — Espace du client : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ouvrir à un compte client un espace en lecture seule où il suit le plan d'action de ses missions visibles et télécharge les versions du rapport mises à sa disposition, sans jamais pouvoir lire autre chose, même par appel direct à la base.

**Architecture:** Le client n'a aucune politique sur les tables. Six fonctions `security definer` (approche B de la conception) lui renvoient exactement ce que ses pages montrent ; une politique de stockage, adossée à l'une d'elles, lui permet de signer l'URL d'une version mise à disposition. Côté Next.js, un groupe de routes `(client)` sous `/espace/client`, avec sa propre vérification de session ; les pages de l'équipe renvoient un client vers son espace, et inversement.

**Tech Stack:** Next.js 16 (App Router, Server Actions), Supabase (RPC, RLS, Storage), next-intl, Vitest (`npm test`, `npm run test:db`), Playwright + axe.

**Spec:** `docs/superpowers/specs/2026-12-15-phase-4-espace-client-design.md` (§ 1, § 2 anti-objectifs, § 5.3, § 5.4, § 5.5, § 6 lot 2) ; point reporté 4 de `docs/superpowers/decisions-phase-4-lot-1.md`.

## Global Constraints

- Lint et build verts après chaque tâche ; commits atomiques en français, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- RLS sur toutes les tables ; accès minimal. Toute fonction `security definer` a `set search_path = ''` ; `revoke all ... from public, anon` puis `grant execute ... to authenticated`.
- `service_role` jamais utilisée pour le client : toutes ses lectures passent par sa session.
- Ne jamais lancer `npx supabase db reset` : nouvelle migration puis `npx supabase migration up`.
- Textes dans `messages/fr.json` (namespace `client`), jamais « mémoire », « hypothèse », « à confirmer », Bertoua ni UBe ; libellés ajoutés à `docs/textes-reformules.md`.
- WCAG 2.1 AA, 360 px de large sans défilement horizontal, analyse axe sans violation sur chaque page client.
- « En retard » : échéance antérieure à la date du jour **à Douala**, statut ni `faite` ni `abandonnee` (règle de `estEnRetard`), et **jamais** sur une mission close (décision du 15 décembre).
- Le plan n'est montré qu'à partir de la première version mise à disposition (décision du 15 décembre).

## Review Focus

1. Un client appelle directement, avec la clé publique, une fonction client sur une mission d'une autre institution, une mission non visible, ou une mission visible sans version disponible (pour le plan) → résultat vide, sans erreur qui révèle l'existence. (Tests DB, tâche 1.)
2. Un client tente de signer l'URL d'une version **non** mise à disposition (même mission visible), ou d'une version retirée → refus. (Test DB, tâche 1.)
3. Un compte client **désactivé** dont le jeton est encore valide → les fonctions ne renvoient rien. (Test DB, tâche 1.)
4. Un membre de l'équipe ouvre `/espace/client`, ou un client ouvre une page de l'équipe → chacun est renvoyé vers son propre espace, sans boucle. (E2E, tâche 2.)
5. Recommandation sans action, ou mission close avec des échéances passées → la recommandation apparaît avec « Aucune action prévue. » ; aucune mention « En retard » sur la mission close. (Tests DB et e2e, tâches 1 et 3.)

---

### Task 1: Fonctions de lecture du client et accès au stockage

**Files:**
- Create: `supabase/migrations/20261216000004_phase4_lecture_client.sql`
- Test: `tests/db/espace-client.test.ts`

**Interfaces:**
- Produces (toutes `stable`, `security definer`, `search_path = ''`, exécutables par `authenticated`) :
  - `client_institution() returns uuid` — institution du profil appelant s'il est **actif** et de rôle `client`, sinon `null`. Socle de toutes les autres.
  - `client_profil() returns table (nom text, email text, institution text)` — une ligne pour un client actif, aucune sinon.
  - `client_missions() returns table (id uuid, titre text, etat text, date_debut date, date_fin date, cloturee_le timestamptz, versions int, plan_disponible boolean, actions_total int, actions_faites int, actions_en_retard int)` — missions `visible_client` de son institution, triées par `date_debut` décroissante puis titre. `plan_disponible = versions > 0` ; si faux, `actions_total`, `actions_faites`, `actions_en_retard` valent `null`. `actions_en_retard` vaut 0 sur une mission close. `actions_faites` ne compte que le statut `faite`.
  - `client_plan(p_mission uuid) returns jsonb` — `null` si la mission n'est pas visible pour lui ou n'a aucune version disponible ; sinon un tableau ordonné `[{ id, intitule, groupe: "seul"|"direction", actions: [{ id, intitule, responsable, echeance, indicateur, statut, en_retard }] }]`. Ordre des recommandations : groupe `seul` puis `direction` ; dans chaque groupe effet `fort`>`moyen`>`faible`, puis effort `faible`<`moyen`<`fort`, puis `created_at` (même règle que `classerRecommandations`). Actions par échéance puis `created_at`. `en_retard` selon les Global Constraints. Aucun autre champ (pas de description, d'effet, d'effort, de lien vers les constats).
  - `client_rapports(p_mission uuid) returns table (id uuid, version int, genere_le timestamptz, taille int, disponible_le timestamptz, chemin_stockage text)` — versions mises à disposition d'une mission visible de son institution, par version décroissante.
  - `client_peut_lire_rapport(p_chemin text) returns boolean` — vrai si le chemin est celui d'une version mise à disposition d'une mission visible de son institution.
- Produces: politique `storage.objects` « rapports : lecture client des versions disponibles » (`select`, bucket `rapports`, `public.client_peut_lire_rapport(name)`).
- Produces: `mission_ouverte(m)` et `mission_fermee(m)` (`create or replace`) ne répondent qu'à l'équipe ou au système : condition `(auth.uid() is null or public.est_equipe()) and exists (...)` (point reporté 4 du lot 1).

- [ ] **Step 1: Write the failing DB tests** in `tests/db/espace-client.test.ts`. Mise en place : consultant `a` ; institution `I1` avec mission visible `mv` (2 recommandations du groupe `seul` d'effets `moyen` et `fort`, 1 recommandation `direction` sans action ; actions dont une échéance hier `a_faire`, une `faite`), mission non visible `mn` de `I1`, mission visible `mautre` d'une autre institution `I2` ; versions créées comme dans `tests/db/rapports-client.test.ts` ; client `c1` de `I1`, client `c2` de `I2`. Tests :
  - `« client_profil renvoie nom, e-mail et institution ; rien pour un membre de l'équipe »`.
  - `« avant toute mise à disposition : mv listée avec plan_disponible faux et compteurs nuls ; client_plan(mv) est null »`.
  - `« après mise à disposition de la version 1 : compteurs exacts (total, faites, en retard = 1) et plan dans l'ordre fort puis moyen, puis le groupe direction avec actions [] »` — assertion sur la suite des intitulés et sur `en_retard` de chaque action.
  - `« seules mv est listée : ni mn (non visible), ni mautre (autre institution) ; client_plan et client_rapports renvoient null / [] pour mn et mautre »`.
  - `« client_rapports ne liste que les versions mises à disposition, sans version retirée »`.
  - `« stockage : c1 signe l'URL de la version disponible ; refus pour une version non disponible de mv, pour une version retirée, et pour c2 »` (`storage.from("rapports").createSignedUrl(chemin, 60)` → `error` non nul dans les cas refusés).
  - `« mission close : actions_en_retard = 0 et en_retard faux partout »` (fermer `mv` par la connexion d'administration, puis la rouvrir en fin de test).
  - `« compte client désactivé : client_profil, client_missions vides, client_plan null »` (passer `actif = false` par la connexion d'administration).
  - `« un client n'obtient rien des tables ni des aides de l'équipe »` : `select` sur `missions`, `recommandations`, `actions`, `rapports`, `rapports_client`, `observations`, `pieces_jointes`, `notes_internes`, `journal_activite`, `institutions` → `[]` ; `rpc("mission_ouverte", { m: mv })` et `rpc("mission_fermee", ...)` → `false` ; `est_consultant_de_mission` et `institution_liee` → `false`.
  - `« un membre de l'équipe n'obtient rien des fonctions client »` : `a.client.rpc("client_missions")` → `[]`.

- [ ] **Step 2: Run and verify RED**

Run: `npm run test:db -- tests/db/espace-client.test.ts`
Expected: FAIL (fonctions absentes).

- [ ] **Step 3: Write the migration** with the functions, the storage policy and the change to `mission_ouverte`/`mission_fermee`. Date du jour : `(now() at time zone 'Africa/Douala')::date`. Apply: `npx supabase migration up`.

- [ ] **Step 4: Run and verify GREEN**

Run: `npm run test:db`
Expected: PASS, y compris les fichiers existants (les politiques et déclencheurs de l'équipe utilisent toujours `mission_ouverte`/`mission_fermee`).

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20261216000004_phase4_lecture_client.sql tests/db/espace-client.test.ts
git commit -m "Ajoute les fonctions de lecture de l'espace client et l'accès à ses rapports"
```

---

### Task 2: Session, routage et gabarit du client

**Files:**
- Modify: `src/lib/espace/session.ts`, `src/lib/espace/navigation.ts`, `messages/fr.json`, `tests/e2e/comptes.ts`
- Create: `src/app/espace/(client)/layout.tsx`, `src/app/espace/(client)/client/page.tsx` (accueil minimal, complété en tâche 3), `src/app/espace/(client)/client/mon-compte/{page.tsx,actions.ts}`
- Test: `tests/e2e/espace/client.spec.ts`, `tests/e2e/espace/accessibilite.spec.ts`

**Interfaces:**
- Consumes: `client_profil()` (tâche 1).
- Produces in `session.ts`:
  - `type ClientConnecte = { id: string; nom: string; email: string; institution: string }` ;
  - `clientConnecte = cache(async (): Promise<ClientConnecte | null>)` — `getUser()` puis `rpc("client_profil")` ;
  - `exigerClient(): Promise<ClientConnecte>` — client → le renvoie ; membre de l'équipe → `redirect("/espace")` ; sinon `redirect("/espace/connexion")` ;
  - `exigerMembre()` modifié : si pas de membre mais un client connecté → `redirect("/espace/client")`.
- Produces in `navigation.ts`: `LIENS_CLIENT: { href: string; cle: string }[]` = `[{ href: "/espace/client", cle: "missions" }, { href: "/espace/client/mon-compte", cle: "monCompte" }]` (clés sous `client.navigation`), compatible avec `NavigationEspace` (adapter son type de prop si besoin).
- Produces in `tests/e2e/comptes.ts`: `seConnecterClient(page, membre)` — comme `seConnecter`, mais attend l'URL `/espace/client`.

- [ ] **Step 1: Write the failing e2e tests** in `tests/e2e/espace/client.spec.ts` :
  - `« un client connecté arrive dans son espace et ne voit pas celui de l'équipe »` : `c = creerMembre({ role: "client", institution })` ; connexion → URL `/espace/client`, `h1` « Vos missions », en-tête « Connecté en tant que {nom} » et le nom de l'institution ; navigation « Espace client » avec « Mes missions » et « Mon compte » ; `goto("/espace/missions")`, `goto("/espace")` et `goto("/espace/utilisateurs")` → URL `/espace/client`.
  - `« un membre de l'équipe qui ouvre l'espace client revient au sien »` : consultant → `goto("/espace/client")` → URL `/espace`.
  - `« le client change son mot de passe »` : « Mon compte » → « Nouveau mot de passe », « Confirmer le mot de passe », bouton « Enregistrer le mot de passe » → statut « Mot de passe enregistré. » ; déconnexion → `/espace/connexion` ; reconnexion avec le nouveau mot de passe → `/espace/client`.
  - Dans `accessibilite.spec.ts`, ajouter un parcours client : `/espace/client` et `/espace/client/mon-compte`, axe sans violation et 360 px.

Run: `npx playwright test tests/e2e/espace/client.spec.ts` → Expected: FAIL.

- [ ] **Step 2: Implement** les fonctions de session, le gabarit `(client)/layout.tsx` (même structure que `(membre)/layout.tsx` : lien d'évitement, `Suspense`, en-tête avec logo, « Espace client », nom de l'institution, « Connecté en tant que {nom} », bouton « Se déconnecter », `NavigationEspace` avec `LIENS_CLIENT` et le libellé « Espace client »), l'accueil minimal (titre « Vos missions »), « Mon compte » (adresse e-mail, réutiliser `FormulaireMotDePasse` avec une action `changerMotDePasseClient` qui appelle `exigerClient` puis `auth.updateUser`). La connexion et la définition du mot de passe gardent `redirect("/espace")` : c'est `exigerMembre` qui renvoie le client vers son espace. Textes sous `client.*` : `titre` « Espace client », `navigation.{nom:"Espace client", missions:"Mes missions", monCompte:"Mon compte"}`, `accueil.titre` « Vos missions », `monCompte.{titre:"Mon compte", motDePasseTitre:"Changer de mot de passe"}`.

Run: `npx playwright test tests/e2e/espace/client.spec.ts tests/e2e/espace/accessibilite.spec.ts tests/e2e/espace/connexion.spec.ts` → Expected: PASS. Puis `npm run lint`, `npm test`, build → verts.

- [ ] **Step 3: Commit**

```bash
git add src messages tests
git commit -m "Ouvre l'espace client : connexion, gabarit, mon compte et renvois entre espaces"
```

---

### Task 3: Missions, plan d'action et rapports du client

**Files:**
- Create: `src/lib/client/lecture.ts`, `src/app/espace/(client)/client/missions/[id]/page.tsx`
- Modify: `src/app/espace/(client)/client/page.tsx`, `messages/fr.json`, `docs/textes-reformules.md`
- Test: `tests/unit/client-lecture.test.ts`, `tests/e2e/espace/client.spec.ts`, `tests/e2e/espace/accessibilite.spec.ts`

**Interfaces:**
- Consumes: `client_missions`, `client_plan`, `client_rapports` (tâche 1) ; `exigerClient` (tâche 2) ; `DUREE_URL_SIGNEE`, `formaterDate`, `formaterDateHeure`, `estUuid`.
- Produces in `src/lib/client/lecture.ts` (`import "server-only"`) :
  - types `MissionClient`, `RecommandationClient`, `ActionClient`, `RapportClient` (champs des fonctions SQL) ;
  - `lireMissions(supabase): Promise<MissionClient[]>` ;
  - `lirePlan(supabase, missionId): Promise<RecommandationClient[] | null>` — valide la forme du JSON par un schéma Zod (`schemaPlanClient`, exporté pour le test) et renvoie `null` si invalide ;
  - `lireRapports(supabase, missionId): Promise<(RapportClient & { url: string | null })[]>` — signe les URL (`createSignedUrls`, `DUREE_URL_SIGNEE`) avec la session du client.

- [ ] **Step 1: Write the failing unit test** `tests/unit/client-lecture.test.ts` : `schemaPlanClient` accepte un plan conforme (une recommandation `seul` avec une action, une `direction` sans action) et refuse un statut inconnu, un groupe inconnu et un champ manquant.

Run: `npm test -- tests/unit/client-lecture.test.ts` → Expected: FAIL ; implémenter `lecture.ts` ; → PASS.

- [ ] **Step 2: Write the failing e2e test** `« le client suit son plan et télécharge sa version »` dans `client.spec.ts`. Mise en place par l'API (comme `tests/db/rapports-client.test.ts`) : consultant `a`, mission de test rendue visible, une recommandation `seul` avec deux actions (l'une échéance hier `a_faire`, l'autre `faite`), une recommandation `direction` sans action, une version 1 au contenu `%PDF…` non encore mise à disposition ; client `c` de l'institution. Puis :
  - accueil : une carte (article titré par le titre de la mission) avec « En cours », « Plan d’action disponible avec le rapport. » et aucun compteur ;
  - page de la mission (lien depuis la carte) : « Aucun rapport n’est encore disponible. » et « Le plan d’action sera disponible avec le rapport. » ;
  - mise à disposition de la version 1 par `a` (API) ; rechargement :
    - accueil : « 1 action faite sur 2 », « 1 en retard », « 1 rapport disponible » ;
    - page de la mission : lien « Télécharger la version 1 (PDF) » dont la requête renvoie 200, `application/pdf`, corps commençant par `%PDF` ; titres « Actions que le service peut conduire seul » et « Actions qui demandent une décision de la direction » ; sous la recommandation `seul`, un tableau avec les colonnes « Action », « Responsable », « Échéance », « Indicateur », « Statut », la ligne en retard porte « En retard » ; sous la recommandation `direction`, « Aucune action prévue. » ; aucune trace du texte de la description de la recommandation ;
  - mission close par la connexion d'administration : « Suivi terminé le {date} », aucune mention « En retard » ;
  - `goto` d'une mission non visible, d'une mission d'une autre institution et d'un identifiant invalide → page « introuvable » (même texte que l'équipe) ;
  - axe et 360 px sur l'accueil et la page de la mission (ajouter `/espace/client/missions/{id}` au parcours client de `accessibilite.spec.ts`).

Run → Expected: FAIL.

- [ ] **Step 3: Implement** l'accueil et la page de la mission :
  - accueil : nom de l'institution, puis une carte par mission (`article` titré `h2` par le titre, lien « Voir la mission » vers la page), état (`espace.etatsMission`), période (« du {debut} au {fin} », ou « depuis le {debut} »), avancement si `plan_disponible`, nombre de rapports ; message « Aucune mission n’est encore ouverte à votre institution. » si la liste est vide ;
  - page de la mission : lien retour « Vos missions », `h1` titre, état et période, section « Rapports » (puis la liste ou « Aucun rapport n’est encore disponible. »), section « Plan d’action » (groupes, recommandation en `h3`, tableau d'actions avec `th scope="col"` et l'intitulé de l'action en `th scope="row"`, statut libellé `espace.planAction.statuts.*`, « En retard », « Aucune action prévue. »), mention « Suivi terminé le {date}. » pour une mission close ; tableau dans un conteneur `overflow-x-auto` pour 360 px ;
  - libellés `client.*` : `accueil.{aucune, voir:"Voir la mission", periode, depuis, avancement:"{faites, plural, one {# action faite} other {# actions faites}} sur {total}", enRetard:"{nombre} en retard", rapports:"{nombre, plural, =0 {Aucun rapport disponible} one {# rapport disponible} other {# rapports disponibles}}", planAvecRapport:"Plan d’action disponible avec le rapport."}`, `mission.{retour:"Vos missions", rapports:"Rapports", aucunRapport:"Aucun rapport n’est encore disponible.", telecharger:"Télécharger la version {version} (PDF)", versionMeta:"Mise à disposition le {date}, {taille} Ko.", plan:"Plan d’action", planPlusTard:"Le plan d’action sera disponible avec le rapport.", groupes.{seul:"Actions que le service peut conduire seul", direction:"Actions qui demandent une décision de la direction"}, colonnes.{action:"Action", responsable:"Responsable", echeance:"Échéance", indicateur:"Indicateur", statut:"Statut"}, aucuneAction:"Aucune action prévue.", enRetard:"En retard", suiviTermine:"Suivi terminé le {date}."}` ; reporter ces libellés dans `docs/textes-reformules.md`.

Run: `npx playwright test` (suite complète), `npm run lint`, `npm test`, `npm run test:db`, `rm -rf .next/dev/types && npm run build` → Expected: tout vert.

- [ ] **Step 4: Commit**

```bash
git add src messages tests docs/textes-reformules.md
git commit -m "Montre au client ses missions, son plan d'action et ses rapports à télécharger"
```
