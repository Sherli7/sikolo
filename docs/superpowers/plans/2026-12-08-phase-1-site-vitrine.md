# Phase 1 — Site vitrine public : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** construire le site public de SIKOLO Agence Conseil (six pages, formulaire « Demander un diagnostic » enregistré en base, pages légales, SEO de base), en français, prêt pour l'anglais.

**Architecture :** Next.js App Router. Les pages publiques sont rendues côté serveur avec revalidation (ISR, 5 min) : statiques pour le visiteur, et le build réussit même si la base est injoignable (repli sur « coordonnées vides »). Les textes vivent dans `messages/fr.json` (next-intl sans routage de langue pour l'instant). Supabase stocke paramètres, réseaux sociaux, tarifs (privés) et demandes ; toutes les tables sont sous RLS ; l'application n'utilise que la clé publique.

**Tech Stack :** Next.js 16, React, TypeScript strict, Tailwind CSS 4, shadcn/ui, next-intl 4, Supabase (supabase-js, Supabase CLI via `npx`), Zod, Vitest, Playwright, @axe-core/playwright.

**Spec :** `docs/cadrage-phase-0.md` (décisions au § 8) et chapitre 6 du mémoire (`FINAL Memoire NTYAM Paule Shannie Chanelle.pdf`, pp. 112–132).

## Global Constraints

- Tout texte visible est en français et vient de `messages/fr.json` : aucune chaîne en dur dans les composants.
- Libellés du mémoire repris **mot pour mot** (liste au § « Textes canoniques ») ; toute phrase rédigée par nous est ajoutée à `docs/textes-reformules.md` (clé, texte, raison).
- Le site ne cite ni l'Université de Bertoua, ni « UBe Numérique 360 », ni le mémoire ; aucune précaution propre au mémoire (« sens à confirmer », « hypothèse ») ; aucune institution présentée comme défaillante.
- Aucun prix n'est affiché tant que `parametres_site.afficher_tarifs = false`.
- Couleurs de la charte : `#5B7DB8`, `#C9A88A`, `#F8F7F5`, `#2E2E2E`. Polices : Playfair Display (titres, logo), Montserrat (texte), via `next/font/google` (auto-hébergées au build).
- **Contraste (écart à valider)** : `#5B7DB8` n'atteint que 4,14:1 sur blanc et 3,87:1 sur `#F8F7F5` ; `#C9A88A` 2,22:1. Ils sont réservés aux grands titres (≥ 24 px), aux filets et aux aplats décoratifs. Pour les liens, boutons et petits textes : bleu foncé `#4A6CA6` (4,92:1 sur `#F8F7F5`, blanc dessus 5,27:1) ; beige foncé `#7A5C42` si un texte beige est nécessaire (5,71:1).
- RLS activée sur toutes les tables ; la clé `service_role` n'apparaît nulle part dans `src/`.
- Secrets dans `.env.local` (non versionné) ; `.env.example` versionné.
- Après chaque tâche : `npm run lint` et `npm run build` sans erreur, puis commit atomique en français se terminant par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Écart avec le cadrage (à signaler à l'utilisatrice)

Le cadrage (§ 5.1) prévoyait les tables `poles` et `formules` avec leurs textes. Ces textes vont dans `messages/fr.json`, ce qui sert le futur bilinguisme ; la base ne garde que les **identifiants** (`pole` et `formule` en `text` avec contrainte CHECK sur les slugs) et les tarifs. Une édition des textes depuis l'administration n'a pas été demandée.

## Review Focus

1. Formulaire soumis par un robot (champ piège rempli, envoi en moins de 3 s) → refus silencieux qui affiche quand même l'accusé de réception, sans écriture en base.
2. Base injoignable au moment du build ou d'une visite → le site s'affiche, sans coordonnées ni réseaux ; le formulaire affiche une erreur claire et conserve la saisie.
3. Requête directe avec la clé publique sur `tarifs` ou `demandes` (lecture), ou insertion d'une demande avec `statut = 'convertie'` → refusée par la RLS.
4. Navigation au clavier seule et lecteur d'écran : lien d'évitement, focus visible, erreurs du formulaire annoncées et reliées à leur champ.
5. Écran de 360 px de large : menu repliable utilisable, aucun défilement horizontal.

---

## Textes canoniques (mot pour mot)

| Clé `fr.json` | Texte | Source |
|---|---|---|
| `marque.nom` | SIKOLO Agence Conseil | § 1.1 |
| `marque.slogan` | Le savoir au service de la transformation | § 1.1 |
| `marque.signature` | Conseiller aujourd'hui, valoriser demain. | § 1.3 |
| `verbes.*` | diagnostiquer (comprendre l'existant avant de proposer), structurer (organiser supports, contenus, responsabilités et circuits), transmettre (former les équipes pour qu'elles gardent la main), transformer (accompagner la mise en œuvre progressive) | § 1.1 |
| `valeurs` | savoir, intégrité, excellence, innovation, responsabilité, proximité | § 1.1 |
| `poles.*.libelle` | L'audit et le diagnostic numérique · Le conseil et la structuration · L'accompagnement et la gestion des plateformes · La formation · L'intelligence artificielle responsable | § 2.3 (5ᵉ : « Le pôle intelligence artificielle responsable » → libellé de titre **[reformulation]**) |
| `poles.*.description` | phrases du § 2.3 décrivant chaque pôle, sans la phrase « Le pôle intelligence artificielle responsable est le moins fondé… » | § 2.3 |
| `methode.niveaux.*` | les trois questions du § 2.4, formules complètes (cf. cadrage § 1, lignes 2–3) | § 2.4 |
| `methode.temps.*` | Cadrage, Recueil, Analyse, Restitution, Plan d'action + la phrase du § 2.4 qui décrit chacun | § 2.4 |
| `formules.*` | pack diagnostic (audit, rapport, recommandations hiérarchisées) · pack structuration (audit, stratégie, ligne et calendrier éditoriaux) · pack accompagnement · pack intelligence artificielle responsable · pack transformation, sur devis · « Une proposition personnalisée reste possible. » | § 4.2 |
| `agence.mission`, `agence.vision`, `agence.proposition`, `agence.transfert` | phrases du § 1.1 (« La mission est d'accompagner… », « de contribuer à la transformation responsable des institutions académiques », proposition de valeur du § 2.3, « L'agence ne doit pas créer de dépendance durable… ») | § 1.1, § 2.3 |

Les slugs : pôles `audit`, `conseil`, `accompagnement`, `formation`, `ia-responsable` ; formules `diagnostic`, `structuration`, `accompagnement`, `ia-responsable`, `transformation`.

---

### Task 1 : Socle Next.js, thème de la charte, textes et gabarit

**Files :**
- Create : projet via `create-next-app` (TS, ESLint, Tailwind, App Router, `src/`, alias `@/*`), `src/i18n/request.ts`, `messages/fr.json`, `src/app/layout.tsx`, `src/app/globals.css`, `src/components/site/en-tete.tsx`, `src/components/site/pied-de-page.tsx`, `src/components/site/lien-evitement.tsx`, `public/logo.png` (copie de `docs/logo-provisoire.png`), `vitest.config.ts`, `tests/unit/messages.test.ts`, `docs/textes-reformules.md`, `.env.example`, `README.md`
- Modify : `.gitignore` (garder l'existant)

**Interfaces :**
- Produces : `getTranslations(namespace)` / `useTranslations` disponibles partout ; variables CSS `--sikolo-bleu`, `--sikolo-bleu-fonce`, `--sikolo-beige`, `--sikolo-beige-fonce`, `--sikolo-creme`, `--sikolo-texte` et classes Tailwind associées (`bg-creme`, `text-bleu-fonce`, `font-titre`, `font-texte`) ; composant `<PiedDePage parametres={ParametresPublics} reseaux={ReseauSocial[]} />` (types définis en Task 2, props facultatives ici).

- [ ] **Step 1 :** créer l'application Next.js dans un dossier temporaire puis déplacer son contenu à la racine (le dossier n'est pas vide) ; `npm run build` passe.
- [ ] **Step 2 :** installer `next-intl`, configurer le mode « sans routage » (`locale: 'fr'`), `lang="fr"` sur `<html>`.
- [ ] **Step 3 : test qui échoue** — `tests/unit/messages.test.ts` :
  - `marque.slogan === "Le savoir au service de la transformation"` ;
  - `marque.signature === "Conseiller aujourd'hui, valoriser demain."` ;
  - `Object.keys(poles)` = les 5 slugs dans l'ordre ; `Object.keys(formules)` = les 5 slugs dans l'ordre ;
  - aucune valeur de `fr.json` ne contient `Bertoua`, `UBe`, `mémoire`, `hypothèse`, `à confirmer` (insensible à la casse).
- [ ] **Step 4 :** `npx vitest run tests/unit` → FAIL.
- [ ] **Step 5 :** remplir `messages/fr.json` avec les textes canoniques et la navigation ; `docs/textes-reformules.md` avec chaque phrase rédigée.
- [ ] **Step 6 :** `npx vitest run tests/unit` → PASS.
- [ ] **Step 7 :** thème Tailwind (couleurs, polices `next/font/google`), gabarit : lien d'évitement vers `#contenu`, en-tête (logo + nom, navigation des six pages, menu repliable sous 768 px, bouton « Demander un diagnostic »), `<main id="contenu">`, pied de page (signature, liens légaux).
- [ ] **Step 8 :** initialiser shadcn/ui (composants `button`, `input`, `textarea`, `select`, `checkbox`, `label`, `sheet` pour le menu mobile).
- [ ] **Step 9 :** scripts `package.json` : `lint`, `build`, `test` (vitest unit), `test:db`, `test:e2e`. `npm run lint && npm run build` → OK.
- [ ] **Step 10 : commit** « Crée le socle Next.js avec la charte SIKOLO et les textes du site ».

### Task 2 : Base de données de la phase 1 (schéma, RLS, données initiales)

**Files :**
- Create : `supabase/config.toml` (via `npx supabase init`), `supabase/migrations/20261208000001_phase1.sql`, `supabase/seed.sql`, `tests/db/rls.test.ts`, `tests/db/client.ts`, `vitest.db.config.ts`

**Interfaces :**
- Produces (SQL) :
  - `parametres_site(id smallint pk check (id = 1), email_contact text, telephone text, adresse text, afficher_tarifs boolean not null default false, updated_at timestamptz)`
  - `reseaux_sociaux(id uuid pk, plateforme text not null, url text not null default '', ordre int, actif boolean default true)`
  - `tarifs(id uuid pk, formule text null check (formule in (5 slugs)), prestation text null, montant_min int, montant_max int, unite text check (unite in ('forfait','jour','session','mois')), devise text default 'XAF', est_hypothese boolean default true, note text, ordre int)` — exactement un de `formule`/`prestation` renseigné (CHECK).
  - `demandes(id uuid pk, institution text, nom text, fonction text, email text, telephone text, besoin text, pole text null check (pole in (5 slugs)), consentement boolean not null check (consentement), consentement_le timestamptz not null default now(), statut text not null default 'nouvelle' check (statut in ('nouvelle','en_qualification','convertie','sans_suite')), created_at timestamptz default now())`, avec CHECK de longueur (institution, nom, fonction ≤ 200 ; email ≤ 254 ; téléphone ≤ 40 ; besoin ≤ 5000).
  - fonction `tarifs_publics()` `security definer`, `stable` : renvoie les lignes de `tarifs` où `formule is not null` **seulement si** `afficher_tarifs` est vrai, sinon aucune ligne.
- Politiques : `anon`/`authenticated` lisent `parametres_site` et `reseaux_sociaux` (actifs, url non vide) ; **aucune** politique de lecture sur `tarifs` et `demandes` ; `anon` peut insérer dans `demandes` avec `WITH CHECK (statut = 'nouvelle')`. Droits colonne : `revoke all on demandes from anon; grant insert (institution, nom, fonction, email, telephone, besoin, pole, consentement) on demandes to anon`.
- Seed : une ligne `parametres_site` vide (afficher_tarifs = false) ; réseaux LinkedIn, Facebook, WhatsApp avec `url = ''` ; tarifs du tableau 3 (8 prestations) et du § 4.2 (diagnostic 250 000 forfait ; structuration 550 000–750 000 ; accompagnement 200 000–500 000 mois ; IA responsable 250 000–500 000 ; transformation sans montant, `note = 'sur devis'`).

- [ ] **Step 1 :** démarrer Docker Desktop, `npx supabase init`, `npx supabase start` ; reporter l'URL et la clé publique locales dans `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) et leurs noms dans `.env.example`.
- [ ] **Step 2 : tests qui échouent** — `tests/db/rls.test.ts`, client anonyme :
  - `select` sur `tarifs` → 0 ligne ou erreur de permission ;
  - `rpc('tarifs_publics')` → `[]` ;
  - `insert` d'une demande valide (sans `select` en retour) → pas d'erreur ;
  - `select` sur `demandes` → 0 ligne ;
  - `insert` avec `statut: 'convertie'` → erreur ;
  - `insert` avec `consentement: false` → erreur ;
  - `insert` avec `pole: 'inconnu'` → erreur ;
  - `select` sur `reseaux_sociaux` → uniquement des lignes à url non vide (0 avec le seed).
- [ ] **Step 3 :** `npm run test:db` → FAIL (tables absentes).
- [ ] **Step 4 :** écrire la migration et le seed ; `npx supabase db reset`.
- [ ] **Step 5 :** `npm run test:db` → PASS.
- [ ] **Step 6 :** ajouter un test qui bascule `afficher_tarifs` à vrai (connexion `postgres` locale dans le test, jamais dans `src/`) et vérifie que `tarifs_publics()` renvoie 5 lignes, puis le remet à faux. PASS.
- [ ] **Step 7 : commit** « Ajoute le schéma de la phase 1 avec RLS et les données initiales ».

### Task 3 : Accès aux données publiques et pied de page dynamique

**Files :**
- Create : `src/lib/supabase/public.ts`, `src/lib/donnees-publiques.ts`, `tests/unit/donnees-publiques.test.ts`
- Modify : `src/app/layout.tsx`, `src/components/site/pied-de-page.tsx`

**Interfaces :**
- Produces :
  - `type ParametresPublics = { email: string | null; telephone: string | null; adresse: string | null; afficherTarifs: boolean }`
  - `type ReseauSocial = { plateforme: string; url: string }`
  - `type TarifPublic = { formule: SlugFormule; min: number | null; max: number | null; unite: 'forfait'|'jour'|'session'|'mois'; note: string | null }`
  - `getParametresPublics(client?): Promise<ParametresPublics>` — repli `{ email: null, telephone: null, adresse: null, afficherTarifs: false }` en cas d'erreur ; chaînes vides → `null`.
  - `getReseauxSociaux(client?): Promise<ReseauSocial[]>` — repli `[]`.
  - `getTarifsPublics(client?): Promise<TarifPublic[]>` — repli `[]`.
  - `formaterMontant(t: TarifPublic): string` — ex. `"250 000 FCFA"`, `"550 000 – 750 000 FCFA"`, `"200 000 – 500 000 FCFA par mois"`, `"Sur devis"`.

- [ ] **Step 1 : tests qui échouent** (client simulé) : erreur Supabase → valeurs de repli ; `email: ''` → `null` ; `formaterMontant` sur les quatre cas ci-dessus (espace insécable fine comme séparateur des milliers via `Intl.NumberFormat('fr-FR')`).
- [ ] **Step 2 :** `npm test` → FAIL. **Step 3 :** implémenter. **Step 4 :** `npm test` → PASS.
- [ ] **Step 5 :** le gabarit charge paramètres et réseaux (`revalidate = 300`) ; le pied de page affiche coordonnées et réseaux **seulement s'ils existent** (liens réseaux : `rel="noopener noreferrer"`, nom de la plateforme comme texte accessible).
- [ ] **Step 6 :** `npm run build` avec Supabase arrêté → OK (repli) ; avec Supabase démarré → OK.
- [ ] **Step 7 : commit** « Affiche coordonnées et réseaux sociaux configurables, masqués s'ils sont vides ».

### Task 4 : Pages L'agence, Nos pôles, Notre méthode, Formules

**Files :**
- Create : `src/app/(public)/agence/page.tsx`, `src/app/(public)/poles/page.tsx`, `src/app/(public)/methode/page.tsx`, `src/app/(public)/formules/page.tsx`, `src/components/site/appel-diagnostic.tsx`
- Modify : `messages/fr.json`, `docs/textes-reformules.md`

**Interfaces :**
- Consumes : `getParametresPublics`, `getTarifsPublics`, `formaterMontant` (Task 3).
- Produces : `<AppelDiagnostic pole?: SlugPole />` — lien vers `/contact?pole=<slug>` ; ancres `#audit`, `#conseil`, `#accompagnement`, `#formation`, `#ia-responsable` sur `/poles`.

- [ ] **Step 1 :** `/agence` : présentation, quatre verbes, mission, vision, six valeurs, transfert de compétences, origine du nom (sans « sens à confirmer »).
- [ ] **Step 2 :** `/poles` : cinq sections avec ancre, chacune terminée par `<AppelDiagnostic pole=… />` ; le pôle audit est présenté comme « porte d'entrée ».
- [ ] **Step 3 :** `/methode` : trois niveaux (formules complètes), règle des quatre natures de sources, cinq temps, classement des recommandations, plan d'action (responsable, échéance, indicateur).
- [ ] **Step 4 :** `/formules` : cinq formules et leur contenu ; prix affichés **uniquement** si `getTarifsPublics()` renvoie des lignes ; mention « Une proposition personnalisée reste possible. ».
- [ ] **Step 5 :** `metadata` (title, description) sur chaque page ; `npm run lint && npm run build` → OK ; `npm test` → PASS.
- [ ] **Step 6 : commit** « Ajoute les pages L'agence, Nos pôles, Notre méthode et Formules ».

### Task 5 : Accueil

**Files :**
- Create : `src/app/(public)/page.tsx`
- Modify : `messages/fr.json`, `docs/textes-reformules.md`

- [ ] **Step 1 :** sections : bandeau (nom, slogan, bouton « Demander un diagnostic »), quatre verbes, cinq pôles (liens vers les ancres de `/poles`), aperçu de la méthode (trois niveaux, lien `/methode`), signature en clôture. Aucun chiffre, aucun témoignage, aucune référence client.
- [ ] **Step 2 :** `npm run lint && npm run build` → OK.
- [ ] **Step 3 : commit** « Ajoute la page d'accueil ».

### Task 6 : Formulaire « Demander un diagnostic »

**Files :**
- Create : `src/lib/validation/demande.ts`, `src/app/(public)/contact/page.tsx`, `src/app/(public)/contact/actions.ts`, `src/app/(public)/contact/formulaire-demande.tsx`, `tests/unit/demande.test.ts`, `tests/unit/soumettre-demande.test.ts`

**Interfaces :**
- Produces :
  - `schemaDemande` (Zod) : `institution` (2–200), `nom` (2–200), `fonction` (2–200), `email` (e-mail, ≤ 254), `telephone` (6–40, chiffres, espaces, `+`, `.`, `-`, `(`, `)`), `besoin` (10–5000), `pole` (un des 5 slugs ou `''` → `null`, libellé de l'option vide : « Je ne sais pas encore » **[ajout]**), `consentement` (`true` obligatoire) ; tous les textes `trim`.
  - `type EtatFormulaire = { statut: 'initial' | 'succes' | 'erreur'; erreurs?: Partial<Record<ChampDemande, string>>; message?: string; valeurs?: Partial<Record<ChampDemande, string>> }`
  - `soumettreDemande(etat: EtatFormulaire, formData: FormData): Promise<EtatFormulaire>` (Server Action) ; logique testable dans `traiterDemande(formData, { inserer, maintenant })`.
  - Anti-robots : champ caché `site_web` (piège) et champ `debut` (horodatage au rendu) ; si piège rempli ou envoi < 3 000 ms → renvoie `succes` **sans** insérer.

- [ ] **Step 1 : tests qui échouent** — `demande.test.ts` : données valides → succès ; e-mail invalide → erreur sur `email` ; `consentement` absent → erreur ; `pole: ''` → `null` ; `pole: 'autre'` → erreur ; besoin de 9 caractères → erreur. `soumettre-demande.test.ts` : piège rempli → `succes` et `inserer` non appelé ; envoi à 1 s → `succes` et non appelé ; insertion en échec → `erreur` avec `valeurs` conservées ; cas nominal → `inserer` appelé une fois avec `pole` normalisé.
- [ ] **Step 2 :** `npm test` → FAIL. **Step 3 :** implémenter schéma, `traiterDemande`, action. **Step 4 :** `npm test` → PASS.
- [ ] **Step 5 :** page `/contact` : formulaire (shadcn/ui), `?pole=` présélectionne le pôle, messages d'erreur reliés aux champs (`aria-describedby`, `aria-invalid`), résumé d'erreurs focalisé ; en cas de succès, le formulaire est remplacé par l'accusé de réception (`role="status"`, focus déplacé dessus) ; coordonnées et réseaux affichés s'ils existent ; lien vers la politique de confidentialité sous la case de consentement.
- [ ] **Step 6 :** essai manuel avec Supabase local : une demande apparaît dans `demandes` (`npx supabase db` / Studio local).
- [ ] **Step 7 :** `npm run lint && npm run build` → OK. **Step 8 : commit** « Ajoute le formulaire Demander un diagnostic enregistré en base ».

### Task 7 : Pages légales, SEO de base, accessibilité et parcours de bout en bout

**Files :**
- Create : `src/app/(public)/mentions-legales/page.tsx`, `src/app/(public)/confidentialite/page.tsx`, `src/app/not-found.tsx`, `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/opengraph-image.png` (dérivée du logo, 1200 × 630), `src/app/icon.png`, `playwright.config.ts`, `tests/e2e/site.spec.ts`
- Modify : `src/app/layout.tsx` (`metadataBase` depuis `NEXT_PUBLIC_SITE_URL`, défaut `http://localhost:3000`), `.env.example`

- [ ] **Step 1 :** pages légales avec champs **à compléter** visiblement marqués (éditeur, responsable de publication, hébergeurs Vercel et Supabase région Paris, finalité du formulaire, conservation 12 mois pour une demande sans suite, droits et contact) ; `robots: { index: false }` sur ces deux pages tant qu'elles sont incomplètes.
- [ ] **Step 2 :** `sitemap.ts` (6 pages publiques), `robots.ts` (autorise tout sauf `/espace`, référence le sitemap), page 404 en français.
- [ ] **Step 3 : tests e2e qui échouent** — `tests/e2e/site.spec.ts` :
  - chaque page publique répond 200 et n'a **aucune** violation axe de niveau `serious` ou `critical` ;
  - la page d'accueil contient le slogan et la signature exacts ;
  - à 360 px : `document.documentElement.scrollWidth <= 360` sur chaque page ; le menu s'ouvre et mène à `/methode` ;
  - au clavier : premier `Tab` → lien d'évitement visible, `Entrée` → focus dans `#contenu` ;
  - formulaire vide soumis → message d'erreur sur le champ e-mail, relié par `aria-describedby` ;
  - formulaire valide (après 3 s) → accusé de réception visible ;
  - `/formules` ne contient pas « FCFA » ;
  - `/sitemap.xml` liste les 6 pages ; `/robots.txt` interdit `/espace`.
- [ ] **Step 4 :** `npm run test:e2e` → FAIL sur ce qui manque ; corriger ; → PASS.
- [ ] **Step 5 :** `npm run lint && npm run build && npm test && npm run test:db && npm run test:e2e` → tout OK.
- [ ] **Step 6 : commit** « Ajoute pages légales, sitemap, robots et tests de bout en bout ».
