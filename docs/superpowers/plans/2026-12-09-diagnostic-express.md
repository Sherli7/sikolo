# Diagnostic express d'un site — plan de construction

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** une page publique `/diagnostic-express` où un visiteur colle l'adresse d'un site et lit, en moins de 15 s, des constats automatiques tirés de la grille du tableau 1.

**Architecture :** des modules purs (adresse, IP interdites, extraction HTML, constats) testés sur des exemples ; un module serveur de lecture sûre (`node:http`/`node:https` avec une résolution DNS vérifiée) ; une limite d'essais en base (fonction réservée au `service_role`) ; une Server Action et une page qui affichent les constats via des clés de `messages/fr.json`.

**Tech Stack :** Next.js 16 (Server Actions, `useActionState`), Zod 4, next-intl, `node-html-parser` (nouvelle dépendance), `node:net` `BlockList`, Supabase (migration, RPC), Vitest, Playwright + axe.

**Spec :** `docs/superpowers/specs/2026-12-09-diagnostic-express-design.md`

## Global Constraints

- Aucune intelligence artificielle ; aucun score global ; rien d'enregistré sur l'adresse analysée ni le résultat.
- Quatre appréciations, exactement : `appui`, `limite`, `a_noter`, `non_verifie` (libellés « Appui », « Limite », « À noter », « Non vérifié »). Le mot « nature » n'apparaît pas sur la page ; la page dit que tous les constats sont des faits observés.
- Lecture : `http`/`https`, ports 80 et 443, pas d'identifiants ; 5 redirections au plus, chacune revérifiée ; 8 s pour la page d'accueil, 3 s par lien vérifié, 15 s au total ; 2 Mo lus au plus ; `Content-Type` HTML exigé ; 20 liens vérifiés au plus, 3 en parallèle par domaine ; agent `SIKOLO-diagnostic-express (+<NEXT_PUBLIC_SITE_URL>/diagnostic-express)`.
- Adresses refusées : privées, bouclage, locales au lien, multicast, réservées, IPv4 et IPv6, IPv4 mappées en IPv6, `169.254.169.254`. Connexion à l'IP vérifiée, sans nouvelle résolution.
- Limite : 5 analyses par empreinte et par heure, 200 par heure au total ; empreinte = SHA-256 de `DIAGNOSTIC_SEL` + IP ; lignes de plus de 24 h supprimées ; base injoignable ⇒ refus (message « serveur »).
- Seuils : page lourde au-delà de 500 Ko de HTML ; temps de réponse toujours « à noter », « mesuré depuis l'Europe » ; contenu jugé chargé par JavaScript sous 200 caractères de texte visible.
- Réseaux : 403, 429, 999 ou page de connexion ⇒ `non_verifie`, jamais « cassé » ; cassé = DNS en échec, 404 ou 410.
- `SUPABASE_SERVICE_ROLE_KEY` reste lue seulement dans `src/lib/supabase/admin.ts`. RLS activée sur la nouvelle table.
- Textes en français dans `messages/fr.json` ; garde de phase 1 (`tests/unit/messages.test.ts`) ; nouveaux textes dans `docs/textes-reformules.md`, marqués « à valider ».
- WCAG 2.1 AA (axe sans violation), pas de défilement horizontal à 360 px.
- Commits atomiques en français, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Adresse saisie sans protocole (`exemple.cm`), avec espaces, majuscules ou accents (`université.cm`) → normalisée en `https://…`, ou message clair ; jamais d'erreur brute. *(Task 1 : `normaliserAdresse` sur ces cas.)*
2. Une redirection publique vers une adresse interne (`http://127.0.0.1`, `169.254.169.254`) ou un nom DNS qui résout vers une IP privée → refus, rien n'est lu. *(Task 2 : test « redirection vers une IP interne ».)*
3. Un site qui répond 403 ou 503 à notre robot (pare-feu) → message « inaccessible » honnête, aucun constat. *(Task 6 : test `diagnostiquer` sur un 403.)*
4. Page en ISO-8859-1 (titre accentué) → titre lu correctement. *(Task 2 : test de décodage selon `charset`.)*
5. Double clic sur « Analyser le site » → bouton désactivé pendant l'analyse, un seul résultat affiché. *(Task 7 : e2e.)*

---

## Fichiers

```
src/lib/diagnostic/
  adresse.ts          normaliserAdresse (pur)
  ip.ts               estIpInterdite (pur, BlockList)
  lecture.ts          lireSansDanger (server-only) + hotesDeTest
  extraction.ts       extraire (pur, node-html-parser)
  verification.ts     verifierLiens (concurrence, classement des statuts)
  constats.ts         etablirConstats (pur) + types Constat, Appreciation
  limite.ts           empreinteDe, essaiPermis (server-only)
  diagnostiquer.ts    diagnostiquer (orchestration, server-only)
src/app/(public)/diagnostic-express/
  page.tsx, actions.ts, formulaire-diagnostic.tsx, resultat.tsx
supabase/migrations/20261209000001_diagnostic_express.sql
tests/unit/diagnostic-*.test.ts, tests/unit/exemples-diagnostic/*.html
tests/db/diagnostic.test.ts
tests/e2e/faux-site/serveur.mjs, tests/e2e/diagnostic.spec.ts
```

---

### Task 1 : adresse saisie et IP interdites

**Files :** Create `src/lib/diagnostic/adresse.ts`, `src/lib/diagnostic/ip.ts` · Test `tests/unit/diagnostic-adresse.test.ts`

**Interfaces :**
- Produces : `normaliserAdresse(saisie: string, hotesAutorises: string[] = []): { ok: true; url: URL } | { ok: false; erreur: "vide" | "invalide" | "protocole" | "port" | "identifiants" }` ; `estIpInterdite(ip: string): boolean`.

- [ ] **Step 1 : tests qui échouent**
  - `normaliserAdresse("  Exemple.CM ")` → `ok`, `url.href === "https://exemple.cm/"`.
  - `normaliserAdresse("université.cm")` → `ok`, `url.hostname === "xn--universit-j4a.cm"`.
  - `"http://exemple.cm"` → garde `http:` ; `""` → `vide` ; `"ftp://x.cm"` → `protocole` ; `"https://x.cm:8080"` → `port` ; `"https://a:b@x.cm"` → `identifiants` ; `"pas une adresse"` → `invalide` ; `"https://localhost"` → `invalide` (nom sans point) ; `normaliserAdresse("http://127.0.0.1:3201", ["127.0.0.1:3201"])` → `ok` (seule exception aux règles de port, réservée aux hôtes de test).
  - `estIpInterdite` vrai pour `127.0.0.1`, `10.1.2.3`, `172.16.0.1`, `192.168.1.1`, `169.254.169.254`, `100.64.0.1`, `0.0.0.0`, `224.0.0.1`, `::1`, `fc00::1`, `fe80::1`, `::ffff:127.0.0.1`, `ff02::1` ; faux pour `41.202.219.1`, `2001:4860:4860::8888`.
- [ ] **Step 2 :** `npx vitest run tests/unit/diagnostic-adresse.test.ts` → FAIL (modules absents).
- [ ] **Step 3 :** implémenter. `ip.ts` : un `BlockList` de `node:net` (sous-réseaux IPv4 et IPv6 ci-dessus, plus `198.18.0.0/15`, `240.0.0.0/4`, `2001:db8::/32`) ; une IPv4 mappée est convertie avant le test.
- [ ] **Step 4 :** même commande → PASS.
- [ ] **Step 5 :** commit « Ajoute la validation des adresses du diagnostic express ».

### Task 2 : lecture sûre d'une adresse

**Files :** Create `src/lib/diagnostic/lecture.ts` · Test `tests/unit/diagnostic-lecture.test.ts` (serveur HTTP local lancé dans le test)

**Interfaces :**
- Consumes : `estIpInterdite`.
- Produces :
  ```ts
  type Lecture =
    | { ok: true; urlFinale: URL; statut: number; typeContenu: string; corps: string; octets: number; dureeMs: number; redirections: URL[] }
    | { ok: false; raison: "interdite" | "dns" | "delai" | "trop_lourd" | "redirections" | "connexion" };
  lireSansDanger(url: URL, options: { delaiMs: number; tailleMax: number; methode?: "GET" | "HEAD"; hotesAutorises?: string[] }): Promise<Lecture>;
  hotesDeTest(env: NodeJS.ProcessEnv): string[];
  ```
- `hotesAutorises` (forme `hote:port`) est la seule exception à `estIpInterdite`. `hotesDeTest` lit `DIAGNOSTIC_HOTES_TEST` (liste séparée par des virgules) et renvoie `[]` si `VERCEL` est défini ou si `NODE_ENV === "production"` sans `SIKOLO_E2E === "1"`.

- [ ] **Step 1 : tests qui échouent** (serveur local sur `127.0.0.1`, port libre)
  - sans `hotesAutorises` → `{ ok: false, raison: "interdite" }` ;
  - avec l'hôte autorisé : 200 HTML lu, `octets` et `dureeMs` renseignés ;
  - 6 redirections enchaînées → `redirections` ; 5 → lu ;
  - redirection de l'hôte autorisé vers `http://127.0.0.2:<port>/` → `interdite` (redirection vers une IP interne) ;
  - réponse de 3 Mo avec `tailleMax: 2_000_000` → `trop_lourd` ; réponse lente de 2 s avec `delaiMs: 500` → `delai` ;
  - corps `latin1` avec `Content-Type: text/html; charset=iso-8859-1` et `<title>Université</title>` → `corps` contient `Université` ; même chose avec `<meta charset="iso-8859-1">` sans en-tête ;
  - `hotesDeTest({ DIAGNOSTIC_HOTES_TEST: "127.0.0.1:3201", VERCEL: "1" })` → `[]` ; avec `SIKOLO_E2E: "1"`, `NODE_ENV: "production"` → `["127.0.0.1:3201"]`.
- [ ] **Step 2 :** `npx vitest run tests/unit/diagnostic-lecture.test.ts` → FAIL.
- [ ] **Step 3 :** implémenter avec `node:http`/`node:https` et l'option `lookup` : résoudre (`dns.lookup`, `all: true`), refuser si une IP est interdite, connecter à l'IP vérifiée (SNI conservé). Redirections suivies à la main (chaque `Location` repasse par `normaliserAdresse(location, hotesAutorises)` puis la vérification). Décodage avec `TextDecoder` selon le `charset` de l'en-tête, sinon de la balise `meta`, sinon UTF-8. En-tête `User-Agent` de la contrainte globale. `import "server-only"` n'est pas mis dans ce fichier (testé sous Vitest) ; seul `diagnostiquer.ts` le porte.
- [ ] **Step 4 :** même commande → PASS.
- [ ] **Step 5 :** commit « Ajoute la lecture sûre des pages à diagnostiquer ».

### Task 3 : extraction des éléments de la page

**Files :** `npm install node-html-parser` · Create `src/lib/diagnostic/extraction.ts`, `tests/unit/exemples-diagnostic/{complet,lacunaire,javascript}.html` · Test `tests/unit/diagnostic-extraction.test.ts`

**Interfaces :**
- Produces :
  ```ts
  type Plateforme = "facebook" | "instagram" | "linkedin" | "x" | "youtube" | "tiktok" | "whatsapp";
  type Extraits = {
    titre: string | null; description: string | null; langue: string | null; versionsLinguistiques: number;
    viewport: boolean; images: { total: number; sansTexte: number };
    contact: { email: boolean; telephone: boolean; page: boolean };
    reseaux: { plateforme: Plateforme; href: string; vide: boolean }[];
    liensInternes: URL[]; texteVisible: number;
  };
  extraire(html: string, base: URL): Extraits;
  ```
- `versionsLinguistiques` = nombre de `hreflang` distincts, ou 2 si un lien dont le texte est « English », « Français », « EN » ou « FR » pointe ailleurs. `liensInternes` : même domaine, sans ancre ni doublon, ceux du `<nav>`/`<header>` d'abord, 10 au plus. `vide` = `href` absent, `#` ou `javascript:`. `texteVisible` exclut `script`, `style`, `noscript`, `template`.

- [ ] **Step 1 : tests qui échouent** sur les trois exemples : `complet.html` (titre, description, `lang="fr"`, `hreflang` en/fr, viewport, 3 images décrites, `mailto:`, `tel:`, Facebook et LinkedIn valides, 4 liens de menu) ; `lacunaire.html` (titre seul, pas de `lang` ni de viewport, 2 images sur 3 sans `alt`, un `alt=""`, Facebook `href="#"`, aucune coordonnée) → `sansTexte === 2`, `reseaux[0].vide === true` ; `javascript.html` (`<div id="root"></div>` et un script) → `texteVisible < 200`.
- [ ] **Step 2 :** `npx vitest run tests/unit/diagnostic-extraction.test.ts` → FAIL.
- [ ] **Step 3 :** implémenter avec `node-html-parser`.
- [ ] **Step 4 :** → PASS.
- [ ] **Step 5 :** commit « Extrait de la page les éléments à diagnostiquer ».

### Task 4 : vérification des liens

**Files :** Create `src/lib/diagnostic/verification.ts` · Test `tests/unit/diagnostic-verification.test.ts`

**Interfaces :**
- Consumes : la forme de `lireSansDanger` (injectée).
- Produces : `type EtatLien = "ok" | "casse" | "refuse" | "delai"` ; `verifierLiens(urls: string[], lire: (url: URL) => Promise<Lecture>, options?: { max?: number; parDomaine?: number }): Promise<{ url: string; etat: EtatLien }[]>` (défauts 20 et 3) ; `etatDeLecture(l: Lecture): EtatLien`.
- Classement : 2xx/3xx ⇒ `ok` ; 404/410 ou `dns` ⇒ `casse` ; 401/403/429/999, `interdite`, ou URL finale contenant `/login`, `/accounts/login`, `authwall` ⇒ `refuse` ; `delai`/`connexion` ⇒ `delai` ; autres 5xx ⇒ `delai` (non vérifié). `HEAD` d'abord, `GET` si 405.

- [ ] **Step 1 : tests qui échouent** avec un `lire` simulé : chaque statut ci-dessus → l'état attendu ; 25 URL → 20 vérifiées ; jamais plus de 3 appels simultanés pour un même domaine (compteur dans le faux `lire`).
- [ ] **Step 2 :** `npx vitest run tests/unit/diagnostic-verification.test.ts` → FAIL.
- [ ] **Step 3 :** implémenter.
- [ ] **Step 4 :** → PASS.
- [ ] **Step 5 :** commit « Vérifie les liens de réseaux et les liens internes ».

### Task 5 : constats

**Files :** Create `src/lib/diagnostic/constats.ts` · Modify `messages/fr.json` (`diagnostic.constats.*`, `diagnostic.aspects.*`, `diagnostic.criteres.*`, `diagnostic.appreciations.*`) · Test `tests/unit/diagnostic-constats.test.ts`

**Interfaces :**
- Consumes : `Extraits`, `EtatLien`, `Lecture` (réussie).
- Produces :
  ```ts
  type Appreciation = "appui" | "limite" | "a_noter" | "non_verifie";
  type Constat = { aspect: Aspect; cle: string; appreciation: Appreciation; critere: Critere; valeurs?: Record<string, string | number> };
  etablirConstats(e: { urlSaisie: URL; lecture: Lecture & { ok: true }; extraits: Extraits; reseaux: { url: string; etat: EtatLien }[]; internes: { url: string; etat: EtatLien }[] }): Constat[];
  ```
- `Aspect` : `connexion`, `domaine`, `moteurs`, `langue`, `telephone`, `images`, `coordonnees`, `reseaux`, `liens`, `poids`, `temps`. `Critere` : `coherence_standards`, `coherence`, `qualite_contenu`, `lisibilite`, `lisibilite_exploitabilite`, `guidage`, `coherence_erreurs`, `gestion_erreurs`, `fonctionnement_technique`, `aucun`.
- Clés (`cle` → appréciation, `valeurs`) : la table « Vérifications » de la spec, une clé par ligne d'issue : `connexion.https`/`connexion.http` ; `domaine.meme`/`domaine.redirige {domaine}` (a_noter) ; `moteurs.complet`, `moteurs.sans_titre`, `moteurs.sans_description` (un constat par manque) ; `langue.declaree {langue}`, `langue.absente`, `langue.une_seule` (a_noter, en plus de `declaree`) ; `telephone.adapte`/`telephone.non_adapte` ; `images.decrites {total}`, `images.sans_texte {sansTexte, total}`, `images.aucune` ; `coordonnees.trouvees {moyens}`, `coordonnees.absentes` ; `reseaux.valides {plateformes}`, `reseaux.vides {plateformes}`, `reseaux.casses {plateformes}`, `reseaux.refuses {plateformes}`, `reseaux.aucun` ; `liens.aucun_casse {n}`, `liens.casses {n, adresses}`, `liens.non_verifies {n}`, `liens.aucun` ; `poids.leger {ko}`/`poids.lourd {ko}` ; `temps.mesure {ms}` (toujours a_noter).
- Si `texteVisible < 200` : `images`, `coordonnees`, `reseaux`, `liens` donnent un seul constat chacun, `contenu_javascript`, en `non_verifie`.
- Textes de `messages/fr.json` : rédigés par le bâtisseur dans le registre du site (format ICU de next-intl pour les valeurs), sans « nature », « mémoire », « hypothèse », « à confirmer ». `temps.mesure` contient « mesuré depuis l'Europe ».

- [ ] **Step 1 : tests qui échouent** : `complet.html` + réseaux `ok` + internes `ok` ⇒ aucune `limite` ; `lacunaire.html` ⇒ limites `moteurs.sans_description`, `langue.absente`, `telephone.non_adapte`, `images.sans_texte {sansTexte: 2, total: 3}`, `coordonnees.absentes`, `reseaux.vides {plateformes: "Facebook"}` ; réseau `refuse` ⇒ `reseaux.refuses` en `non_verifie`, jamais `casses` ; `javascript.html` ⇒ 4 constats `contenu_javascript` ; `temps.mesure` toujours présent et `a_noter` ; redirection `exemple.cm` → `autre.cm` ⇒ `domaine.redirige {domaine: "autre.cm"}`. Plus : chaque `cle` produite existe dans `fr.json` sous `diagnostic.constats` (parcours de tous les exemples).
- [ ] **Step 2 :** `npx vitest run tests/unit/diagnostic-constats.test.ts` → FAIL.
- [ ] **Step 3 :** implémenter ; ajouter les textes.
- [ ] **Step 4 :** `npm test` → PASS (garde des messages comprise).
- [ ] **Step 5 :** commit « Établit les constats du diagnostic express ».

### Task 6 : limite d'essais et orchestration

**Files :** Create `supabase/migrations/20261209000001_diagnostic_express.sql`, `src/lib/diagnostic/limite.ts`, `src/lib/diagnostic/diagnostiquer.ts` · Modify `src/lib/supabase/admin.ts` (commentaire : aussi la limite du diagnostic), `.env.example` (`DIAGNOSTIC_SEL=`), `.env.local` (valeur aléatoire locale), `tests/e2e/nettoyage.ts` (vide `essais_diagnostic`) · Test `tests/db/diagnostic.test.ts`, `tests/unit/diagnostic-orchestration.test.ts`

**Interfaces :**
- Base : table `public.essais_diagnostic (id bigint generated always as identity primary key, empreinte text not null, cree_le timestamptz not null default now())`, index `(empreinte, cree_le)` ; RLS activée, aucune politique, `revoke all` pour `anon` et `authenticated` ; fonction `public.enregistrer_essai_diagnostic(p_empreinte text) returns boolean`, `security definer`, `search_path = ''`, verrou `pg_advisory_xact_lock(hashtext('essais_diagnostic'))`, purge > 24 h, refus si ≥ 5 pour l'empreinte ou ≥ 200 au total sur la dernière heure, sinon insertion et `true` ; `execute` retiré à `public`, `anon`, `authenticated`, accordé à `service_role`.
- Produces : `empreinteDe(ip: string, sel: string): string` (hex) ; `essaiPermis(empreinte: string): Promise<boolean | null>` (`null` = base injoignable) ;
  ```ts
  type ResultatDiagnostic =
    | { statut: "ok"; adresse: string; analyseLe: string; constats: Constat[] }
    | { statut: "erreur"; message: "adresse_invalide" | "inaccessible" | "pas_html" | "trop_essais" | "serveur"; champ?: "adresse" };
  diagnostiquer(saisie: string, dep: { ip: string; sel: string; hotesAutorises: string[]; permis: (empreinte: string) => Promise<boolean | null>; lire: typeof lireSansDanger; maintenant?: () => Date }): Promise<ResultatDiagnostic>;
  ```
- Ordre : adresse (erreur `adresse_invalide`, `champ: "adresse"`) → essai permis (`false` ⇒ `trop_essais`, `null` ⇒ `serveur`) → lecture de l'accueil (échec, ou statut ≥ 400 ⇒ `inaccessible`) → `Content-Type` non HTML ⇒ `pas_html` → extraction → liens (réseaux non vides + internes, 20 au plus, budget total de 15 s) → constats.

- [ ] **Step 1 : tests qui échouent**
  - DB : 5 appels avec la même empreinte ⇒ `true`, le 6ᵉ ⇒ `false` ; autre empreinte ⇒ `true` ; ligne vieille de 25 h supprimée au prochain appel ; `anon` et `authenticated` ne peuvent ni appeler la fonction ni lire la table.
  - Unitaire : adresse invalide ⇒ `permis` jamais appelé ; `permis` → `false` ⇒ `trop_essais` sans lecture ; `null` ⇒ `serveur` ; accueil en 403 ⇒ `inaccessible` sans constat ; `image/png` ⇒ `pas_html` ; cas nominal ⇒ `statut: "ok"` avec `temps.mesure`. `empreinteDe("1.2.3.4", "sel")` est stable, fait 64 caractères et ne contient pas l'IP.
- [ ] **Step 2 :** `npx supabase migration up` ; `npm run test:db` et `npx vitest run tests/unit/diagnostic-orchestration.test.ts` → FAIL.
- [ ] **Step 3 :** implémenter (`limite.ts` et `diagnostiquer.ts` avec `import "server-only"` ; `diagnostiquer` reçoit ses dépendances, ce qui le rend testable ; le test unitaire simule `server-only` avec `vi.mock`).
- [ ] **Step 4 :** → PASS ; `npm test` et `npm run test:db` verts.
- [ ] **Step 5 :** commit « Limite les essais et orchestre le diagnostic express ».

### Task 7 : page, résultat et intégration au site

**Files :** Create `src/app/(public)/diagnostic-express/{page.tsx,actions.ts,formulaire-diagnostic.tsx,resultat.tsx}`, `tests/e2e/faux-site/serveur.mjs`, `tests/e2e/diagnostic.spec.ts` · Modify `src/lib/navigation.ts` (`PAGES_HORS_MENU = [{ href: "/diagnostic-express", cle: "diagnosticExpress" }]`), `src/app/sitemap.ts` (pages publiques + hors menu), `src/app/(public)/page.tsx` (second bouton sous l'accroche), `src/app/(public)/methode/page.tsx` (lien), `src/components/site/pied-de-page.tsx` (lien), `src/app/(public)/contact/formulaire-demande.tsx` (`?site=`), `messages/fr.json` (`diagnostic.*` de la page, `contact`, `legal.confidentialite`), `playwright.config.ts` (second `webServer` : `node tests/e2e/faux-site/serveur.mjs`, port 3201 ; env `DIAGNOSTIC_HOTES_TEST=127.0.0.1:3201`, `SIKOLO_E2E=1`), `tests/e2e/site.spec.ts` (sitemap : 7 adresses ; `/diagnostic-express` dans `PAGES`), `docs/textes-reformules.md`, `README.md`

**Interfaces :**
- Consumes : `diagnostiquer`, `empreinteDe`, `essaiPermis`, `lireSansDanger`, `hotesDeTest`.
- `analyserSite(_etat: ResultatDiagnostic | { statut: "repos" }, formData: FormData): Promise<ResultatDiagnostic>` dans `actions.ts` : IP = premier élément de `x-forwarded-for`, sinon `x-real-ip`, sinon `"inconnue"` ; `DIAGNOSTIC_SEL` absent ⇒ `serveur`.
- Faux site (`127.0.0.1:3201`) : `/` lacunaire (Facebook `#`, image sans `alt`, lien interne `/absente` en 404, pas de description) ; `/complet` ; `/lent` (répond après 10 s) ; `/image` (`image/png`).
- Formulaire : champ « Adresse du site » (`type="url"` non, `inputMode="url"` + `autoComplete="url"`, pour accepter `exemple.cm`) ; bouton « Analyser le site », désactivé pendant l'envoi, statut « Analyse en cours… » en `role="status"` ; erreurs reliées au champ (`aria-describedby`) avec le résumé d'erreurs du site. Texte d'introduction : automatique, gratuit, constats tous « faits observés », ne remplace pas le diagnostic initial. Résultat : focus sur son titre ; décompte par appréciation ; tableau (`<table>` avec `<caption>`) à partir de 640 px, liste de fiches en dessous ; section « Ce que ce diagnostic ne regarde pas » ; lien « Demander un diagnostic » vers `/contact?pole=audit&site=<adresse encodée>`.
- Contact : `?site=` prérempli dans « Votre besoin » (`Site analysé : <adresse>`), seulement si le champ est vide et l'adresse passe `normaliserAdresse`.

- [ ] **Step 1 : tests e2e qui échouent** (`tests/e2e/diagnostic.spec.ts`, ≤ 4 analyses au total pour rester sous la limite) :
  - adresse `http://127.0.0.1:3201` analysée ⇒ en-tête du résultat, limites « Facebook » (lien vide), images sans texte, lien interne cassé ; `À noter` contient « mesuré depuis l'Europe » ; le lien « Demander un diagnostic » mène au contact avec le pôle audit sélectionné et le besoin prérempli ;
  - adresse vide ⇒ erreur reliée au champ ; `http://127.0.0.1:3201/image` ⇒ message « pas une page web » ;
  - double clic sur « Analyser le site » ⇒ un seul résultat ;
  - axe sans violation et pas de débordement à 360 px, avant et après le résultat ;
  - accueil : lien « Faire un diagnostic express » ; pied de page : lien ; sitemap : 7 adresses.
- [ ] **Step 2 :** `npx playwright test tests/e2e/diagnostic.spec.ts tests/e2e/site.spec.ts --project=chromium` → FAIL.
- [ ] **Step 3 :** implémenter ; ajouter les textes ; consigner dans `docs/textes-reformules.md` (section « Diagnostic express », lignes « à valider ») ; README : section courte (ce que fait la page, `DIAGNOSTIC_SEL`, limites).
- [ ] **Step 4 :** même commande → PASS ; puis `npm run lint`, `npm test`, `npm run test:db`, `npx playwright test` → tout vert.
- [ ] **Step 5 :** commit « Ajoute la page Diagnostic express au site public ».

---

## Ajout du 14 décembre 2026 : plan cible annoté

Spec : section « Projection : le plan cible annoté » de la conception.

### Task 8 : repérage des éléments du plan cible

**Files :** Create `src/lib/diagnostic/projection.ts`, `tests/unit/exemples-diagnostic/institution.html` · Modify `src/lib/diagnostic/diagnostiquer.ts` (le résultat porte `projection`) · Test `tests/unit/diagnostic-projection.test.ts`, `tests/unit/diagnostic-orchestration.test.ts`

**Interfaces :**
- Consumes : `Constat`, `extraire` (la projection relit le HTML pour les mots-clés et les dates).
- Produces :
  ```ts
  type Zone = "ou_suis_je" | "offre" | "nouveautes" | "chemins" | "ouverture";
  type Marquage = "present" | "a_ameliorer" | "non_releve";
  type ElementCible = { zone: Zone; cle: string; marquage: Marquage; valeurs?: Record<string, string | number> };
  projeter(e: { html: string; base: URL; constats: Constat[]; maintenant: Date }): ElementCible[];
  ```
  `ResultatDiagnostic` (statut `ok`) gagne `projection: ElementCible[]`.
- Clés (`cle`) dans l'ordre de la table de la spec : `nom`, `logo`, `langues`, `presentation`, `composantes`, `formations`, `actualites`, `date_recente`, `menu`, `recherche`, `plan_du_site`, `contact_acces`, `international`, `debouches`, `vie_etudiante`, `inscription`, `bibliotheque`, `reseaux`. `date_recente` porte `{ date: "JJ/MM/AAAA" }` quand une date est trouvée.

- [ ] **Step 1 : tests qui échouent**
  - `institution.html` (nouvel exemple : nom dans le titre, logo dans l'en-tête, `lang` + English, liens Présentation, Facultés, Formations, Actualités avec une entrée datée « 2 décembre 2026 », recherche, plan du site, contact + carte OpenStreetMap, International, Orientation, Vie étudiante, Préinscription, Bibliothèque, Facebook) analysé le 14/12/2026 ⇒ les 18 éléments `present`.
  - Même page analysée le 1/06/2027 ⇒ `date_recente` = `a_ameliorer` avec `{ date: "02/12/2026" }`.
  - `lacunaire.html` ⇒ `nom` `a_ameliorer` (titre « Accueil »), `formations`, `actualites`, `recherche`, `plan_du_site`, `inscription` `non_releve` ; `reseaux` `a_ameliorer` (lien vide) ; aucun élément « absent ».
  - `javascript.html` ⇒ tous les éléments sauf `nom` et `langues` sont `non_releve`.
  - Mots-clés sans accents ni casse : un lien « ACTUALITES » et un lien `href="/vie-etudiante"` sont repérés.
  - Dates : `10/08/2026`, `10 août 2026`, `<time datetime="2026-08-10">` reconnues ; une date future de plus de 30 jours est ignorée.
- [ ] **Step 2 :** `npx vitest run tests/unit/diagnostic-projection.test.ts` → FAIL.
- [ ] **Step 3 :** implémenter ; brancher `projeter` dans `diagnostiquer` (cas nominal : `projection` présent, 18 éléments).
- [ ] **Step 4 :** `npm test` → PASS.
- [ ] **Step 5 :** commit « Repère les éléments du plan cible d'un site institutionnel ».

### Task 9 : affichage du plan cible annoté

**Files :** Create `src/app/(public)/diagnostic-express/plan-cible.tsx` · Modify `resultat.tsx`, `messages/fr.json` (`diagnostic.projection.*`), `docs/textes-reformules.md`, `tests/e2e/diagnostic.spec.ts`, `tests/e2e/faux-site/serveur.mjs` (si besoin)

**Interfaces :** Consumes `ElementCible`, `Zone`, `Marquage`.

- Section `aria-labelledby` titrée « Comment un site institutionnel devrait se présenter », avec une phrase sur l'origine du modèle et la règle « non relevé ≠ absent ». Cinq zones, chacune un `h3` (la question) et une liste ; chaque élément : son libellé, son marquage en toutes lettres (« Présent », « À améliorer », « Non relevé ») et, si besoin, sa précision (date). Disposition : ordinateur = en-tête pleine largeur, « offre » et « nouveautés » côte à côte, « chemins » en bandeau, « ouverture » en pied ; mobile = empilé. Pas de défilement horizontal à 360 px.

- [ ] **Step 1 : test e2e qui échoue** (dans le test d'analyse existant, sans nouvelle analyse) : la région « Comment un site institutionnel devrait se présenter » contient les cinq titres de zone ; l'élément « Formations » est marqué « Non relevé » et « Réseaux sociaux » « À améliorer » (faux site) ; axe sans violation.
- [ ] **Step 2 :** `npx playwright test tests/e2e/diagnostic.spec.ts --project=chromium` → FAIL.
- [ ] **Step 3 :** implémenter ; textes dans `fr.json` ; lignes « à valider » dans `docs/textes-reformules.md`.
- [ ] **Step 4 :** même commande → PASS ; puis `npm run lint`, `npm test`, `npm run test:db`, `npx playwright test` → tout vert.
- [ ] **Step 5 :** commit « Affiche le plan cible annoté dans le diagnostic express ».
