# Phase 2 — Espace agence : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** construire l'espace agence `/espace` (connexion par invitation, demandes, institutions, missions et leur parcours en onze étapes, notes, journal, paramètres) pour les rôles administrateur et consultant.

**Architecture :** pages de `/espace` rendues sur le serveur, modifications par Server Actions, session Supabase dans des cookies `httpOnly` gérés par `@supabase/ssr` côté serveur uniquement. La RLS décide des droits ; des déclencheurs SQL contrôlent les transitions et écrivent seuls le journal. La clé `service_role` ne sert qu'à la gestion des comptes (un module `server-only` et une commande d'amorçage).

**Tech Stack :** Next.js 16.5 (`cacheComponents`, `src/proxy.ts`), React 19, TypeScript, Tailwind 4, shadcn/ui, next-intl 4, Supabase (supabase-js 2, `@supabase/ssr`, CLI 3.5 via `npx`, Mailpit local), Zod 4, Vitest 5, Playwright 1.65 + axe.

**Spec :** `docs/superpowers/specs/2026-12-08-phase-2-espace-agence-design.md` (validé le 8 décembre 2026), qui s'appuie sur `docs/cadrage-phase-0.md`.

## Global Constraints

- Lire le guide Next.js concerné dans `node_modules/next/dist/docs/` avant d'écrire du code Next (notamment `app/guides/authentication-with-cache-components.md`, `app/api-reference/file-conventions/proxy.md`, `app/api-reference/functions/updateTag.md`).
- Tout texte visible vient de `messages/fr.json` (namespace `espace.*`) ; apostrophe typographique ’ ; toute phrase rédigée par nous est ajoutée à `docs/textes-reformules.md`.
- Libellés du parcours **mot pour mot** (figure 19) : 1 Prospection, 2 Prise de contact, 3 Diagnostic initial, 4 Rendez-vous, 5 Proposition commerciale, 6 Contrat, 7 Onboarding, 8 Prestation, 9 Reporting, 10 Évaluation, 11 Fidélisation. Phases : « avant-vente » (1 à 5), « engagement » (6 et 7), « réalisation » (8 et 9), « bilan et fidélisation » (10 et 11).
- Aucun libellé ne présente une institution cliente comme défaillante (ton « expert posé »).
- RLS activée sur toute nouvelle table ; `revoke all … from anon, authenticated` puis droits explicites (colonne par colonne pour `update`) ; fonctions `security definer` avec `set search_path = ''`.
- Les fonctions de droits ne reconnaissent qu'un profil **actif** de rôle `admin` ou `consultant`.
- `SUPABASE_SERVICE_ROLE_KEY` (sans préfixe `NEXT_PUBLIC_`) n'est importée que par `src/lib/supabase/admin.ts` (marqué `server-only`), `scripts/inviter-admin.mts` et les aides de test.
- Aucun client Supabase dans le navigateur pour l'espace. Aucune donnée de l'espace en `"use cache"` partagé.
- Le journal ne contient aucune donnée personnelle (pas de nom, e-mail, téléphone, texte de besoin ni contenu de note).
- Accessibilité comme en phase 1 : texte bleu `#4A6CA6`, focus visible, erreurs reliées aux champs (`aria-invalid`, `aria-describedby`, résumé `role="alert"`), axe sans violation, aucun défilement horizontal à 360 px.
- Après chaque tâche : `npm run lint`, `npm run build`, tests de la tâche au vert ; commit atomique en français terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Un consultant interroge directement l'API avec sa propre session (tables, `rpc('tableau_de_bord')`, journal, notes) pour lire les entités d'un autre consultant → aucune ligne. *(Task 1, 4, 6 : tests DB « consultant B ».)*
2. Un compte désactivé dont le jeton est encore valide → plus aucune lecture en base, et toute page de l'espace renvoie vers la connexion. *(Task 1 test DB, Task 3 test e2e.)*
3. Lien d'invitation expiré ou déjà utilisé → page « lien expiré » qui explique de demander une nouvelle invitation, pas d'erreur brute. *(Task 2 test e2e.)*
4. Double clic sur « Convertir » ou deux administrateurs en même temps → une seule mission, la seconde tentative reçoit un message clair. *(Task 6 test DB.)*
5. Un administrateur tente de se désactiver, de se retirer le rôle, ou de désactiver le dernier administrateur actif → refus en base avec un message compréhensible dans l'interface. *(Task 1 test DB, Task 3 test e2e.)*

---

## Fichiers et responsabilités

```
supabase/migrations/20261208000002_phase2_comptes.sql      profils, fonctions de droits, journal, garde-fous
supabase/migrations/20261208000003_phase2_demandes.sql     colonnes demandes, transitions, notes (cible demande), purge
supabase/migrations/20261208000004_phase2_missions.sql     institutions, contacts, missions, conversion, notes étendues
supabase/migrations/20261208000005_phase2_parametres.sql   droits admin sur paramètres, réseaux, tarifs + journal
supabase/templates/invitation.html, reinitialisation.html  e-mails en français
scripts/inviter-admin.mts                                  commande d'amorçage du premier administrateur
src/proxy.ts                                               rafraîchit la session sur /espace/*
src/lib/supabase/serveur.ts                                client lié aux cookies (RLS de l'utilisateur)
src/lib/supabase/admin.ts                                  client service_role (server-only)
src/lib/espace/session.ts                                  exigerMembre(), exigerAdmin()
src/lib/espace/parcours.ts                                 étapes, phases
src/lib/espace/demandes.ts                                 transitions, règle de purge
src/lib/validation/espace.ts                               schémas Zod des formulaires de l'espace
src/app/espace/(connexion)/…                               connexion, mot de passe oublié, choisir le mot de passe, auth/confirmer
src/app/espace/(membre)/…                                  gabarit membre + toutes les pages connectées
src/components/espace/                                     navigation, notes, journal, sélecteur d'étape, tableaux
tests/db/comptes.ts                                        création de comptes de test (service_role + mot de passe)
tests/e2e/espace/*.spec.ts, tests/e2e/mailpit.ts           parcours de l'espace, lecture des e-mails locaux
```

---

## Lot 1 — Comptes

### Task 1 : Profils, fonctions de droits et journal (base)

**Files :**
- Create : `supabase/migrations/20261208000002_phase2_comptes.sql`, `tests/db/comptes.ts`, `tests/db/comptes.test.ts`
- Modify : `.env.example`, `README.md` (comment remplir `SUPABASE_SERVICE_ROLE_KEY` depuis `npx supabase status -o env`)

**Interfaces :**
- Produces (SQL) :
  - `profils(id uuid pk references auth.users on delete restrict, nom text 2–200, email text, role text check in ('admin','consultant','client'), actif boolean default true, invite_par uuid null references profils, created_at, updated_at)`
  - `journal_activite(id bigint generated always as identity pk, acteur_id uuid null, entite text, entite_id uuid, action text, portee text check in ('demande','mission','institution','admin'), portee_id uuid null, details jsonb default '{}', created_at timestamptz default now())`
  - `est_admin() → boolean`, `est_equipe() → boolean` (`stable`, `security definer`, profil actif requis)
  - `journaliser(p_entite text, p_entite_id uuid, p_action text, p_portee text, p_portee_id uuid, p_details jsonb, p_acteur uuid default null)` — `security definer`, **aucun** `execute` pour `anon`/`authenticated` ; appelée uniquement depuis les fonctions de déclencheur ; `acteur_id = coalesce(auth.uid(), p_acteur)` (le déclencheur d'insertion de `profils` passe `new.invite_par`).
- Produces (TS, tests) : `creerMembre(opts: { role: 'admin' | 'consultant'; actif?: boolean; nom?: string }): Promise<{ id: string; email: string; motDePasse: string; client: SupabaseClient }>` (crée l'utilisateur via `auth.admin.createUser({ email_confirm: true })`, insère le profil par `avecPostgresLocal`, connecte un client anon par mot de passe) ; `supprimerMembresDeTest(): Promise<void>`.

Droits :
- `profils` : `select` pour `est_equipe()` (colonnes `id, nom, email, role, actif`) ; `update (nom, role, actif)` avec politique `id = auth.uid() or est_admin()` ; pas d'`insert`/`delete` pour `authenticated` (créés par `service_role`).
- Déclencheur `profils_garde` (before update) : un non-admin ne change que `nom` ; personne ne modifie son propre `role` ni `actif` ; refus si l'opération laisse zéro admin actif. Messages d'erreur avec un `errcode` propre (`P0001`) et un texte stable (`dernier_admin`, `soi_meme`) que l'interface traduit.
- Déclencheurs de journal sur `profils` : `invitation` (insert), `changement_role`, `desactivation`, `reactivation` ; portée `admin`.
- `journal_activite` : `select` pour `est_admin()` seulement à ce stade (les portées consultant sont ajoutées en Tasks 4 et 6) ; aucun `insert/update/delete` pour personne.

- [ ] **Step 1 : tests qui échouent** (`tests/db/comptes.test.ts`) :
  - consultant lit les profils de l'équipe, modifie son `nom` → OK ; modifie son `role` → erreur ;
  - admin désactive un consultant → OK, une ligne `journal_activite` `action = 'desactivation'` existe, sans champ `nom` ni `email` dans `details` ;
  - admin se désactive ou se retire `admin` → erreur `soi_meme` ;
  - avec deux admins A et B, A rétrograde B → OK ; puis B (désormais consultant) ne peut rien rétrograder ; tentative de laisser zéro admin actif (par la connexion `postgres` qui simule `auth.uid()` d'un admin) → erreur `dernier_admin` ;
  - un consultant **désactivé** avec un jeton encore valide : `est_equipe()` faux, `select` sur `profils` → 0 ligne ;
  - `anon` : `select` sur `profils` et `journal_activite` → 0 ligne ou refus ;
  - admin : `update`/`delete` sur `journal_activite` → refus ; `rpc('journaliser', …)` → refus.
- [ ] **Step 2 :** `npm run test:db` → FAIL (table `profils` absente).
- [ ] **Step 3 :** écrire la migration ; ajouter `SUPABASE_SERVICE_ROLE_KEY` à `.env.local` et `.env.example` ; `npx supabase db reset`.
- [ ] **Step 4 :** `npm run test:db` → PASS (tests de phase 1 compris).
- [ ] **Step 5 : commit** « Ajoute les profils, les fonctions de droits et le journal de l'espace agence ».

### Task 2 : Session, connexion et mot de passe

**Files :**
- Create : `src/lib/supabase/serveur.ts`, `src/proxy.ts`, `src/lib/espace/session.ts`, `src/lib/validation/espace.ts`, `src/app/espace/(connexion)/connexion/page.tsx` (+ action), `src/app/espace/(connexion)/mot-de-passe-oublie/page.tsx` (+ action), `src/app/espace/(connexion)/mot-de-passe/page.tsx` (+ action), `src/app/espace/(connexion)/lien-expire/page.tsx`, `src/app/espace/auth/confirmer/route.ts`, `src/app/espace/(membre)/layout.tsx`, `src/app/espace/(membre)/page.tsx` (tableau de bord provisoire : « Bonjour, {nom} »), `src/components/espace/navigation.tsx`, `supabase/templates/invitation.html`, `supabase/templates/reinitialisation.html`, `tests/unit/validation-espace.test.ts`, `tests/e2e/espace/connexion.spec.ts`, `tests/e2e/comptes.ts`, `tests/e2e/mailpit.ts`
- Modify : `package.json` (`@supabase/ssr`, `server-only`), `supabase/config.jsonc`, `messages/fr.json`, `playwright.config.ts`

**Interfaces :**
- Consumes : `profils`, `est_equipe()` (Task 1).
- Produces :
  - `clientServeur(): Promise<SupabaseClient>` — `createServerClient` avec `cookies()` (`getAll`/`setAll`, `setAll` silencieux en Server Component), cookies `httpOnly`, `sameSite: 'lax'`, `secure` en production.
  - `type Membre = { id: string; nom: string; email: string; role: 'admin' | 'consultant' }`
  - `exigerMembre(): Promise<Membre>` — `auth.getUser()` puis profil actif ; sinon `redirect('/espace/connexion')`. `exigerAdmin(): Promise<Membre>` — sinon `redirect('/espace')`.
  - Schémas : `schemaConnexion` (`email`, `motDePasse` non vide), `schemaNouveauMotDePasse` (`motDePasse` ≥ 10 caractères, `confirmation` identique).
  - Route `GET /espace/auth/confirmer?token_hash=…&type=invite|recovery` → `verifyOtp` ; succès → `/espace/mot-de-passe` ; échec → `/espace/lien-expire`.

Config Supabase : `enable_signup = false` ; `site_url` et `additional_redirect_urls` couvrent `http://localhost:3000/**` et `http://localhost:3200/**` ; `minimum_password_length = 10` ; gabarits `invite` et `recovery` en français dont le lien est `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=invite` (resp. `recovery`). E2E : `NEXT_PUBLIC_SITE_URL=http://localhost:3200` pour le serveur de test. Mailpit : port 54324 ; `tests/e2e/mailpit.ts` expose `dernierLien(destinataire: string): Promise<string>` (API HTTP de Mailpit, vérifier les chemins sur `http://127.0.0.1:54324/api/v1/`).

- [ ] **Step 1 : tests unitaires qui échouent** : `schemaConnexion` refuse un e-mail invalide ; `schemaNouveauMotDePasse` refuse 9 caractères et une confirmation différente. `npm test` → FAIL, puis implémenter, → PASS.
- [ ] **Step 2 : tests e2e qui échouent** (`connexion.spec.ts`, comptes créés par `tests/e2e/comptes.ts` qui réutilise la logique de `creerMembre`) :
  - `/espace` sans session → `/espace/connexion` ;
  - mauvais mot de passe et adresse inconnue → **le même** message générique ;
  - bon mot de passe → tableau de bord avec le nom ; « Se déconnecter » → retour à la connexion, `/espace` redirige de nouveau ;
  - mot de passe oublié → e-mail dans Mailpit → lien → nouveau mot de passe → connexion avec le nouveau ;
  - lien déjà utilisé une seconde fois → page « lien expiré » ;
  - axe sans violation et pas de défilement horizontal à 360 px sur connexion, mot de passe oublié, tableau de bord.
- [ ] **Step 3 :** `npx playwright test tests/e2e/espace/connexion.spec.ts` → FAIL.
- [ ] **Step 4 :** implémenter (gabarit membre : en-tête de l'espace avec navigation, nom, déconnexion ; contenu dépendant de la session derrière `<Suspense>` comme le décrit le guide Cache Components ; métadonnées `robots: { index: false }`).
- [ ] **Step 5 :** e2e → PASS ; `npm test`, lint, build → OK.
- [ ] **Step 6 : commit** « Ajoute la connexion à l'espace agence et la réinitialisation du mot de passe ».

### Task 3 : Utilisateurs, invitations, mon compte et premier administrateur

**Files :**
- Create : `src/lib/supabase/admin.ts`, `src/lib/espace/comptes.ts`, `src/app/espace/(membre)/utilisateurs/page.tsx` (+ actions), `src/app/espace/(membre)/mon-compte/page.tsx` (+ actions), `scripts/inviter-admin.mts`, `tests/unit/comptes.test.ts`, `tests/e2e/espace/utilisateurs.spec.ts`
- Modify : `package.json` (script `admin:inviter`), `messages/fr.json`, `README.md`

**Interfaces :**
- Consumes : `exigerAdmin()`, `clientServeur()` (Task 2), `profils` et garde-fous (Task 1).
- Produces :
  - `clientAdmin(): SupabaseClient` (`server-only`, lance une erreur si la clé manque).
  - `inviterMembre(entree: { nom: string; email: string; role: 'admin' | 'consultant' }, invitePar: string | null, deps?: { admin: SupabaseClient }): Promise<{ ok: true } | { ok: false; erreur: 'deja_membre' | 'envoi' }>` — `inviteUserByEmail(email, { redirectTo: urlDuSite() + '/espace/auth/confirmer' })` puis insertion du profil ; si l'insertion échoue, supprimer l'utilisateur Auth créé.
  - `renvoyerInvitation(id)`, `changerRole(id, role)`, `desactiver(id)` (profil `actif = false` par le client **serveur** de l'admin, donc sous RLS et garde-fous, puis `updateUserById(id, { ban_duration: '876000h' })`), `reactiver(id)` (`ban_duration: 'none'`).
  - `npm run admin:inviter -- <email> "<nom>"` : charge `.env.local` (`@next/env`), appelle `inviterMembre(…, null)` avec le rôle `admin`.

- [ ] **Step 1 : tests unitaires qui échouent** (`tests/unit/comptes.test.ts`, client admin simulé) : invitation d'une adresse déjà présente → `deja_membre` ; échec d'insertion du profil → l'utilisateur Auth est supprimé ; succès → `inviteUserByEmail` appelé avec `redirectTo` se terminant par `/espace/auth/confirmer`. FAIL → implémenter → PASS.
- [ ] **Step 2 : tests e2e qui échouent** (`utilisateurs.spec.ts`) :
  - un consultant qui ouvre `/espace/utilisateurs` est renvoyé vers `/espace` ;
  - l'admin invite « Consultante Test » → e-mail Mailpit → lien → choix du mot de passe → connexion → tableau de bord avec son nom ; la liste montre le profil actif ;
  - l'admin désactive ce compte pendant qu'il est connecté dans un second contexte navigateur → au rechargement, le second contexte est sur `/espace/connexion` ;
  - l'admin tente de se désactiver → message `soi_meme` traduit, aucun changement ;
  - « Mon compte » : changement du nom visible dans l'en-tête.
- [ ] **Step 3 :** FAIL → implémenter → PASS. Vérifier à la main : `npm run admin:inviter -- admin@exemple.org "Admin Local"` fait apparaître l'e-mail dans Mailpit.
- [ ] **Step 4 :** lint, build, `npm test`, `npm run test:db` → OK.
- [ ] **Step 5 : commit** « Ajoute la gestion des utilisateurs par invitation et la commande du premier administrateur ».

## Lot 2 — Demandes et tableau de bord

### Task 4 : Demandes côté base (transitions, assignation, notes, purge)

**Files :**
- Create : `supabase/migrations/20261208000003_phase2_demandes.sql`, `src/lib/espace/demandes.ts`, `tests/unit/demandes-espace.test.ts`, `tests/db/demandes.test.ts`

**Interfaces :**
- Produces (SQL) :
  - `demandes` + `assignee_a uuid null references profils`, `institution_id uuid null`, `mission_id uuid null` (clés étrangères ajoutées en Task 6), `statut_le timestamptz not null default now()`, `updated_at`.
  - `peut_lire_demande(d uuid) → boolean` (admin, ou `assignee_a = auth.uid()` ; étendu en Task 6 au consultant de la mission issue).
  - `notes_internes(id, auteur_id references profils, demande_id uuid null references demandes on delete cascade, contenu text 1–5000, created_at, updated_at)` ; `institution_id`, `mission_id` et la contrainte « exactement une cible » arrivent en Task 6.
  - Déclencheur `demandes_transition` : transitions permises `nouvelle→en_qualification`, `nouvelle→sans_suite`, `en_qualification→sans_suite`, `sans_suite→en_qualification` ; `→convertie` seulement si `current_setting('sikolo.conversion', true) = 'oui'` ; un non-admin ne change pas `assignee_a`, `institution_id`, `mission_id` ; `statut_le = now()` à chaque changement de statut.
  - Droits : `select` et `update (statut, assignee_a, institution_id, mission_id)` si `peut_lire_demande(id)` ; `delete` si `est_admin() and statut = 'sans_suite'`. Les droits `insert` du public (phase 1) restent identiques.
  - Journal : `changement_statut` (avant/après), `assignation` (identifiants), `suppression` ; portée `demande` (la ligne `suppression` garde l'identifiant). Notes : `creation_note`, `modification_note` sans contenu. `journal_activite` : lecture consultant si `portee = 'demande' and peut_lire_demande(portee_id)`.
  - `tableau_de_bord() → jsonb` (`security invoker`) : `{ demandes: { nouvelle, en_qualification, convertie, sans_suite } }` sur les lignes visibles par l'appelant (complété en Task 6).
- Produces (TS) : `type StatutDemande`, `transitionsPermises(statut: StatutDemande): StatutDemande[]` (miroir du déclencheur, sans `convertie`) ; `estAPurger(d: { statut: StatutDemande; statutLe: Date }, maintenant: Date): boolean` — vrai si `sans_suite` et `statutLe` ≤ `maintenant` moins 12 mois calendaires.

- [ ] **Step 1 : tests unitaires qui échouent** : `transitionsPermises('nouvelle')` = `['en_qualification','sans_suite']` ; `('convertie')` = `[]` ; `estAPurger` vrai à 12 mois et 1 jour, faux à 11 mois et 30 jours, faux pour `en_qualification`. FAIL → `src/lib/espace/demandes.ts` → PASS.
- [ ] **Step 2 : tests DB qui échouent** (`tests/db/demandes.test.ts`, comptes admin, consultant A, consultant B) :
  - A ne voit que les demandes assignées à lui ; B ne voit pas celles de A (ni par `select`, ni par `tableau_de_bord()`, ni par le journal, ni par les notes) ;
  - A passe sa demande `nouvelle→en_qualification→sans_suite→en_qualification` → OK, `statut_le` change à chaque fois ;
  - A tente `→nouvelle`, `→convertie`, ou de changer `assignee_a` → erreur ;
  - admin supprime une demande `en_qualification` → refus ; `sans_suite` → OK, ses notes disparaissent, une ligne de journal `suppression` reste, sans donnée personnelle ;
  - A modifie une note de l'admin → refus ; A modifie la sienne → OK.
- [ ] **Step 3 :** `npm run test:db` → FAIL → migration + `db reset` → PASS.
- [ ] **Step 4 : commit** « Ajoute les règles de traitement des demandes, les notes et la purge ».

### Task 5 : Pages Demandes, notes, journal et tableau de bord

**Files :**
- Create : `src/app/espace/(membre)/demandes/page.tsx`, `src/app/espace/(membre)/demandes/[id]/page.tsx` (+ actions), `src/components/espace/notes.tsx`, `src/components/espace/journal.tsx`, `src/components/espace/pagination.tsx`, `tests/e2e/espace/demandes.spec.ts`
- Modify : `src/app/espace/(membre)/page.tsx`, `messages/fr.json`

**Interfaces :**
- Consumes : Task 4 (SQL et TS), `exigerMembre()`.
- Produces : `<Notes cible={{ type: 'demande' | 'institution' | 'mission'; id: string }} membre={Membre} />` (liste + ajout + modification de ses notes) ; `<Journal portee={{ type: 'demande' | 'institution' | 'mission' | 'admin'; id?: string }} />` qui traduit `action` et `details` en phrases via `espace.journal.*` et affiche le nom de l'acteur (profil) ; `TAILLE_PAGE = 50`.

Liste : filtres statut, assignée à (admin), « À purger » (admin) passés en paramètres d'URL ; tri par date décroissante. Fiche : coordonnées et besoin, boutons de transition issus de `transitionsPermises`, assignation (admin), suppression avec confirmation (admin, `sans_suite`), notes, journal. Tableau de bord : compteurs de `tableau_de_bord()` et dix dernières demandes visibles.

- [ ] **Step 1 : tests e2e qui échouent** : une demande déposée sur `/contact` apparaît « nouvelle » chez l'admin ; l'admin l'assigne à A ; A la voit, B ne la voit pas (liste vide et `/espace/demandes/<id>` → page 404 de l'espace) ; A la passe « sans suite » et ajoute une note → note et deux lignes de journal visibles ; le compteur du tableau de bord suit ; axe et 360 px sur liste et fiche.
- [ ] **Step 2 :** FAIL → implémenter → PASS ; lint, build, `npm test`, `npm run test:db` → OK.
- [ ] **Step 3 : commit** « Ajoute les pages Demandes, les notes, le journal et le tableau de bord ».

## Lot 3 — Institutions, contacts, missions

### Task 6 : Institutions, contacts, missions et conversion côté base

**Files :**
- Create : `supabase/migrations/20261208000004_phase2_missions.sql`, `src/lib/espace/parcours.ts`, `tests/unit/parcours.test.ts`, `tests/db/missions.test.ts`

**Interfaces :**
- Produces (SQL) :
  - `institutions(id, nom 2–200, sigle, type check in ('universite','institut','grande_ecole','centre_recherche','autre'), ville, pays default 'Cameroun', site_web check ('' or ~ '^https://'), created_at, updated_at)`
  - `contacts_institution(id, institution_id references institutions on delete cascade, nom, fonction, email, telephone, est_decideur boolean default false, created_at)`
  - `missions(id, institution_id references institutions, demande_id uuid unique null references demandes, formule text null check in (5 slugs), titre 2–200, etape smallint check 1–11, consultant_id uuid null references profils, date_debut date null, date_fin date null check (date_fin >= date_debut), etat text default 'en_cours' check in ('en_cours','terminee','abandonnee'), motif_cloture text null check (etat <> 'abandonnee' or motif_cloture <> ''), cloturee_le timestamptz null, created_at, updated_at)`
  - Clés étrangères `demandes.institution_id`, `demandes.mission_id` ; `notes_internes` + `institution_id`, `mission_id`, contrainte `num_nonnulls(demande_id, institution_id, mission_id) = 1`.
  - `est_consultant_de_mission(m uuid)`, `institution_liee(i uuid)` (admin, ou une mission de l'institution dont il est consultant) ; `peut_lire_demande` étendu : `or exists (mission issue de la demande dont il est consultant)`.
  - Déclencheur `missions_garde` : un non-admin ne change pas `consultant_id`, `institution_id`, `demande_id`, `formule` et ne rouvre pas (`etat` clos → `en_cours`) ; personne ne change `etape` d'une mission close ; `cloturee_le` posé à la clôture, vidé à la réouverture.
  - `convertir_demande(p_demande uuid, p_institution uuid null, p_nouvelle_institution jsonb null, p_contact jsonb null, p_titre text, p_formule text null, p_consultant uuid null) → uuid` (`security invoker`) : verrouille la demande (`for update`), exige `statut in ('nouvelle','en_qualification')` sinon erreur `deja_convertie`, crée ou rattache l'institution, crée le contact si fourni, crée la mission à l'étape 2 (consultant : `p_consultant`, sinon `assignee_a`), pose `sikolo.conversion = 'oui'` localement, passe la demande en `convertie` avec `institution_id` et `mission_id`, renvoie l'identifiant de la mission.
  - Droits : institutions et contacts : `select` si `institution_liee(id)` ; `insert/update` (et `delete` des contacts) admin. Missions : `select` si `est_consultant_de_mission(id)` ; `insert` admin ; `update (titre, etape, date_debut, date_fin, etat, motif_cloture, consultant_id, formule)` si `est_consultant_de_mission(id)`. Notes : lecture/création selon la cible (`peut_lire_demande`, `institution_liee`, `est_consultant_de_mission`).
  - Journal : institution et contact (`creation`, `modification`, portée `institution`) ; mission (`creation`, `changement_etape` avant/après, `changement_consultant`, `changement_dates`, `cloture` avec `etat` et motif, `reouverture`, portée `mission`) ; demande (`conversion`, portée `demande`). Lecture consultant étendue aux portées `mission` et `institution`.
  - `tableau_de_bord()` complété : `missions_en_cours_par_etape: { "1": n, …, "11": n }`, `missions_terminees`, `missions_abandonnees`.
- Produces (TS) : `ETAPES = [1, …, 11] as const`, `type Etape`, `type Phase = 'avant_vente' | 'engagement' | 'realisation' | 'bilan_fidelisation'`, `PHASES: Phase[]`, `phaseDeLEtape(e: Etape): Phase`, `etapesDeLaPhase(p: Phase): Etape[]`. Libellés dans `espace.parcours.etapes.<n>` et `espace.parcours.phases.<phase>` (texte exact des Global Constraints).

- [ ] **Step 1 : tests unitaires qui échouent** (`parcours.test.ts`) : `phaseDeLEtape(5) = 'avant_vente'`, `(6) = 'engagement'`, `(9) = 'realisation'`, `(10) = 'bilan_fidelisation'` ; `etapesDeLaPhase('engagement') = [6, 7]` ; chaque libellé `fr.json` égal au texte mot pour mot. FAIL → implémenter → PASS.
- [ ] **Step 2 : tests DB qui échouent** (`missions.test.ts`) :
  - l'admin convertit une demande assignée à A → mission à l'étape 2, consultant A, demande `convertie` avec `mission_id` ; un second appel → erreur `deja_convertie`, toujours une seule mission ; deux appels lancés en parallèle → une seule réussite ;
  - A convertit → refus ;
  - institution partagée : missions M1 (A) et M2 (B) → A lit l'institution, ses contacts et M1, pas M2 ni les notes et le journal de M2 ; B symétrique ; A lit la demande d'origine de M1 ;
  - l'admin réassigne M1 à B → A ne lit plus M1 ni sa demande d'origine ;
  - A passe M1 de l'étape 2 à 4 puis à 3 → deux lignes `changement_etape` avec avant/après ;
  - A clôt M1 `abandonnee` sans motif → erreur ; avec motif → OK ; change ensuite l'étape → erreur ; rouvre → erreur ; l'admin rouvre → OK ;
  - `tableau_de_bord()` d'A ne compte que ses missions en cours.
- [ ] **Step 3 :** FAIL → migration + `db reset` → PASS (tous les tests DB).
- [ ] **Step 4 : commit** « Ajoute institutions, contacts, missions, conversion et parcours client ».

### Task 7 : Pages Institutions et contacts

**Files :**
- Create : `src/app/espace/(membre)/institutions/page.tsx`, `…/institutions/nouvelle/page.tsx`, `…/institutions/[id]/page.tsx` (+ actions), `tests/e2e/espace/institutions.spec.ts`
- Modify : `src/lib/validation/espace.ts` (`schemaInstitution`, `schemaContact`), `messages/fr.json`

**Interfaces :**
- Consumes : Task 6 (SQL), `<Notes>`, `<Journal>`, `exigerMembre()`, `exigerAdmin()`.

- [ ] **Step 1 : tests e2e qui échouent** : l'admin crée une institution (site web `http://…` refusé avec un message relié au champ) et deux contacts, dont un décideur ; A ne voit l'institution qu'après qu'une de ses missions y est rattachée ; A ne voit pas les boutons de modification ; axe et 360 px.
- [ ] **Step 2 :** FAIL → implémenter → PASS ; lint, build, tests → OK.
- [ ] **Step 3 : commit** « Ajoute les pages Institutions et contacts ».

### Task 8 : Pages Missions, conversion et tableau de bord par phase

**Files :**
- Create : `src/app/espace/(membre)/missions/page.tsx`, `…/missions/nouvelle/page.tsx`, `…/missions/[id]/page.tsx` (+ actions), `src/app/espace/(membre)/demandes/[id]/convertir/page.tsx` (+ action), `src/components/espace/selecteur-etape.tsx`, `tests/e2e/espace/missions.spec.ts`
- Modify : `src/app/espace/(membre)/page.tsx`, `src/lib/validation/espace.ts` (`schemaMission`, `schemaConversion`, `schemaCloture`), `messages/fr.json`

**Interfaces :**
- Consumes : `convertir_demande`, `tableau_de_bord()`, `phaseDeLEtape`, `PHASES`, `etapesDeLaPhase` (Task 6).
- Produces : `<SelecteurEtape etape={Etape} desactive={boolean} />` — étape précédente, étape suivante, ou choix direct parmi les onze, regroupées par phase.

Conversion : formulaire pré-rempli depuis la demande (institution existante proposée si un nom identique existe, sinon nouvelle ; contact = la personne de la demande ; titre ; formule ; consultant). Fiche mission : étape, dates, consultant (admin), clore (terminée, ou abandonnée avec motif obligatoire), rouvrir (admin), lien vers la demande d'origine, notes, journal. Liste : filtres état (en cours par défaut), phase, étape, consultant. Tableau de bord : missions en cours regroupées par les quatre phases puis par étape, nombres de terminées et d'abandonnées.

- [ ] **Step 1 : tests e2e qui échouent** : conversion d'une demande assignée à A → fiche mission à « Prise de contact » ; double clic sur « Convertir » → une seule mission ; A avance à « Rendez-vous » puis revient à « Diagnostic initial » → journal montre les deux changements ; A abandonne avec motif → la mission disparaît de la liste par défaut et du compteur « avant-vente », apparaît dans le filtre « abandonnées » ; l'admin crée une mission sans demande → étape « Prospection » ; axe et 360 px sur liste, fiche, conversion, tableau de bord.
- [ ] **Step 2 :** FAIL → implémenter → PASS ; lint, build, tous les tests → OK.
- [ ] **Step 3 : commit** « Ajoute les pages Missions, la conversion des demandes et le suivi du parcours ».

## Lot 4 — Paramètres

### Task 9 : Paramètres, réseaux, tarifs et mise à jour immédiate du site

**Files :**
- Create : `supabase/migrations/20261208000005_phase2_parametres.sql`, `src/app/espace/(membre)/parametres/page.tsx` (+ actions), `tests/db/parametres.test.ts`, `tests/e2e/espace/parametres.spec.ts`
- Modify : `src/lib/validation/espace.ts` (`schemaCoordonnees`, `schemaReseau`, `schemaTarif`), `messages/fr.json`

**Interfaces :**
- Consumes : étiquettes de cache de phase 1 `parametres-publics`, `reseaux-sociaux`, `tarifs-publics` (`src/lib/donnees-publiques-cache.ts`).
- Produces (SQL) : admin : `update (email_contact, telephone, adresse, afficher_tarifs)` sur `parametres_site` ; `select/insert/update/delete` sur `reseaux_sociaux` ; `select` et `update (montant_min, montant_max, unite, note, est_hypothese, ordre, prestation)` sur `tarifs`, `insert/delete` seulement pour les lignes `formule is null` (déclencheur ou politique) ; consultant : aucun droit nouveau. Journal portée `admin` : `modification_coordonnees`, `affichage_tarifs` (avant/après), `modification_tarif`, `ajout_prestation`, `suppression_prestation`, `modification_reseau`, `ajout_reseau`, `suppression_reseau`.

Chaque action appelle `updateTag` sur l'étiquette concernée après un enregistrement réussi.

- [ ] **Step 1 : tests DB qui échouent** : consultant `update` sur `tarifs` ou `parametres_site` → refus ; admin supprime la ligne de la formule `diagnostic` → refus ; admin ajoute puis supprime une prestation → OK, deux lignes de journal ; admin active `afficher_tarifs` → `tarifs_publics()` renvoie 5 lignes pour `anon`.
- [ ] **Step 2 : tests e2e qui échouent** : l'admin saisit un e-mail de contact → visible **immédiatement** dans le pied de page du site (serveur de production des tests, sans attendre 5 minutes) ; il active « afficher les tarifs » → `/formules` montre « 250 000 FCFA » ; il le désactive → le prix disparaît aussitôt ; URL de réseau `http://…` refusée avec un message relié au champ ; un consultant sur `/espace/parametres` → renvoyé vers `/espace` ; axe et 360 px.
- [ ] **Step 3 :** FAIL → implémenter → PASS ; lint, build, tous les tests → OK.
- [ ] **Step 4 : commit** « Ajoute les paramètres de l'agence et la mise à jour immédiate du site public ».

### Task 10 : Finitions de la phase 2

**Files :**
- Modify : `README.md` (comptes, premier administrateur, Mailpit, réglage SMTP à faire en ligne), `docs/textes-reformules.md`, `.env.example`
- Test : `tests/e2e/espace/accessibilite.spec.ts`

- [ ] **Step 1 : test e2e** qui parcourt, en admin puis en consultant, chaque page de l'espace (y compris pages d'erreur et 404 de l'espace) avec axe, 360 px, et navigation au clavier jusqu'au contenu par le lien d'évitement. Corriger ce qu'il révèle.
- [ ] **Step 2 :** vérifier que `src/` ne contient `SUPABASE_SERVICE_ROLE_KEY` que dans `src/lib/supabase/admin.ts` (`grep`) et qu'aucun fichier client (`"use client"`) n'importe `@/lib/supabase/*`.
- [ ] **Step 3 :** `npm test`, `npm run test:db`, `npx playwright test`, lint, build → OK.
- [ ] **Step 4 : commit** « Finalise la phase 2 : accessibilité de l'espace et documentation ».
