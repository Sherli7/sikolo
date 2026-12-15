# Phase 4, lot 1 — Comptes client et visibilité : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permettre à l'administratrice d'inviter des comptes client rattachés à une institution, et à l'équipe de rendre une mission visible par le client et de mettre à disposition (ou retirer) chaque version finale du rapport.

**Architecture:** Trois migrations, une par tâche, chacune avec ses garde-fous en base (déclencheurs `search_path = ''`), sa RLS et son journal. Côté interface, on étend trois écrans existants : Utilisateurs, onglet Suivi de la mission, carte de version de l'onglet Rapport. Le client n'obtient **aucun** droit de lecture dans ce lot (lot 2).

**Tech Stack:** Next.js 16 (Server Actions, `useActionState`, `refresh()`), Supabase local (RLS, droits par colonne), next-intl, Zod 4, Vitest (`npm test`, `npm run test:db`), Playwright + axe.

**Spec:** `docs/superpowers/specs/2026-12-15-phase-4-espace-client-design.md` (§ 5.1, § 5.2, § 6 lot 1).

## Global Constraints

- Lint et build verts après chaque tâche ; commits atomiques en français, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- RLS sur toutes les tables ; accès minimal par rôle. Toute nouvelle fonction `security definer` a `set search_path = ''`.
- `service_role` : seulement dans `src/lib/supabase/admin.ts`, pour l'invitation et la (dés)activation, comme aujourd'hui.
- Ne jamais lancer `npx supabase db reset` : nouvelle migration puis `npx supabase migration up`.
- Textes dans `messages/fr.json`, jamais « mémoire », « hypothèse », « à confirmer », Bertoua ni UBe ; chaque nouveau code de refus a son texte sous `espace.refus` (test `tests/unit/messages.test.ts`).
- WCAG 2.1 AA, 360 px de large ; les nouvelles pages ou états passent l'analyse axe existante.
- Une version finale reste figée : rien dans ce lot ne modifie une ligne `rapports`.

## Review Focus

1. Requête forgée par l'admin qui change un compte client en consultant (ou l'inverse), ou qui change son institution → refus `champ_protege`, profil inchangé. (Test DB, tâche 1.)
2. Invitation d'un client sans institution, ou avec un identifiant d'institution inexistant → erreur sur le champ Institution, aucun compte Auth orphelin. (Tests unitaire et e2e, tâche 1.)
3. Un consultant lit la liste des profils : il ne voit aucun compte client. (Test DB, tâche 1.)
4. Double clic sur « Mettre à disposition du client » → une seule mise à disposition, aucun message d'erreur. (Test DB du code `deja_disponible` + action qui le traite comme un succès, tâche 3.)
5. Mise à disposition et retrait sur une mission **close** → acceptés ; par le consultant d'une autre mission → refusés. (Test DB, tâche 3.)

---

### Task 1: Comptes client

**Files:**
- Create: `supabase/migrations/20261216000001_phase4_comptes_client.sql`
- Modify: `src/lib/validation/espace.ts` (`schemaInvitation`), `src/lib/espace/comptes.ts` (`EntreeInvitation`, insertion de `institution_id`), `src/app/espace/(membre)/utilisateurs/{actions.ts,formulaire-invitation.tsx,page.tsx,actions-compte.tsx}`, `src/components/espace/journal.tsx` (rôle client dans « Compte invité »), `messages/fr.json`
- Modify: `tests/db/comptes.ts` (`creerMembre` accepte `{ role: "client", institution }`), `tests/db/fabriques.ts` (`supprimerDonneesDeTest` supprime d'abord les profils et comptes Auth rattachés aux institutions de test), `tests/e2e/comptes.ts` (même extension si `creerMembre` y est dupliqué)
- Test: `tests/db/comptes-client.test.ts`, `tests/unit/validation-espace.test.ts` (ou le fichier qui teste déjà `schemaInvitation`), `tests/e2e/espace/utilisateurs.spec.ts`

**Interfaces:**
- Produces: colonne `profils.institution_id uuid null references institutions(id) on delete restrict` ; contrainte `profils_institution_client check ((role = 'client') = (institution_id is not null))`.
- Produces: `type RoleMembre = "admin" | "consultant" | "client"` dans `tests/db/comptes.ts` ; `creerMembre(opts: { role: RoleMembre; institution?: string; actif?: boolean; nom?: string })` (lève une erreur si `role === "client"` sans `institution`).
- Produces: `schemaInvitation` = objet `{ nom, email, role: z.enum(["admin","consultant","client"]), institution_id: z.string().optional() }` avec un `superRefine` : si `role === "client"`, `institution_id` doit être un UUID (erreur sur `institution_id`) ; sinon il est ignoré (mis à `undefined`).
- Produces: `EntreeInvitation = { nom: string; email: string; role: "admin" | "consultant" | "client"; institution_id?: string }`.

- [ ] **Step 1: Write the failing DB tests** in `tests/db/comptes-client.test.ts` (même squelette que `rapports.test.ts` : `beforeAll` nettoie, crée un admin, un consultant, une mission de test pour obtenir une institution `inst`) :
  - `« un profil client exige une institution, un membre de l'équipe n'en a pas »` : par `avecPostgresLocal`, insérer un profil `role='client'` sans `institution_id` → erreur de contrainte ; un profil `role='consultant'` avec `institution_id = inst` → erreur.
  - `« l'admin ne change ni le rôle d'un client ni son institution »` : `c = await creerMembre({ role: "client", institution: inst })` ; `admin.client.from("profils").update({ role: "consultant" }).eq("id", c.id)` → `error.message` contient `champ_protege` ; un consultant ne devient pas client (`update({ role: "client" })` sur le consultant → `champ_protege`) ; relecture par l'admin : `role === "client"`.
  - `« un consultant ne voit aucun compte client ; l'admin les voit avec leur institution »` : `consultant.client.from("profils").select("id").eq("id", c.id)` → `[]` ; `admin.client.from("profils").select("id, institution_id").eq("id", c.id).single()` → `{ id: c.id, institution_id: inst }`.
  - `« un client ne lit aucun profil, pas même le sien »` : `c.client.from("profils").select("id")` → `[]`.
  - `« l'invitation d'un client est journalisée avec le rôle client »` : insertion système d'un profil client → ligne `journal_activite` `entite='profil', action='invitation', details->>'role' = 'client'`.

- [ ] **Step 2: Run and verify RED**

Run: `npm run test:db -- tests/db/comptes-client.test.ts`
Expected: FAIL (`creerMembre` refuse le rôle client, colonne `institution_id` absente).

- [ ] **Step 3: Write the migration** `20261216000001_phase4_comptes_client.sql` :
  - colonne et contrainte ci-dessus ; index sur `profils(institution_id)` ;
  - `create or replace function public.profils_garde()` : en plus de l'existant, lève `champ_protege` (même pour l'admin, sauf `systeme`) si `new.institution_id is distinct from old.institution_id`, ou si le rôle change **vers** ou **depuis** `client` ;
  - remplacer la politique « l'equipe lit les profils » par : `using (public.est_admin() or (public.est_equipe() and role <> 'client'))` ;
  - `grant select (institution_id) on public.profils to authenticated` (lecture admin pour la liste) ; aucun droit d'insertion ni de modification de la colonne.
  - Appliquer : `npx supabase migration up`.

- [ ] **Step 4: Extend the test helpers** (`creerMembre` avec `institution`, nettoyage des profils clients et de leurs comptes Auth avant la suppression des institutions de test), then run

Run: `npm run test:db`
Expected: PASS, y compris les fichiers existants.

- [ ] **Step 5: Write the failing unit tests** for `schemaInvitation` :
  - `{ nom: "Directrice X", email: "x@exemple.org", role: "client", institution_id: <uuid> }` → succès, `institution_id` conservé ;
  - `role: "client"` sans `institution_id`, ou avec `"pas-un-uuid"` → erreur sur `institution_id` ;
  - `role: "consultant", institution_id: <uuid>` → succès, `institution_id` absent du résultat.

Run: `npm test -- <fichier>` → Expected: FAIL, puis implémenter `schemaInvitation` et `EntreeInvitation`, insérer `institution_id` dans `inviterMembre` (`institution_id: entree.role === "client" ? entree.institution_id : null`). Une erreur de clé étrangère à l'insertion du profil garde le comportement existant (compte Auth supprimé, erreur `envoi`). Run again → PASS.

- [ ] **Step 6: Write the failing e2e test** in `tests/e2e/espace/utilisateurs.spec.ts` : `« invitation d'un compte client rattaché à une institution »` :
  - l'admin ouvre Utilisateurs, choisit le rôle « Client » ; une liste « Institution » apparaît (`getByLabel("Institution")`) ;
  - envoi sans institution → message d'erreur « Choisissez l’institution de ce compte client. » relié au champ (`aria-invalid="true"`) ;
  - choix de l'institution de test, envoi → statut « Invitation envoyée à … » ;
  - dans la section dont le titre est « Comptes clients », la ligne de l'e-mail contient le nom de l'institution et « Invitation en attente », et **aucun** bouton « Passer administrateur » ni « Passer consultant » ;
  - la section « Équipe » (titre existant de la liste) ne contient pas cet e-mail ;
  - analyse axe sans violation.

Run: `npx playwright test tests/e2e/espace/utilisateurs.spec.ts` → Expected: FAIL.

- [ ] **Step 7: Implement the UI**
  - `formulaire-invitation.tsx` : option « Client » ; quand le rôle choisi est `client`, un `<select id="champ-institution" name="institution_id">` (option vide « Choisir une institution », puis les institutions triées par nom) apparaît sous le rôle ; erreur affichée et reliée comme pour le rôle ; `ResumeErreurs` ordre `["nom","email","role","institution_id"]`. La liste des institutions est passée en prop depuis `page.tsx` (lecture `institutions` `id, nom` par le client de l'admin).
  - `page.tsx` : la liste existante garde les rôles admin et consultant ; nouvelle section `aria-labelledby` titrée « Comptes clients » (table : Nom, Adresse e-mail, Institution, État, Gestes), lue avec `.eq("role","client")` et `institution_id` puis le nom de l'institution ; message « Aucun compte client pour l’instant. » si vide.
  - `actions-compte.tsx` : `role: "admin" | "consultant" | "client"` ; pour `client`, pas de bouton de changement de rôle (désactiver, réactiver, renvoyer restent).
  - `actions.ts` : `valeurs` renvoie aussi `institution_id`.
  - Messages (`espace.utilisateurs` et `espace.roles`) : `roles.client` « Client » ; `institution` « Institution » ; `institutionChoisir` « Choisir une institution » ; `clientsTitre` « Comptes clients » ; `clientsAucun` « Aucun compte client pour l’instant. » ; `colonnes.institution` « Institution » ; `espace.erreurs.invitation.institution_id` « Choisissez l’institution de ce compte client. ».
  - Journal : « Compte invité » affiche le rôle traduit, y compris « Client ».

Run: `npx playwright test tests/e2e/espace/utilisateurs.spec.ts` → Expected: PASS. Puis `npm run lint`, `npm test`, `rm -rf .next/dev/types && npm run build` → Expected: 0 erreur, PASS, build exit 0.

- [ ] **Step 8: Commit**

```bash
git add supabase/migrations/20261216000001_phase4_comptes_client.sql src messages tests
git commit -m "Ajoute les comptes client rattachés à une institution"
```

---

### Task 2: Mission visible par le client

**Files:**
- Create: `supabase/migrations/20261216000002_phase4_visibilite_mission.sql`
- Modify: `src/lib/espace/actions-missions.ts`, `src/app/espace/(membre)/missions/[id]/{page.tsx,suivi-mission.tsx}`, `src/components/espace/journal.tsx`, `messages/fr.json`
- Test: `tests/db/missions.test.ts` (nouveau `describe` ou cas), `tests/e2e/espace/missions.spec.ts`

**Interfaces:**
- Consumes: Task 1 (aucune dépendance de code ; seulement l'ordre des migrations).
- Produces: colonne `missions.visible_client boolean not null default false` ; journal `entite='mission'`, `action='visibilite_client'`, `details = {"visible": true|false}`.
- Produces: `changerVisibiliteClient(_etat: EtatAction, formData: FormData): Promise<EtatAction>` dans `src/lib/espace/actions-missions.ts` ; champs `mission_id` et `visible` (case cochée → `"oui"`, absente → masquée) ; succès `{ statut: "succes", message: "visibilite" }`.
- Produces: composant `VisibiliteClient({ id, visible }: { id: string; visible: boolean })` exporté de `suivi-mission.tsx`.

- [ ] **Step 1: Write the failing DB tests** :
  - `« visible_client vaut faux à la création »` ;
  - `« le consultant de la mission la rend visible, même close ; l'autre consultant ne peut pas »` : mission de `a` en cours → `update({ visible_client: true })` OK ; mission de `a` créée `etat: "terminee"` → OK aussi ; `b` sur la mission de `a` → aucune ligne modifiée (`data` vide) ;
  - `« chaque changement de visibilité est journalisé »` : deux changements → deux lignes `visibilite_client` avec `details.visible` `true` puis `false` ; une mise à jour qui ne change pas la valeur n'ajoute rien.

Run: `npm run test:db -- tests/db/missions.test.ts` → Expected: FAIL (colonne absente).

- [ ] **Step 2: Write the migration** : colonne ; `grant update (visible_client) on public.missions to authenticated` ; déclencheur séparé `missions_visibilite_journal` (`after update of visible_client`, `security definer`, `search_path = ''`, journalise seulement si la valeur change). `missions_garde` n'est pas modifié : il n'interdit pas ce champ sur une mission close. Appliquer, relancer → Expected: PASS.

- [ ] **Step 3: Write the failing e2e test** in `missions.spec.ts` : `« rendre une mission visible par le client »` :
  - fiche d'une mission de test : case « Visible par le client » décochée, avec l'aide « Le client verra cette mission, son plan d’action et les versions du rapport mises à sa disposition. Il ne voit jamais les constats, les captures ni les notes. » ;
  - cocher puis « Enregistrer la visibilité » → statut « Visibilité enregistrée. » ; après rechargement, la case est cochée ;
  - le journal de la mission affiche « Mission rendue visible par le client » ; décocher → « Mission masquée au client » ;
  - sur une mission close, la case reste utilisable.

Run → Expected: FAIL.

- [ ] **Step 4: Implement** `changerVisibiliteClient` (`exigerMembre`, UUID valide, `update` sous RLS, aucune ligne → `serveur`, `refresh()`), `VisibiliteClient` (formulaire avec `<input type="checkbox" id="visible-client" name="visible" value="oui">`, aide reliée par `aria-describedby`, bouton, `Retour`), lecture de `visible_client` dans `page.tsx` et affichage de la section sur la fiche pour tout membre qui voit la mission, mission ouverte ou close. Journal : `visibilite_client` → `details.visible ? "rendueVisible" : "masquee"`. Messages : `espace.missions.visibilite.{titre:"Espace client", case:"Visible par le client", aide:<texte ci-dessus>, enregistrer:"Enregistrer la visibilité", enregistree:"Visibilité enregistrée."}` ; `espace.journal.actions.{visibilite_client_oui:"Mission rendue visible par le client", visibilite_client_non:"Mission masquée au client"}`.

Run: e2e du fichier, puis `npm run lint`, `npm test`, `npm run test:db`, build → Expected: tout vert.

- [ ] **Step 5: Commit**

```bash
git commit -am "Permet de rendre une mission visible par le client"
```
(ajouter la migration avec `git add` avant.)

---

### Task 3: Mise à disposition des versions du rapport

**Files:**
- Create: `supabase/migrations/20261216000003_phase4_rapports_client.sql`
- Modify: `src/lib/audit/actions-rapport.ts`, `src/app/espace/(membre)/missions/[id]/rapport/{page.tsx,versions.tsx}`, `src/components/espace/journal.tsx`, `src/lib/espace/erreurs.ts`, `messages/fr.json`, `tests/db/fabriques.ts` (rien à faire si la suppression en cascade suffit : vérifier)
- Test: `tests/db/rapports-client.test.ts`, `tests/e2e/espace/rapport.spec.ts`

**Interfaces:**
- Consumes: `missions.visible_client` (Task 2), lu par la page Rapport.
- Produces: table `public.rapports_client (rapport_id uuid primary key references rapports(id) on delete cascade, mission_id uuid not null references missions(id) on delete cascade, mis_a_disposition_par uuid references profils(id), mis_a_disposition_le timestamptz not null default now())`.
- Produces: déclencheur `rapports_client_garde` (`before insert`, `security definer`, `search_path=''`) : `mission_id` recopié depuis le rapport (`introuvable` s'il n'existe pas), `mis_a_disposition_par := auth.uid()`, `mis_a_disposition_le := now()`, `deja_disponible` si la ligne existe déjà. Aucun contrôle d'état de mission (autorisé sur mission close).
- Produces: journal `entite='mise_a_disposition'`, actions `creation` et `suppression`, portée mission, `details = {"version": N}`.
- Produces: `mettreADisposition(_etat, formData{rapport_id})` et `retirerMiseADisposition(_etat, formData{id})` (signature attendue par `SuppressionConfirmee`) dans `actions-rapport.ts` ; messages de succès `disponible` et `retiree` ; `deja_disponible` renvoyé comme **succès** `disponible`.
- Produces: `VersionListee` gagne `disponibleDepuis: string | null` ; `CarteVersion` gagne `peutPublier: boolean` (vrai pour tout membre qui voit la mission, ouverte ou close) et `missionVisible: boolean`.

- [ ] **Step 1: Write the failing DB tests** in `tests/db/rapports-client.test.ts` (réutiliser `deposer`/`versionner` de `rapports.test.ts`, copiés localement) :
  - `« a met à disposition la version de sa mission : mission_id recopié, auteur et date forcés »` : `insert({ rapport_id, mission_id: <autre mission>, mis_a_disposition_par: b.id })` → ligne avec `mission_id` = mission du rapport, `mis_a_disposition_par` = `a.id` ;
  - `« deuxième mise à disposition → deja_disponible »` ;
  - `« b ne met pas à disposition ni ne lit la version de la mission de a »` ;
  - `« retrait par suppression ; aucune modification possible »` : `update` → erreur (pas de droit) ; `delete` → OK ;
  - `« mise à disposition et retrait autorisés sur une mission close »` : version créée sur mission ouverte, puis mission close par la connexion d'administration, puis insert et delete par `a` → OK ;
  - `« journal : mise à disposition et retrait avec la version »` ;
  - `« un compte client ne lit rien de rapports_client »` (`creerMembre({ role: "client", institution })` de l'institution de la mission) → `[]`.

Run: `npm run test:db -- tests/db/rapports-client.test.ts` → Expected: FAIL.

- [ ] **Step 2: Write the migration** : table, déclencheur de garde, déclencheur de journal (`after insert or delete`, `security definer`, version lue dans `rapports` ; au `delete` en cascade d'une mission supprimée, ne pas échouer si le rapport n'existe plus : version `null`), RLS : `select`, `insert`, `delete` pour `public.est_consultant_de_mission(mission_id)` ; `grant select, delete on public.rapports_client to authenticated; grant insert (rapport_id) on public.rapports_client to authenticated;` aucun `update`. Ajouter `deja_disponible` à `CODES_REFUS` et `espace.refus.deja_disponible` « Cette version est déjà disponible pour le client. ». Appliquer, relancer → Expected: PASS ; `npm test` (test des messages de refus) → PASS.

- [ ] **Step 3: Extend the failing e2e test** `rapport.spec.ts` :
  - après la génération de la version 1 : la carte affiche « Pas encore disponible pour le client. » et le bouton « Mettre à disposition du client » ; un avertissement « La mission n’est pas visible par le client : cette version n’apparaîtra dans son espace qu’une fois la mission rendue visible (fiche de la mission). » est visible tant que la mission n’est pas visible ;
  - clic → la carte affiche « Disponible pour le client depuis le {date} » et le bouton « Retirer de l’espace client » ; journal « Rapport : version 1 mise à disposition du client » ;
  - sur la mission close (partie existante du test) : « Retirer de l’espace client », confirmer « Confirmer le retrait » → « Pas encore disponible pour le client. », journal « Rapport : version 1 retirée de l’espace client ».

Run → Expected: FAIL.

- [ ] **Step 4: Implement** : `page.tsx` lit `rapports_client(mis_a_disposition_le)` dans l'embed de `rapports` et `missions.visible_client` (via `chargerRapport` ou une lecture à part) ; `CarteVersion` affiche l'état, le bouton (formulaire `useActionState(mettreADisposition)`, bouton désactivé pendant l'envoi) ou `SuppressionConfirmee` pour le retrait (libellé « Retirer de l’espace client », confirmer « Confirmer le retrait », avertissement « Le client ne pourra plus télécharger cette version depuis son espace. ») ; l'avertissement de mission non visible s'affiche une fois au-dessus de la liste des versions. Messages sous `espace.rapport.versions` : `pasDisponible`, `disponibleDepuis` « Disponible pour le client depuis le {date}. », `mettreADisposition`, `retirerClient`, `confirmerRetraitClient`, `avertissementRetraitClient`, `disponible` « Version mise à disposition du client. », `retiree` « Version retirée de l’espace client. », `missionInvisible` ; journal `creation_mise_a_disposition`, `suppression_mise_a_disposition` (avec `{version}`), gérés dans `journal.tsx` comme `rapport`/`envoi`. Ajouter les nouveaux libellés à `docs/textes-reformules.md` (`espace.utilisateurs` client, `espace.missions.visibilite`, `espace.rapport.versions` mise à disposition) comme textes rédigés par nous, à valider.

Run: `npx playwright test` (suite complète), `npm run lint`, `npm test`, `npm run test:db`, `rm -rf .next/dev/types && npm run build` → Expected: tout vert.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20261216000003_phase4_rapports_client.sql src messages tests docs/textes-reformules.md
git commit -m "Permet de mettre une version du rapport à disposition du client, ou de la retirer"
```
