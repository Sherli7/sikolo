# Aperçu aux couleurs du site et plans par type — plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Le diagnostic express demande le type de site, juge la page d'accueil avec le plan propre à ce type, et montre un aperçu de la page réorganisée avec le logo, les couleurs, la police et les textes du site.

**Architecture:** Fonctions pures dans `src/lib/diagnostic/` (plans par type, contenu repris, charte, vérification des fichiers), appelées par `diagnostiquer`, qui lit en plus au plus 2 feuilles de style, 1 police et 1 logo par la lecture sûre, dans le budget actuel. Le résultat transporte la charte (couleurs normalisées, police et logo en `data:`) ; le composant `Apercu` remplace `PlanCible`.

**Tech Stack:** Next.js 16 (App Router, Server Actions), React 19, next-intl, node-html-parser, Vitest, Playwright + axe.

**Spec:** `docs/superpowers/specs/2026-12-28-apercu-par-type-design.md`

## Global Constraints

- Rien n'est enregistré : ni adresse, ni résultat, ni logo, ni police.
- Le navigateur du visiteur ne charge rien depuis le site analysé ni depuis un tiers ; seul `font-src` gagne `data:`.
- Aucun texte de l'aperçu n'est inventé : texte du site, ou emplacement « à ajouter ».
- Toute lecture passe par `lireSansDanger` (IP internes refusées, redirections revérifiées, délai et taille bornés).
- Feuilles de style : 2 au plus, 300 Ko chacune. Police : 1 fichier, woff2, woff, TTF ou OTF, 300 Ko au plus. Logo : 200 Ko au plus, PNG, JPEG, WebP ou SVG. Types vérifiés sur les octets.
- Budget total inchangé : 20 s.
- Texte de l'aperçu en noir ou en blanc selon le meilleur contraste (≥ 4,5:1) ; une couleur du site qui n'atteint 4,5:1 ni avec le noir ni avec le blanc sert seulement aux bordures et pastilles.
- Les marquages des sites dessinés par JavaScript ne changent pas (tout « non relevé » sauf `nom` et `langues`).
- Le type ne change aucun constat.
- Tout texte repris du site est rendu comme texte, jamais comme HTML ; noms de police et couleurs n'entrent jamais tels quels dans du CSS.
- Textes : ceux de la section « Textes validés » ci-dessous, mot pour mot ; `messages/fr.json` ne contient jamais « mémoire », « hypothèse », « à confirmer », Bertoua ni UBe.
- Commits atomiques, messages en français, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Pas de `prettier --write`. Avant build, tsc ou Playwright : `rm -rf .next/dev/types`.

## Review Focus

1. Feuille de style énorme, minifiée ou injoignable : la charte est partielle ou « non relevée », le diagnostic aboutit quand même (Tâche 5).
2. Nom de police contenant guillemets, `;`, `}` ou `</style>` : jamais recopié dans le CSS de la page ; la police chargée porte un nom interne fixe (Tâches 3 et 7).
3. Logo ou police servi avec un faux type (page HTML d'erreur en 200, fichier tronqué) : refusé sur les octets, l'aperçu s'affiche sans (Tâche 4).
4. Site tout en gris, blanc ou noir : aucune couleur relevée, l'aperçu prend les couleurs SIKOLO, aucune violation axe (Tâches 3 et 8).
5. Textes très longs, menu de 30 liens, noms avec émojis : coupés aux longueurs prévues, aucun débordement à 360 px (Tâches 2 et 8).

## Textes validés

Validés avec ce plan. À ajouter dans `messages/fr.json` et à consigner dans `docs/textes-reformules.md` avec « Validé le 28 décembre 2026 ».

**Formulaire** (`diagnostic.page`)
- `champType` : « Type de site »
- `aideType` : « Le plan attendu dépend de ce que fait la structure. »
- `choisirType` : « Choisissez un type »
- `erreurs.type` : « Choisissez le type de site. »
- `types.enseignement` : « Établissement d’enseignement ou de formation » · `types.public` : « Administration ou organisme public » · `types.entreprise` : « Entreprise ou commerce » · `types.association` : « Association ou ONG » · `types.plateforme` : « Plateforme ou application en ligne »

**Textes rendus neutres**
- `page.meta.description` : « Collez l’adresse de votre site : l’outil relève en quelques secondes ce qu’une machine peut constater sur sa page d’accueil. »
- `page.intro` : « Collez l’adresse de votre site et choisissez son type : en quelques secondes, l’outil relève ce qu’une machine peut constater sur la page d’accueil et montre comment elle pourrait se présenter. Gratuit et automatique, il ne remplace pas le diagnostic initial conduit par l’agence. »
- `page.aide` : « Par exemple : www.mon-site.cm » ; `page.erreurs.invalide` : « Cette adresse n’est pas valide. Exemple : www.mon-site.cm »
- `aspects.nom` : « Nom de la structure » ; dans `constats.nom.*`, « l’institution » devient « la structure » (même phrase sinon).
- `projection.elements.nom` : « Nom dans le titre » ; `projection.elements.presentation` : « Présentation »

**Section aperçu** (`diagnostic.projection`)
- `titre` : « Aperçu de votre page d’accueil, bien présentée »
- `intro` : « Un visiteur qui arrive sur une page d’accueil se demande où il est, ce que le site peut lui offrir, ce qu’il y a de neuf et quels chemins il peut emprunter. Voici votre page d’accueil réorganisée pour lui répondre, avec votre logo, vos couleurs, votre police et vos propres textes. »
- `regle` (inchangée) ; `javascript` (inchangé, déjà validé)
- `aAjouter` : « à ajouter »
- `charte.titre` : « Votre charte graphique, telle que relevée » · `charte.couleurs` : « Couleurs » · `charte.police` : « Police » · `charte.policeProche` : « {police}, affichée avec une police proche » · `charte.logo` : « Logo » · `charte.nonRelevee` : « Non relevée » · `charte.nonRelevees` : « Non relevées » · `charte.nonReleve` : « Non relevé »
- `zones.ouverture` : « Services et ouverture »
- Éléments : `missions` « Présentation et missions » · `services` « Services et démarches » · `documents` « Documents officiels » · `demarches_en_ligne` « Démarches en ligne » · `accueil_public` « Accueil du public » · `appels_offres` « Appels d’offres et recrutements » · `produits` « Produits ou services » · `prix` « Prix ou tarifs » · `commande` « Commande ou devis en ligne » · `references` « Références et avis » · `recrutement` « Recrutement » · `mission` « Présentation et mission » · `actions` « Actions et projets » · `rapports` « Résultats et rapports » · `don` « Faire un don » · `adhesion` « Adhésion et bénévolat » · `partenaires` « Partenaires » · `fonctionnement` « Fonctionnement du service » · `annonces` « Offres ou annonces » · `application` « Application à télécharger » · `compte` « Création de compte et connexion » · `publier` « Publier ou déposer » · `aide` « Aide et questions fréquentes » · `conditions` « Conditions d’utilisation et confidentialité »

---

### Task 1: Plans par type

**Files:**
- Create: `src/lib/diagnostic/types-site.ts`
- Modify: `src/lib/diagnostic/projection.ts`
- Test: `tests/unit/diagnostic-projection.test.ts`, `tests/unit/exemples-diagnostic/plateforme.html` (nouvel exemple)

**Interfaces:**
- Produces: `TYPES_SITE = ["enseignement","public","entreprise","association","plateforme"] as const`, `type TypeSite`, `estTypeSite(v: unknown): v is TypeSite`, `PLANS: Record<TypeSite, { offre: Repere[]; ouverture: Repere[] }>` avec `type Repere = { cle: string; mots: RegExp; exclus?: RegExp; domaines?: string[] }`.
- Produces: `projeter({ html, base, constats, maintenant, type }: {…; type: TypeSite }): ElementCible[]` ; `ElementCible` gagne `extrait?: string` (intitulé du premier lien ou titre repéré, 60 caractères au plus, espaces normalisés).

Ordre des éléments : zone `ou_suis_je` (nom, logo, langues) ; `offre` (repères du type) ; `nouveautes` (actualites, date_recente) ; `chemins` (menu, recherche, plan_du_site, contact_acces) ; `ouverture` (repères du type, puis reseaux). Le type `enseignement` reprend les repères actuels (`presentation`, `composantes`, `formations` ; `international`, `debouches`, `vie_etudiante`, `inscription`, `bibliotheque`). Mots-clés des autres types : ceux du tableau de la conception. `actualites` gagne `blog` et `nouveautes`. `application` se repère aussi au domaine du lien (`play.google.com`, `apps.apple.com`).

- [ ] **Step 1: Write the failing tests** (passer `type: "enseignement"` dans l'aide `projection` existante, et ajouter :)

```ts
it("le type enseignement garde l'ordre et les repérages actuels", () => {
  expect(projection(exemple("institution"), undefined, "enseignement").map((e) => e.cle)).toEqual(CLES);
});
it("une plateforme est jugée sur son propre plan", () => {
  const p = projection(exemple("plateforme"), undefined, "plateforme");
  expect(p.filter((e) => e.zone === "offre").map((e) => e.cle)).toEqual(["fonctionnement", "annonces", "application"]);
  expect(p.filter((e) => e.zone === "ouverture").map((e) => e.cle)).toEqual(["compte", "publier", "aide", "conditions", "reseaux"]);
  expect(marquage(p, "application")).toBe("present"); // lien vers play.google.com sans mot-clé dans son texte
  expect(p.find((e) => e.cle === "annonces")?.extrait).toBe("Toutes les annonces");
  expect(p.some((e) => e.cle === "formations")).toBe(false);
});
it("blog compte comme actualités", () => {
  expect(marquage(projection('<html><body><a href="/blog">Blog</a></body></html>', undefined, "entreprise"), "actualites")).toBe("present");
});
it.each(TYPES_SITE)("le plan %s finit par les réseaux sociaux et n'a pas de clé en double", (type) => {
  const cles = projection(exemple("institution"), undefined, type).map((e) => e.cle);
  expect(cles.at(-1)).toBe("reseaux");
  expect(new Set(cles).size).toBe(cles.length);
});
it("estTypeSite refuse un type inconnu", () => {
  expect(estTypeSite("plateforme")).toBe(true);
  expect(estTypeSite("autre")).toBe(false);
  expect(estTypeSite(undefined)).toBe(false);
});
```

`plateforme.html` : nav avec « Comment ça marche », « Toutes les annonces », « Publier une annonce », « Aide », lien `https://play.google.com/store/apps/details?id=x` dont le texte est « Disponible sur Android », lien « Conditions d’utilisation », plus de 200 caractères de texte.

- [ ] **Step 2: Run** `npx vitest run tests/unit/diagnostic-projection.test.ts` — Expected: FAIL (`types-site` introuvable).
- [ ] **Step 3: Implement** `types-site.ts` et le paramètre `type` de `projeter` ; `MOTS`/`EXCLUS` des éléments propres au type passent dans `PLANS`.
- [ ] **Step 4: Run** le même fichier — Expected: PASS ; puis `npm test` — Expected: seules les erreurs de type des appels à `projeter` sans `type` (corrigées à la Tâche 5) ; aucun autre échec.
- [ ] **Step 5: Commit** « Juge la page d'accueil avec le plan propre à chaque type de site ».

### Task 2: Contenu repris du site

**Files:**
- Create: `src/lib/diagnostic/contenu.ts`
- Test: `tests/unit/diagnostic-contenu.test.ts`

**Interfaces:**
- Produces: `type ContenuSite = { nom: string | null; description: string | null; menu: string[]; actualites: { titre: string; date: string | null }[]; email: string | null; telephone: string | null }` et `contenuDuSite(html: string, nomReleve: string | null): ContenuSite`.

Règles (conception, « Contenu repris du site ») : nom = `nomReleve` sinon `<title>` ; description = `meta description` sinon `og:description`, 300 caractères ; menu = 7 intitulés au plus de liens du `nav` ou du `header`, distincts, non vides ; actualités = 3 titres au plus (`h2`–`h4` ou liens) après le titre de section qui contient un mot des actualités, date `JJ/MM/AAAA` si une date suit dans le même bloc ; e-mail et téléphone pris des `mailto:`/`tel:` (sans le préfixe ni les paramètres). Chaque texte : espaces normalisés, coupé à 60 caractères (300 pour la description) avec « … ».

- [ ] **Step 1: Write the failing tests**

```ts
it("reprend description, menu, actualités et coordonnées", () => {
  const c = contenuDuSite(exemple("institution"), "Université d’exemple");
  expect(c.nom).toBe("Université d’exemple");
  expect(c.menu.length).toBeGreaterThan(2);
  expect(c.actualites.length).toBeLessThanOrEqual(3);
  expect(c.email).toMatch(/@/);
});
it("coupe les textes trop longs et limite le menu à 7", () => {
  const liens = Array.from({ length: 30 }, (_, i) => `<a href="/p${i}">${"Lien ".repeat(20)}${i} 🎓</a>`).join("");
  const c = contenuDuSite(`<html><head><meta name="description" content="${"x".repeat(500)}"></head><body><nav>${liens}</nav></body></html>`, null);
  expect(c.menu).toHaveLength(7);
  expect(c.menu.every((m) => m.length <= 60)).toBe(true);
  expect(c.description).toHaveLength(300);
  expect(c.description!.endsWith("…")).toBe(true);
});
it("prend og:description quand la description manque, et garde le texte tel quel", () => {
  const c = contenuDuSite('<html><head><title>A</title><meta property="og:description" content="&lt;b&gt;Locations&lt;/b&gt;"></head></html>', null);
  expect(c).toMatchObject({ nom: "A", description: "<b>Locations</b>", menu: [], actualites: [], email: null, telephone: null });
});
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/diagnostic-contenu.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `contenuDuSite`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** « Relève les textes du site repris dans l'aperçu ».

### Task 3: Charte graphique

**Files:**
- Create: `src/lib/diagnostic/charte.ts`
- Test: `tests/unit/diagnostic-charte.test.ts`

**Interfaces:**
- Produces:
  - `sourcesCharte(html: string, base: URL): { feuilles: URL[]; logo: URL | null; couleurTheme: string | null; css: string }` — feuilles = 2 premiers `link[rel~=stylesheet]` http(s) ; logo = image repérée comme dans `projection.ts`, sinon `apple-touch-icon`, sinon `og:image` ; `css` = blocs `<style>` et attributs `style` concaténés.
  - `couleursDe(css: string[], couleurTheme: string | null): { principale: string | null; secondaires: string[] }` — couleurs en `#rrggbb` minuscules ; principale = `theme-color` sinon la plus fréquente ; jusqu'à 2 secondaires ; saturation HSL < 0,15 ou luminosité < 0,08 ou > 0,95 écartées ; secondaire écartée si sa distance RVB euclidienne à une couleur déjà retenue est < 60 ; `transparent`, couleurs nommées et alpha < 0,5 ignorées.
  - `policeDe(css: string[], base: URL): { nom: string | null; fichier: URL | null; generique: "serif" | "sans-serif" }` — nom = première famille non générique de `body`/`html`, sinon la plus fréquente ; génériques et système ignorés (`serif`, `sans-serif`, `monospace`, `system-ui`, `-apple-system`, `BlinkMacSystemFont`, `Segoe UI`, `Roboto`, `Helvetica`, `Helvetica Neue`, `Arial`, `Times New Roman`, `Georgia`, `Verdana`, `Tahoma`, `inherit`) ; fichier = `url()` du `@font-face` de cette famille, graisse 400 ou normale de préférence, woff2 > woff > ttf/otf ; une URL `fonts.googleapis.com/css…` liée est renvoyée comme `fichier` à résoudre en deux temps (Tâche 5) ; `generique` = « serif » si la déclaration finit par `serif` sans `sans-`.
  - `texteLisible(fond: string): "#000000" | "#ffffff" | null` — contraste WCAG ≥ 4,5 ; le meilleur des deux ; `null` si aucun.

- [ ] **Step 1: Write the failing tests**

```ts
it("theme-color donne la couleur principale ; les gris sont écartés", () => {
  expect(couleursDe([":root{--vert:#82b435} body{color:#333;background:#fff} .b{background:#144323}"], "#2E7D6B"))
    .toEqual({ principale: "#2e7d6b", secondaires: ["#82b435", "#144323"] });
});
it("lit rgb(), hsl() et #rgb, ignore les couleurs nommées et transparentes", () => {
  expect(couleursDe(["a{color:rgb(200,30,40)} b{color:rgb(200,30,40)} c{color:#0af} d{color:red} e{color:rgba(0,0,255,.2)}"], null).principale).toBe("#c81e28");
});
it("un site tout en gris n'a aucune couleur relevée", () => {
  expect(couleursDe(["body{color:#222;background:#f5f5f5} a{color:#777}"], null)).toEqual({ principale: null, secondaires: [] });
});
it("police : famille du body, fichier woff2 préféré, nom jamais nettoyé en CSS ici", () => {
  const css = `@font-face{font-family:"Poppins";font-weight:400;src:url(/f/p.ttf) format("truetype"),url(/f/p.woff2) format("woff2")} body{font-family:"Poppins",sans-serif}`;
  expect(policeDe([css], new URL("https://ex.cm/"))).toEqual({ nom: "Poppins", fichier: new URL("https://ex.cm/f/p.woff2"), generique: "sans-serif" });
});
it("une police système n'est pas une police propre au site", () => {
  expect(policeDe(["body{font-family:Arial,Helvetica,sans-serif}"], new URL("https://ex.cm/")).nom).toBeNull();
});
it("texteLisible choisit noir ou blanc, ou rien", () => {
  expect(texteLisible("#144323")).toBe("#ffffff");
  expect(texteLisible("#82b435")).toBe("#000000");
  expect(texteLisible("#777777")).toBe("#000000");
});
it("sourcesCharte trouve feuilles, logo de repli et theme-color", () => {
  const s = sourcesCharte(`<html><head><meta name="theme-color" content="#2e7d6b"><link rel="stylesheet" href="/a.css"><link rel="stylesheet" href="/b.css"><link rel="stylesheet" href="/c.css"><link rel="apple-touch-icon" href="/icone.png"></head><body style="color:#123456"></body></html>`, new URL("https://ex.cm/"));
  expect(s.feuilles.map((u) => u.pathname)).toEqual(["/a.css", "/b.css"]);
  expect(s.logo?.pathname).toBe("/icone.png");
  expect(s.couleurTheme).toBe("#2e7d6b");
  expect(s.css).toContain("#123456");
});
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/diagnostic-charte.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `charte.ts` (analyse du CSS par expressions régulières sur le texte, sans dépendance nouvelle).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** « Relève les couleurs, la police et le logo du site ».

### Task 4: Fichiers binaires sûrs

**Files:**
- Modify: `src/lib/diagnostic/lecture.ts`
- Create: `src/lib/diagnostic/fichiers.ts`
- Test: `tests/unit/diagnostic-lecture.test.ts`, `tests/unit/diagnostic-fichiers.test.ts`

**Interfaces:**
- Produces: `OptionsLecture.brut?: boolean` ; la lecture réussie gagne `donnees?: Buffer`, présent seulement si `brut` (le corps texte reste décodé comme aujourd'hui).
- Produces: `typeImage(o: Buffer): "image/png" | "image/jpeg" | "image/webp" | "image/svg+xml" | null`, `typePolice(o: Buffer): "font/woff2" | "font/woff" | "font/ttf" | "font/otf" | null`, `enDataUrl(o: Buffer, type: string): string` (`data:<type>;base64,<…>`).

Signatures : PNG `89 50 4E 47 0D 0A 1A 0A` ; JPEG `FF D8 FF` ; WebP `RIFF????WEBP` ; SVG : texte UTF-8 dont le début (après BOM, espaces, `<?xml …?>` et commentaires) est `<svg` ; woff2 `wOF2` ; woff `wOFF` ; TTF `00 01 00 00` ou `true` ; OTF `OTTO`.

- [ ] **Step 1: Write the failing tests**

```ts
it("reconnaît les types sur les octets, pas sur l'extension", () => {
  expect(typeImage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("image/png");
  expect(typeImage(Buffer.from('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBe("image/svg+xml");
  expect(typeImage(Buffer.from("<!doctype html><h1>Introuvable</h1>"))).toBeNull();
  expect(typePolice(Buffer.from("wOF2xxxx"))).toBe("font/woff2");
  expect(typePolice(Buffer.from([0, 1, 0, 0, 9]))).toBe("font/ttf");
  expect(typePolice(Buffer.from("<html>"))).toBeNull();
  expect(enDataUrl(Buffer.from("ab"), "font/woff2")).toBe("data:font/woff2;base64,YWI=");
});
```

et, dans `diagnostic-lecture.test.ts`, avec le serveur local déjà utilisé par ce fichier : `brut: true` rend `donnees` égal aux octets servis ; sans `brut`, `donnees` est absent ; au-delà de `tailleMax`, `trop_lourd`.

- [ ] **Step 2: Run** les deux fichiers — Expected: FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** « Lit et vérifie le logo et la police du site sans danger ».

### Task 5: Orchestration et action

**Files:**
- Modify: `src/lib/diagnostic/diagnostiquer.ts`, `src/app/(public)/diagnostic-express/actions.ts`
- Test: `tests/unit/diagnostic-orchestration.test.ts`

**Interfaces:**
- Consumes: Tâches 1 à 4.
- Produces: `diagnostiquer(saisie: string, typeSaisi: string, dep: Dependances): Promise<ResultatDiagnostic>`. Erreur nouvelle : `{ statut: "erreur", message: "type_invalide", champ: "type" }`, rendue **avant** la vérification de l'adresse et avant `dep.permis` (n'use pas d'essai). Résultat `ok` gagne `type: TypeSite`, `contenu: ContenuSite`, `charte: Charte` avec `type Charte = { principale: string | null; secondaires: string[]; police: { nom: string | null; dataUrl: string | null; generique: "serif" | "sans-serif" }; logo: string | null }` (exporté de `charte.ts`).
- Produces: `EtatDiagnostic` garde `saisie` et gagne `typeSaisi?: string` ; l'action lit `formData.get("type")`.

Déroulé : après l'accueil, en parallèle avec flux, plan du site et liens : lire les feuilles (`tailleMax` 300 000) ; puis, dans le même `Promise.all`, la police (si `fichier` est une feuille Google Fonts : la lire, prendre le premier `url()`, puis le fichier) et le logo (`brut: true`, 300 000 et 200 000 octets). Tout via `lireDansLeBudget`. Un échec ne fait qu'omettre la partie concernée. Police acceptée seulement si `typePolice` ≠ null ; logo seulement si `typeImage` ≠ null. `contenuDuSite(accueil.corps, nom retenu par constatNom ou null)`.

- [ ] **Step 1: Write the failing tests** (ajouter `"enseignement"` en 2ᵉ argument à tous les appels existants, puis :)

```ts
it("un type absent ou inconnu est refusé sur le champ, sans user d'essai", async () => {
  const permis = vi.fn();
  expect(await diagnostiquer("exemple.cm", "autre", { ...dep, permis })).toEqual({ statut: "erreur", message: "type_invalide", champ: "type" });
  expect(permis).not.toHaveBeenCalled();
});
it("rend la charte : couleurs, police et logo en data:", async () => { /* faux lire : accueil avec theme-color, <link> /s.css (@font-face woff2 + body), logo PNG */
  const r = await diagnostiquer("exemple.cm", "plateforme", depAvecCharte);
  expect(r).toMatchObject({ statut: "ok", type: "plateforme", charte: { principale: "#2e7d6b", police: { nom: "Poppins", generique: "sans-serif" } } });
  expect(r.statut === "ok" && r.charte.police.dataUrl).toMatch(/^data:font\/woff2;base64,/);
  expect(r.statut === "ok" && r.charte.logo).toMatch(/^data:image\/png;base64,/);
});
it("une feuille trop lourde, un logo qui est une page HTML, une police introuvable : le diagnostic aboutit sans eux", async () => {
  const r = await diagnostiquer("exemple.cm", "entreprise", depChartesCassees);
  expect(r).toMatchObject({ statut: "ok", charte: { principale: null, logo: null, police: { dataUrl: null } } });
});
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/diagnostic-orchestration.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** ; l'action passe `String(formData.get("type") ?? "")`.
- [ ] **Step 4: Run** puis `npm test` et `npx tsc --noEmit` — Expected: PASS, aucune erreur de type hors composants (Tâche 7).
- [ ] **Step 5: Commit** « Ajoute le type de site et la charte au diagnostic express ».

### Task 6: Textes

**Files:**
- Modify: `messages/fr.json`, `docs/textes-reformules.md`, `tests/unit/messages.test.ts` si une liste de clés y est figée

- [ ] **Step 1: Write the failing test** dans `tests/unit/messages.test.ts` : chaque clé de `PLANS` (Tâche 1) a son libellé dans `diagnostic.projection.elements` ; chaque type de `TYPES_SITE` a son libellé dans `diagnostic.page.types` ; aucune valeur de `diagnostic` ne contient « institution ».
- [ ] **Step 2: Run** `npx vitest run tests/unit/messages.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** : textes de la section « Textes validés », mot pour mot ; une ligne par clé dans `docs/textes-reformules.md`, « Validé le 28 décembre 2026 ».
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** « Ajoute les textes du type de site et de l'aperçu ».

### Task 7: Formulaire, aperçu et en-têtes

**Files:**
- Modify: `src/app/(public)/diagnostic-express/formulaire-diagnostic.tsx`, `resultat.tsx`, `src/lib/entetes-securite.ts`, `tests/unit/entetes-securite.test.ts`
- Create: `src/app/(public)/diagnostic-express/apercu.tsx` ; Delete: `plan-cible.tsx`
- Test: `tests/unit/apercu.test.tsx`

**Interfaces:**
- Consumes: `ResultatDiagnostic` `ok` (Tâche 5), `texteLisible` (Tâche 3), textes (Tâche 6).
- Produces: `Apercu({ resultat }: { resultat: ResultatDiagnostic & { statut: "ok" } })`.

Formulaire : `<select id="champ-type" name="type" required>` sous l'adresse, première option vide « Choisissez un type », libellé, aide et erreur reliés comme le champ adresse (`aria-describedby`, `aria-invalid`), valeur gardée après une erreur (`typeSaisi`). Focus sur le champ en erreur.

Aperçu : section `aria-labelledby` (titre `projection.titre`), intro, règle, phrase JavaScript si `contenu_javascript`, bloc charte (pastilles avec code hex écrit, nom de police ou « Non relevée », logo `<img alt="">` + texte « Logo » ou « Non relevé »), décompte, puis la page dessinée : en-tête (logo, nom, menu, description), zones `offre` et `nouveautes` côte à côte dès `md`, puis `chemins`, puis `ouverture` ; titres de zone `h3`. Chaque élément en `li` : libellé, `extrait` ou texte repris s'il est présent, précision (`date`) si à améliorer, marquage en toutes lettres ; non relevé : bordure en pointillés + « à ajouter ».

Couleurs : fond de l'en-tête = principale si `texteLisible(principale)` ≠ null, sinon `#1f3a5f` (bleu SIKOLO) ; texte = `texteLisible` du fond ; secondaires en bordures et pastilles seulement ; zones sur fond blanc, texte `#1a1a1a`. Les couleurs viennent du résultat (déjà `#rrggbb` validées) ; les revalider par `/^#[0-9a-f]{6}$/` avant usage.

Police : si `dataUrl` commence par `data:font/` et ne contient que `[A-Za-z0-9+/=]` après la virgule, insérer `<style>{"@font-face{font-family:sikolo-apercu;src:url(" + dataUrl + ")}"}</style>` et appliquer `font-family: sikolo-apercu, <generique>` à la page dessinée ; sinon `<generique>`. Le nom de police du site n'est affiché que comme texte.

En-têtes : `font-src 'self' data:`.

- [ ] **Step 1: Write the failing tests** (`renderToStaticMarkup` sous `NextIntlClientProvider`, comme `page-erreur.test.tsx`) :

```tsx
it("montre les textes du site, les marquages et « à ajouter »", () => { /* résultat plateforme : annonces présent avec extrait, aide non relevé */
  expect(html).toContain("Toutes les annonces");
  expect(html).toContain("Présent");
  expect(html).toContain("à ajouter");
});
it("un nom de police hostile n'entre jamais dans le CSS", () => {
  const html = rendre({ ...base, charte: { ...base.charte, police: { nom: 'X"}</style><script>alert(1)</script>', dataUrl: "data:font/woff2;base64,YWI=", generique: "sans-serif" } } });
  expect(html).not.toContain("<script>");
  expect(html).toContain("font-family:sikolo-apercu");
});
it("une couleur illisible avec noir et blanc n'est pas un fond de texte", () => { /* principale #777777 → texteLisible noir, OK ; principale invalide "red" → fond #1f3a5f */ });
it("sans couleurs relevées, l'aperçu prend le bleu SIKOLO et écrit « Non relevées »", () => {});
```

et dans `entetes-securite.test.ts` : `expect(csp).toContain("font-src 'self' data:;")`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/apercu.test.tsx tests/unit/entetes-securite.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** puis `npm test`, `npm run lint`, `npx tsc --noEmit` — Expected: PASS, lint sans nouvel avertissement.
- [ ] **Step 5: Commit** « Montre l'aperçu de la page d'accueil aux couleurs du site ».

### Task 8: Faux site, bout en bout et vérifications

**Files:**
- Modify: `tests/e2e/faux-site/serveur.mjs`, `tests/e2e/diagnostic.spec.ts`, `docs/superpowers/specs/2026-12-09-diagnostic-express-design.md` (renvoi vers la nouvelle conception), `README.md` (section Diagnostic express : type, charte, tailles)

Faux site : `<meta name="theme-color" content="#2e7d6b">`, `<link rel="stylesheet" href="/style.css">` ; `/style.css` déclare `@font-face` vers `/police.woff2` et `body{font-family:"Exemple Sans",sans-serif}` ; `/police.woff2` sert `wOF2` suivi d'octets ; une image de logo `/logo.png` (vrais octets PNG d'1 pixel) avec `class="logo"`. Garder ce qui fait passer les tests actuels. Au plus 4 analyses dans `diagnostic.spec.ts`.

- [ ] **Step 1: Write the failing tests** dans `diagnostic.spec.ts` : `analyser(page, adresse, type = "Établissement d’enseignement ou de formation")` choisit le type par `getByLabel("Type de site")` ; le premier test vérifie la région « Aperçu de votre page d’accueil, bien présentée », les cinq titres de zone (avec « Services et ouverture »), « #2e7d6b » écrit dans la charte, « Exemple Sans », un `img` de logo dont `naturalWidth > 0`, « Plan du site » non relevé avec « à ajouter », puis `verifierAccessibilite`. Un test : sans type choisi, erreur « Choisissez le type de site. » sur le champ, focus dessus, adresse gardée.
- [ ] **Step 2: Run** `rm -rf .next/dev/types && npx playwright test tests/e2e/diagnostic.spec.ts` — Expected: FAIL sur les nouvelles attentes.
- [ ] **Step 3: Implement** le faux site et adapter les attentes existantes (« Nom de l’institution » → « Nom de la structure »).
- [ ] **Step 4: Run**, en parallèle : `npm test`, `npm run test:db`, `npm run lint`, `npm run build` ; puis `npm run test:e2e` — Expected: tout passe (1 test ignoré, prévu) ; lint : seul l'avertissement connu.
- [ ] **Step 5: Essai réel** : analyser allobayeur237.com (type plateforme) par un test temporaire `tests/unit/zz-reel.test.ts` (retiré ensuite) ; attendu : `principale` `#2e7d6b`, logo en `data:`, phrase JavaScript. Capture d'écran de l'aperçu à montrer à l'utilisatrice.
- [ ] **Step 6: Commit** « Teste l'aperçu de bout en bout et documente le type de site ».
