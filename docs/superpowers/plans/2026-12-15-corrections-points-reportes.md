# Lot de corrections des points reportés : plan

> **Pour l'exécution :** SOUS-COMPÉTENCE REQUISE : superpowers:executing-plans (ou superpowers:subagent-driven-development). Les étapes se cochent (`- [ ]`).

**But :** corriger les 24 points classés « À corriger » dans l'arbitrage du 15 décembre 2026.

**Architecture :** aucune nouvelle fonction. Chaque tâche regroupe les points d'un même écran ou d'une même couche (base, audit, rapport, espace client), avec son propre test qui échoue d'abord. Deux migrations SQL nouvelles, appliquées par `npx supabase migration up`.

**Pile :** Next.js 16, React 19, next-intl, Zod 4, Supabase local, Vitest, Playwright + axe, @react-pdf/renderer.

**Spécification :** `docs/superpowers/arbitrage-points-reportes.md` (section « À corriger »). Le détail de chaque point est dans le `decisions-*.md` du lot cité.

## Contraintes globales

- Petites étapes : après chaque tâche, `npm run lint` sans erreur et `npm run build` réussi.
- Commits atomiques, messages en français, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Ne jamais lancer `npx supabase db reset` : nouvelles migrations + `npx supabase migration up`.
- `service_role` seulement dans `src/lib/supabase/admin.ts`.
- `messages/fr.json` ne contient jamais « mémoire », « hypothèse », « à confirmer », Bertoua ni UBe.
- Tout nouveau texte visible est ajouté à `docs/textes-reformules.md` avec l'état « À valider ».
- Avant `tsc` ou `build` : `rm -rf .next/dev/types` en commande séparée.
- Accessibilité : message d'erreur à côté du champ concerné, succès en `role="status"`, refus en `role="alert"`, focus jamais perdu en haut de page après une action.

## Point déjà réglé

- **Refus `introuvable`** (phase 3, lots 3 et 4) : réglé au lot 1 de la phase 5. Le message actuel est « Cet élément est introuvable ou vous n'y avez pas accès. Rechargez la page. ». Il diffère du texte de l'arbitrage, parce qu'il couvre aussi le cas d'un élément hors du périmètre de la personne. On le garde ; la commanditaire tranche à la relecture.

## Arbitrages pris dans ce plan

- **« Rouvrez-la d'abord »** : un seul message, juste pour les deux rôles, plutôt qu'un message par rôle. Le code `mission_close` est produit à 43 endroits sans connaître le rôle ; un texte neutre règle la gêne sans toucher à ces 43 endroits. Texte : « Cette mission est close. Seule l'administration peut la rouvrir, depuis la fiche de la mission. »
- **Capture manquante** : signalée au moment de générer la version finale (message dans le formulaire de génération), et non dans la liste de vérification affichée en permanence. La liste est calculée sans télécharger les fichiers ; les télécharger à chaque affichage coûterait cher pour un cas rare.
- **Journal « Capture retirée (niveau —) »** : la capture emportée par la suppression de son observation n'est plus journalisée ; la suppression de l'observation l'est déjà.

## Points de vigilance pour la relecture

1. Un compte consultant ouvre le lien de téléchargement d'une version retirée entre-temps : refus propre, jamais le fichier.
2. Recherche d'une adresse contenant `_` (`prenom_nom@…`) lors d'une invitation : le doublon est toujours détecté.
3. Une recommandation qui change de groupe pendant que l'autre groupe est vide : le focus atteint la carte déplacée.
4. Une mission avec 0 action mais un plan disponible côté client : « Aucune action prévue. », jamais « 0 action faite sur 0 ».
5. Génération finale quand une capture est à la fois manquante et retirée du rapport : la capture retirée ne bloque pas.

Chaque point a son test dans la tâche qui possède le code (tâches 2, 9, 5, 9, 7).

---

### Tâche 1 : Messages de refus

**Points :** phase 2 `reserve_admin` / `champ_protege` sans traduction dans la liste des comptes (et phase 4, lot 1, point 3) ; phase 3, lot 1 « rouvrez-la d'abord ».

**Fichiers :**
- Modifier : `src/app/espace/(membre)/utilisateurs/actions-compte.tsx:47`, `src/app/espace/(membre)/utilisateurs/formulaire-invitation.tsx:36`
- Modifier : `messages/fr.json` (`espace.refus.mission_close`)
- Test : `tests/unit/messages.test.ts`, `tests/e2e/espace/utilisateurs.spec.ts`

**Interfaces :**
- Produit : `messageCompte(code: string | undefined): string` local aux deux composants : `espace.utilisateurs.messages.<code>` s'il existe, sinon `espace.refus.<code>` s'il existe, sinon `espace.utilisateurs.messages.serveur`.

- [ ] **Étape 1 : tests qui échouent**
  - `messages.test.ts` : « chaque code de CODES_REFUS a un message dans espace.refus » (déjà vrai, à garder) et « le message mission_close ne demande pas de rouvrir » : `expect(fr.espace.refus.mission_close).toBe("Cette mission est close. Seule l’administration peut la rouvrir, depuis la fiche de la mission.")`.
  - e2e `utilisateurs.spec.ts` : « une requête forgée de changement de rôle d'un client affiche un message lisible » : poster `agirSurCompte` avec `operation=role_admin` sur un compte client (rejouer le formulaire en modifiant la valeur du bouton dans la page), attendre une `role="alert"` qui ne contient pas `messages.` ni `reserve_admin`.
- [ ] **Étape 2 :** `npx vitest run tests/unit/messages.test.ts` et `npx playwright test tests/e2e/espace/utilisateurs.spec.ts` → les deux nouveaux tests échouent.
- [ ] **Étape 3 :** écrire `messageCompte` dans les deux composants (repli décrit ci-dessus, avec `t.has`) ; changer le texte de `mission_close`.
- [ ] **Étape 4 :** relancer les deux commandes → vert.
- [ ] **Étape 5 :** commit « Affiche un message lisible pour tous les refus de la liste des comptes ».

### Tâche 2 : Comptes de l'équipe

**Points :** jokers `%` et `_` dans `inviterMembre` ; course entre deux administrateurs ; README.

**Fichiers :**
- Modifier : `src/lib/espace/comptes.ts:26`
- Créer : `supabase/migrations/20261218000001_verrou_dernier_admin.sql`
- Modifier : `README.md`
- Test : `tests/unit/comptes.test.ts`, `tests/db/comptes.test.ts`

**Interfaces :**
- Produit : `echapperMotif(texte: string): string` exporté par `src/lib/espace/comptes.ts` : préfixe `\` devant chaque `\`, `%` et `_`.

- [ ] **Étape 1 : tests qui échouent**
  - unitaire : `expect(echapperMotif("a_b%c\\d@x.org")).toBe("a\\_b\\%c\\\\d@x.org")`.
  - unitaire : `inviterMembre` avec `prenom_nom@exemple.org` appelle `ilike("email", "prenom\\_nom@exemple.org")` (faux client admin déjà utilisé dans ce fichier de tests).
  - base : « deux mises à jour de profils au même instant passent l'une après l'autre » : deux connexions `pg` (`avecPostgresLocal` deux fois imbriquées) ; T1 `begin; update public.profils set nom = nom where id = <A>` ; T2 `set statement_timeout = 500; update public.profils set nom = nom where id = <B>` → T2 échoue avec `statement timeout` tant que T1 n'a pas fini ; `rollback` des deux. A et B sont deux administrateurs créés par les fabriques du test. Si `profils_garde` refuse la mise à jour faite sans session, passer par `set local role authenticated` + `request.jwt.claims` comme les autres tests de ce fichier.
- [ ] **Étape 2 :** `npx vitest run tests/unit/comptes.test.ts` et `npm run test:db -- comptes` → les nouveaux tests échouent.
- [ ] **Étape 3 :** `echapperMotif` dans `ilike`. Migration : `create or replace function public.profils_dernier_admin()` qui commence par `perform pg_advisory_xact_lock(hashtext('profils_dernier_admin'));` puis garde la vérification actuelle. `npx supabase migration up`.
- [ ] **Étape 4 :** relancer → vert.
- [ ] **Étape 5 :** README, section de mise en ligne : les limites d'authentification de `supabase/config.jsonc` (envoi d'e-mails, tentatives) sont réglées pour le local ; en ligne, les régler dans le tableau de bord Supabase (Authentication → Rate Limits) sans recopier les valeurs locales.
- [ ] **Étape 6 :** commit « Échappe la recherche d'adresse et sérialise la garde du dernier administrateur ».

### Tâche 3 : Journal d'une capture emportée

**Point :** journal « Capture retirée (niveau —) » après suppression d'une observation.

**Fichiers :**
- Créer : `supabase/migrations/20261218000002_journal_capture_emportee.sql`
- Test : `tests/db/audit.test.ts`

- [ ] **Étape 1 : test qui échoue** : « supprimer une observation avec sa capture ne journalise pas la capture » : créer observation + capture, supprimer l'observation, compter les lignes du journal `action = 'suppression_capture'` pour la capture → 0. Garder « retirer une capture seule la journalise avec son niveau » (niveau renseigné).
- [ ] **Étape 2 :** `npm run test:db -- audit` → échoue.
- [ ] **Étape 3 :** `create or replace function public.pieces_jointes_journal()` : en suppression, si l'observation n'existe plus (`niveau` nul), `return null` sans journaliser. `npx supabase migration up`.
- [ ] **Étape 4 :** relancer → vert.
- [ ] **Étape 5 :** commit « Ne journalise plus la capture emportée par la suppression de son observation ».

### Tâche 4 : Formulaires d'observation

**Points :** focus après suppression, messages de suppression absents, erreurs de capture seulement dans le résumé ; test à 23 h 30 UTC ; suggestions de support en dur.

**Fichiers :**
- Modifier : `src/app/espace/(membre)/missions/[id]/audit/carte-observation.tsx`, `formulaire-observation.tsx:103`, `captures.tsx:91-130`
- Modifier : `src/lib/audit/constantes.ts:12` (retirer `SUPPORTS_SUGGERES`), `messages/fr.json` (`espace.audit.supports`, tableau des 11 mêmes libellés, dans le même ordre)
- Test : `tests/unit/audit.test.ts`, `tests/e2e/espace/audit.spec.ts`

- [ ] **Étape 1 : tests qui échouent**
  - unitaire : « à 23 h 30 UTC, la date du jour à Douala est acceptée » : `vi.setSystemTime(new Date("2026-12-15T23:30:00Z"))` ; `schemaObservation` accepte `observe_le: "2026-12-16"` et refuse `"2026-12-17"`. Ce test peut passer d'emblée : il fige un comportement non testé ; le noter dans le registre.
  - unitaire : `fr.espace.audit.supports` a 11 entrées et commence par « Site web ».
  - e2e : supprimer une observation → `role="status"` contient « Observation supprimée. » et le focus est sur le titre du niveau de l'observation ; retirer une capture → « Capture retirée. » et le focus sur le bouton d'ajout de capture ; capture avec une date future → l'erreur s'affiche à côté du champ date (`aria-describedby` du champ pointe vers un texte d'erreur visible).
- [ ] **Étape 2 :** `npx vitest run tests/unit/audit.test.ts` puis `npx playwright test tests/e2e/espace/audit.spec.ts` → échecs attendus (sauf le test d'horloge).
- [ ] **Étape 3 :** suggestions lues par `t.raw("supports")` ; messages et focus après suppression (même schéma que la recommandation : annonce dans une zone `role="status"` qui reste dans la page, focus par `ref` après le retour `succes`) ; erreurs `legende` et `capture_le` affichées sous chaque champ, comme dans le formulaire d'observation.
- [ ] **Étape 4 :** relancer → vert.
- [ ] **Étape 5 :** commit « Rend les formulaires d'observation accessibles et sort les supports dans les traductions ».

### Tâche 5 : Recommandations

**Points :** focus et annonce perdus au changement de groupe ; départage des ex aequo ; erreur des observations cochées seulement dans le résumé.

**Fichiers :**
- Modifier : `src/lib/audit/recommandations.ts:31`
- Modifier : `src/app/espace/(membre)/missions/[id]/recommandations/page.tsx`, `carte-recommandation.tsx`, `formulaire-recommandation.tsx`
- Test : `tests/unit/recommandations.test.ts`, `tests/e2e/espace/recommandations.spec.ts`

- [ ] **Étape 1 : tests qui échouent**
  - unitaire : deux recommandations identiques, `created_at` `"2026-12-01T10:00:00Z"` et `"2026-12-01T10:00:00.5+00:00"` → la première avant la seconde (comparaison par `Date.parse`, pas par texte) ; mêmes dates exactes → ordre par `id` croissant.
  - e2e : cocher « direction » sur une recommandation du groupe « seul » et enregistrer → `role="status"` de la page contient « Recommandation enregistrée. » et le focus est sur le titre de la carte, désormais dans le groupe « direction ». Même chose si le groupe « direction » était vide avant (point de vigilance 3).
  - e2e : enregistrer sans aucune observation cochée → le message d'erreur est visible à côté du groupe de cases (le `fieldset` a `aria-describedby` vers ce message).
- [ ] **Étape 2 :** lancer les deux fichiers → échecs attendus.
- [ ] **Étape 3 :** comparateur `Date.parse(x.created_at) - Date.parse(y.created_at) || x.id.localeCompare(y.id)` ; annonce remontée dans la page (une zone `role="status"` unique, alimentée par un rappel passé aux cartes) et focus sur le titre de la carte par son `id` après rafraîchissement ; erreur `observations` sous le `fieldset`.
- [ ] **Étape 4 :** relancer → vert.
- [ ] **Étape 5 :** commit « Garde le focus sur une recommandation qui change de groupe et départage les ex aequo ».

### Tâche 6 : Plan d'action

**Points :** statut absent en modification ; pas d'en-tête de ligne.

**Fichiers :**
- Modifier : `src/lib/audit/actions-plan.ts:26`, `src/app/espace/(membre)/missions/[id]/plan-action/ligne-action.tsx:20-33`
- Test : `tests/unit/plan-action.test.ts`, `tests/e2e/espace/plan-action.spec.ts`

- [ ] **Étape 1 : tests qui échouent**
  - unitaire : `enregistrerAction` en modification (avec `id`) sans `statut` → `{ statut: "erreur", erreurs: { statut: … } }`, aucune mise à jour envoyée ; en création sans statut → toujours « À faire ».
  - e2e : la cellule de l'intitulé est un en-tête de ligne (`getByRole("rowheader", { name: <intitulé> })`) et le bouton de modification s'appelle « Modifier l'action « <intitulé> » ».
- [ ] **Étape 2 :** lancer → échecs.
- [ ] **Étape 3 :** en modification, valider avec `schemaAction.extend({ statut: z.enum(STATUTS_ACTION) })` (sans défaut) ; intitulé en `<th scope="row">` ; nom du bouton par un texte `sr-only` (nouvelle clé `espace.planAction.modifierNom` : « Modifier l’action « {intitule} » »).
- [ ] **Étape 4 :** relancer → vert, plus `tests/e2e/espace/accessibilite.spec.ts`.
- [ ] **Étape 5 :** commit « Exige le statut en modification et nomme chaque ligne du plan d'action ».

### Tâche 7 : Génération du rapport

**Points :** image corrompue ; capture introuvable ; ligne du plan insécable.

**Fichiers :**
- Modifier : `src/lib/audit/construire-rapport.ts:91-109`, `src/lib/audit/actions-rapport.ts:60-84`, `src/lib/audit/pdf/document-rapport.tsx:272`
- Modifier : `src/lib/espace/erreurs.ts` (ajouter `capture_manquante`, `image_illisible` avant `introuvable`), `messages/fr.json` (`espace.refus`)
- Test : `tests/unit/rapport-pdf.test.ts`, `tests/e2e/espace/rapport.spec.ts`

**Interfaces :**
- Produit : `construireRapport(supabase, chargement, options): Promise<{ pdf: Buffer; manquantes: number; illisibles: number }>`. La route d'aperçu (`rapport/apercu/route.ts`) prend `.pdf` ; l'aperçu se génère toujours, figure sans image.
- Textes :
  - `capture_manquante` : « Une capture retenue pour le rapport est introuvable. Retirez-la du rapport ou déposez-la de nouveau. »
  - `image_illisible` : « Une capture retenue pour le rapport ne peut pas être lue. Retirez-la du rapport ou déposez-la de nouveau. »

- [ ] **Étape 1 : tests qui échouent**
  - e2e : mission complète, une capture retenue dont le fichier est supprimé du stockage (client admin des tests) → « Générer la version finale » affiche `capture_manquante` dans le formulaire, aucune version créée. Même chose avec un fichier remplacé par des octets non image → `image_illisible`. Une capture manquante mais retirée du rapport ne bloque pas (point de vigilance 5).
  - unitaire PDF : « une ligne du plan aux champs de longueur maximale est rendue en entier » : 12 lignes, `intitule` 300 caractères, `responsable` 200, `indicateur` 500, chacun finissant par un marqueur unique (`FIN-i`) ; tous les marqueurs sont dans `extractText`. S'il passe d'emblée, noter dans le registre que le débordement n'arrive pas aux longueurs permises et ne pas toucher au PDF.
- [ ] **Étape 2 :** lancer → échecs attendus.
- [ ] **Étape 3 :** `imagesDesFigures` compte les fichiers absents et attrape l'erreur de `preparerImagePdf` (illisible) ; `genererVersionFinale` refuse avant le dépôt si `manquantes` ou `illisibles` > 0 ; ligne du plan : `wrap` permis quand un champ dépasse 200 caractères.
- [ ] **Étape 4 :** relancer → vert.
- [ ] **Étape 5 :** commit « Signale une capture manquante ou illisible avant la version finale ».

### Tâche 8 : Mise à disposition

**Points :** deux mises à disposition simultanées ; retrait sans annonce ni focus.

**Fichiers :**
- Modifier : `src/lib/audit/actions-rapport.ts:113-122`, `src/app/espace/(membre)/missions/[id]/rapport/versions.tsx:55-90`
- Test : `tests/unit/rapport.test.ts`, `tests/e2e/espace/rapport.spec.ts`

- [ ] **Étape 1 : tests qui échouent**
  - unitaire : `mettreADisposition` dont l'insertion renvoie `{ code: "23505", message: "duplicate key value violates unique constraint" }` → `{ statut: "succes", message: "disponible" }` (faux client serveur, comme dans `ia-action.test.ts`).
  - e2e : retirer une version de l'espace client → `role="status"` contient « Version retirée de l’espace client. » et le focus est sur le bouton « Mettre à disposition » de cette version.
- [ ] **Étape 2 :** lancer → échecs.
- [ ] **Étape 3 :** traiter `error.code === "23505"` comme `deja_disponible` ; retrait par `useActionState` avec annonce et focus, comme la mise à disposition.
- [ ] **Étape 4 :** relancer → vert.
- [ ] **Étape 5 :** commit « Annonce le retrait d'une version et accepte une double mise à disposition ».

### Tâche 9 : Espace client

**Points :** lien de téléchargement expiré ; institution absente de l'accueil ; « 0 action faite sur 0 » ; liens « Voir la mission » identiques ; commentaires empilés.

**Fichiers :**
- Créer : `src/app/espace/(client)/client/missions/[id]/rapports/[rapportId]/route.ts`
- Modifier : `src/lib/client/lecture.ts:45-58`, `src/app/espace/(client)/client/missions/[id]/page.tsx:54-60`, `src/app/espace/(client)/client/page.tsx`, `src/components/espace/introuvable.tsx:5-9`, `messages/fr.json` (`client.accueil.aucuneAction`, `client.accueil.voirNom`)
- Test : `tests/e2e/espace/client.spec.ts`

**Interfaces :**
- Produit : `GET /espace/client/missions/<id>/rapports/<rapportId>` : session client exigée ; version vérifiée par `client_rapports(p_mission)` ; redirection 303 vers une URL signée de 60 s ; sinon page « introuvable » du client (statut 404).
- `lireRapports` ne signe plus rien et renvoie `RapportClient[]`.
- Textes : `aucuneAction` « Aucune action prévue. » ; `voirNom` « Voir la mission « {titre} » » (texte visible « Voir la mission », le reste en `sr-only`).

- [ ] **Étape 1 : tests qui échouent**
  - e2e : le lien de téléchargement pointe vers `/espace/client/missions/<id>/rapports/<rapportId>` et sa requête aboutit à un PDF (`content-type: application/pdf`).
  - e2e : la même adresse, après retrait de la version par l'équipe, ne renvoie pas le PDF (point de vigilance 1) ; un autre client n'obtient pas le PDF non plus.
  - e2e : l'accueil affiche le nom de l'institution sous « Vos missions » ; une mission au plan disponible sans action affiche « Aucune action prévue. » (point de vigilance 4) ; deux cartes → deux liens aux noms accessibles différents.
- [ ] **Étape 2 :** `npx playwright test tests/e2e/espace/client.spec.ts` → échecs.
- [ ] **Étape 3 :** route, accueil, cartes ; un seul commentaire dans `introuvable.tsx`.
- [ ] **Étape 4 :** relancer, plus `accessibilite.spec.ts` → vert.
- [ ] **Étape 5 :** commit « Signe le téléchargement au clic et complète l'accueil du client ».

### Tâche 10 : Clôture du lot

- [ ] **Étape 1 :** nouveaux textes ajoutés à `docs/textes-reformules.md` (« À valider ») ; `docs/superpowers/arbitrage-points-reportes.md` : chaque point corrigé marqué avec son commit ; `docs/superpowers/decisions-corrections-points-reportes.md` avec les arbitrages et ce qui reste.
- [ ] **Étape 2 :** suite complète : `npm run lint`, `npm test`, `npm run test:db`, `npx playwright test`, `npm run build` → tout vert.
- [ ] **Étape 3 :** commit « Documente le lot de corrections des points reportés ».
