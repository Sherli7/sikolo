# Phase 3, lot 1 — Grilles, observations et captures : plan de construction

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** dans la fiche d'une mission, un onglet « Audit » où le consultant saisit, par niveau et par critère de grille, des observations datées et typées par nature, avec des captures d'écran jointes, stockées dans un bucket privé.

**Architecture :**
- **Base de données.** Une migration crée trois tables (`criteres_audit` remplie avec la grille de départ, `observations` et `pieces_jointes`) et le bucket privé `audit`. Elle ajoute aussi des déclencheurs de garde-fou et de journal, ainsi que la RLS, sur les tables comme sur les objets du bucket.
- **Logique pure.** Des modules dans `src/lib/audit/` : constantes, schémas Zod, date du jour à Douala, reconnaissance PNG/JPEG, calcul de réduction, regroupement par critère.
- **Actions et pages.** Des Server Actions sous la RLS de la personne connectée, une page `/espace/missions/[id]/audit` et une barre d'onglets de mission.

**Tech Stack :** Next.js 16 (Server Actions, `useActionState`), Zod 4, next-intl, Supabase (Postgres, Storage, RLS), Vitest, Playwright + axe. Aucune nouvelle dépendance.

**Spec :** `docs/superpowers/specs/2026-12-14-phase-3-audit-design.md` (§ 3, § 5 lot 1, § 6.1, § 6.2, § 6.6, § 7)

## Global Constraints

- **Branche** `phase-3-lot-1`, créée depuis `main`. La fusion se fait seulement avec l'accord de la commanditaire. Aucun push : il n'y a pas de dépôt distant.
- **Clé `service_role`.** Elle n'est jamais utilisée dans `src/` pour ce lot : toutes les écritures, stockage compris, passent par `clientServeur()`.
- **RLS** sur chaque nouvelle table et sur `storage.objects` pour le bucket `audit`. Les droits :

  | Qui | Droits |
  |---|---|
  | Anonyme | rien |
  | Consultant | ses missions (`est_consultant_de_mission`) |
  | Admin | tout |

- **Mission close** (`etat <> 'en_cours'`) : aucune création, modification ni suppression d'observation ou de capture, quel que soit le rôle. Code de refus `mission_close`. La lecture reste permise.
- **Natures** : `fait_observe`, `declaration`, `prescription`, `perception`. Libellés : « Fait observé », « Déclaration », « Prescription », « Perception ».
- **Supports suggérés** : Site web, Facebook, WhatsApp, LinkedIn, YouTube, X, Instagram, TikTok, Document, Entretien, Questionnaire. La saisie libre est permise, jusqu'à 100 caractères, et le champ est obligatoire.
- **Longueurs** :

  | Champ | Longueur |
  |---|---|
  | `constat` | 1 à 4000 caractères |
  | `legende` | 0 à 300 caractères |
  | `libelle` | jusqu'à 200 caractères |
  | `aide` | jusqu'à 1000 caractères |

- **Dates** : `observe_le` et `capture_le` ne sont jamais dans le futur, à l'heure de Douala (`Africa/Douala`). Par défaut, `observe_le` vaut aujourd'hui et `capture_le` vaut `observe_le`.
- **Captures** :
  - PNG ou JPEG seulement, reconnus par leurs premiers octets ;
  - 4 Mo au plus (4 194 304 octets) ;
  - 10 au plus par observation (code de refus `trop_de_captures`) ;
  - chemin `missions/{mission_id}/observations/{observation_id}/{uuid}.{png|jpg}` ;
  - limite du corps des Server Actions : `4.5mb`.
- **Réduction dans le navigateur** : la largeur est ramenée à 1 600 px au plus. Le fichier est réencodé en JPEG (qualité 0,85) s'il dépasse 1 Mo ou s'il a été redimensionné.
- **URL signées** des miniatures : valables 600 s.
- **Journal** : il enregistre l'action, l'identifiant et le niveau, jamais le constat, la légende ni le chemin.
- **Textes** :
  - tout texte de l'interface va dans `messages/fr.json`, sous `espace.audit.*` ;
  - le test de garde `tests/unit/messages.test.ts` doit rester vert ;
  - les nouveaux libellés (grille comprise) sont ajoutés à `docs/textes-reformules.md` avec la mention « à valider ».
- **Accessibilité** : WCAG 2.1 AA (axe sans violation), pas de défilement horizontal à 360 px, et une information jamais portée par la seule couleur.
- **Vérifications** après chaque tâche : lint et build OK. Avant `tsc` ou build : `rm -rf .next/dev/types`. Les tests de base et e2e demandent que Docker et Supabase local soient démarrés (ajouter `/c/Users/Sherl/AppData/Local/Programs/DockerDesktop/resources/bin` au PATH).
- **Commits** atomiques, en français, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Contournement de la RLS par le stockage.** Un consultant B demande une URL signée, ou dépose un fichier, sous `missions/{mission de A}/…`, ou sous un chemin dont le 2ᵉ segment n'est pas un uuid. Attendu : refus, et jamais d'erreur SQL de conversion. *(Tâche 2 : tests « stockage : B ne lit ni n'écrit chez A » et « chemin non uuid ».)*
2. **Faux format d'image.** Un fichier `.png` qui contient du GIF, du WebP ou du texte. Attendu : refus avec le message « format », rien n'est stocké. *(Tâche 3 : `typeImage` ; tâche 5 : e2e avec un faux PNG.)*
3. **Mission close pendant la saisie.** L'admin clôt la mission pendant qu'un consultant a le formulaire ouvert. Attendu : l'envoi est refusé avec le message « mission close », sans erreur brute, et aucun fichier n'est orphelin. *(Tâche 1 : test de base ; tâche 4 : suppression du fichier déposé si l'insertion échoue.)*
4. **Critère d'un autre niveau.** Une observation de niveau 3 rattachée à un critère de niveau 1, en contournant le formulaire. Attendu : refus `critere_niveau`. *(Tâche 1 : test de base.)*
5. **Date du jour à Douala autour de minuit.** À 23 h 30 UTC, il est déjà le lendemain à Douala : la date de Douala est acceptée, le surlendemain est refusé. *(Tâche 3 : `aujourdhuiADouala` à 23:30 UTC.)*

---

### Task 1 : Migration — grille, observations, garde-fous, RLS des tables

**Files:**
- Create: `supabase/migrations/20261214000001_phase3_observations.sql`
- Modify: `src/lib/espace/erreurs.ts` (ajouter `critere_niveau`, `trop_de_captures`, `date_future` à `CODES_REFUS`)
- Modify: `tests/db/fabriques.ts` (ajouter `creerMissionDeTest`)
- Test: `tests/db/audit.test.ts`

**Interfaces:**
- Produces (SQL) :
  - tables `public.criteres_audit`, `public.observations` et `public.pieces_jointes`, avec les colonnes du § 6.2 de la spec ;
  - `mission_id` en `on delete cascade`, pour que le nettoyage des tests puisse supprimer les missions ;
  - fonction `public.mission_ouverte(m uuid) returns boolean` (security definer, `search_path=''`) : vraie si la mission existe et que son état est `en_cours`.
- Produces (TS) : `creerMissionDeTest(opts: { consultant: string; etat?: "en_cours" | "terminee" }): Promise<{ mission: string; institution: string }>`. La fonction insère, avec `avecPostgresLocal`, une institution préfixée par `PREFIXE_INSTITUTION`, puis une mission.

- [ ] **Step 1 : Écrire les tests de base qui échouent** dans `tests/db/audit.test.ts`. Mise en place : un admin, les consultants A et B, une mission de A ouverte et une mission de A close. Tests :
  - `la grille compte 8, 8 et 6 critères actifs, et le premier du niveau 1 est n1_proprietaires`
  - `A crée, lit, modifie et supprime une observation sur sa mission ; auteur_id = A`
  - `B ne voit pas les observations de A ; anonyme ne voit rien` (pour B et l'anonyme : `select` renvoie `[]`, `insert` renvoie une erreur)
  - `observation datée de demain à Douala : refus date_future`
  - `critère de niveau 1 sur une observation de niveau 3 : refus critere_niveau`
  - `mission close : insert, update et delete refusés avec mission_close, même pour l'admin ; select permis`
  - `mission_id et auteur_id ne changent pas : refus champ_protege`
  - `pieces_jointes : la 11ᵉ capture d'une observation est refusée avec trop_de_captures` (lignes insérées directement, sans fichier)
  - `journal : création, modification et suppression d'observation inscrites en portée mission, details = { niveau }, sans le constat`
- [ ] **Step 2 : Lancer et vérifier l'échec.** Commande : `npm run test:db -- tests/db/audit.test.ts`. Attendu : FAIL (relation `observations` inexistante).
- [ ] **Step 3 : Écrire la migration.** Elle comprend :
  - les tables et index ;
  - l'insertion des 22 critères du § 7 de la spec, avec ces codes :
    - niveau 1 : `n1_proprietaires`, `n1_decision`, `n1_textes`, `n1_cadrage`, `n1_humains`, `n1_techniques`, `n1_budget`, `n1_ia` ;
    - niveau 2 : `n2_supports`, `n2_rythme`, `n2_fraicheur`, `n2_identite`, `n2_informations`, `n2_langues`, `n2_mobile`, `n2_interaction` ;
    - niveau 3 : `n3_connaissance`, `n3_usages`, `n3_attentes`, `n3_jugement`, `n3_commentaires`, `n3_paralleles` ;
    - pour chaque critère, `libelle` reprend le titre et `aide` la phrase de la spec ;
  - le déclencheur `observations_garde` (avant insert, update ou delete), qui refuse dans cet ordre :
    1. mission non ouverte, en laissant passer si la mission n'existe plus (cascade) → `mission_close` ;
    2. `observe_le` postérieur à `(now() at time zone 'Africa/Douala')::date` → `date_future` ;
    3. niveau différent de celui du critère → `critere_niveau` ;
    4. changement de `mission_id`, `auteur_id` ou `created_at` → `champ_protege` ;

    à l'insertion, il force `auteur_id := auth.uid()` ;
  - le déclencheur `pieces_jointes_garde`, qui :
    - recopie `mission_id` depuis l'observation ;
    - applique la même règle de mission close ;
    - refuse au-delà de 10 lignes pour une même `observation_id` (`trop_de_captures`) ;
    - refuse `capture_le` dans le futur (`date_future`) ;
  - les déclencheurs de journal :
    - entité `observation` : actions `creation`, `modification`, `suppression` ;
    - entité `capture` : actions `ajout_capture`, `suppression_capture` ;
    - portée `mission` ; `details` contient `{niveau}` ;
  - la RLS :
    - `criteres_audit` : lecture pour `est_equipe()` ;
    - `observations` : select, insert, update et delete pour `est_consultant_de_mission(mission_id)` ;
    - `pieces_jointes` : select, insert, delete selon la même règle, plus un update limité à la colonne `dans_rapport` (utilisée au lot 4) ;
    - les privilèges sont accordés colonne par colonne, comme dans `20261208000004_phase2_missions.sql`.

  Ajouter aussi `date_future` à `CODES_REFUS` s'il manque.
- [ ] **Step 4 : Appliquer et vérifier.** Commandes : `npx supabase migration up`, puis `npm run test:db`. Attendu : `audit.test.ts` PASS, et les 44 tests existants restent PASS.
- [ ] **Step 5 : Commit.** Message : « Ajoute les grilles d'audit et les observations datées ».

### Task 2 : Bucket privé `audit` et RLS du stockage

**Files:**
- Create: `supabase/migrations/20261214000002_phase3_stockage.sql`
- Modify: `tests/db/fabriques.ts`. `supprimerDonneesDeTest` doit d'abord retirer du bucket les fichiers des missions de test, via `clientService().storage.from("audit").remove(chemins)`, chemins lus dans `pieces_jointes`.
- Test: `tests/db/audit.test.ts` (nouveau bloc `describe("stockage")`)

**Interfaces:**
- Produces (SQL) :
  - bucket `audit` : `public = false`, `file_size_limit = 4194304`, `allowed_mime_types = {image/png,image/jpeg}`. Le lot 4 y ajoutera `application/pdf` ;
  - fonction `public.mission_du_chemin(chemin text) returns uuid` (immutable, `search_path=''`). Elle renvoie le 2ᵉ segment si le chemin a la forme `missions/<uuid>/observations/...`, et `null` sinon, sans jamais lever d'erreur.

- [ ] **Step 1 : Écrire les tests qui échouent** (client de A, de B, anonyme ; petit PNG valide en `Uint8Array`) :
  - `A dépose puis lit une capture sous sa mission ; createSignedUrl réussit`
  - `B ne lit ni n'écrit chez A` (upload : erreur ; `createSignedUrl` : erreur ; `list` : vide)
  - `anonyme : rien`
  - `chemin non uuid ou hors observations/ : refus sans erreur de conversion`
  - `mission close : dépôt et suppression refusés, lecture permise`
  - `fichier image/gif refusé par le bucket`
- [ ] **Step 2 : Lancer et vérifier l'échec.** Commande : `npm run test:db -- tests/db/audit.test.ts`. Attendu : FAIL (bucket introuvable).
- [ ] **Step 3 : Écrire la migration.** Elle comprend :
  - l'insertion du bucket ;
  - la fonction `mission_du_chemin` ;
  - trois politiques sur `storage.objects` pour `authenticated` et `bucket_id = 'audit'` :
    - select si `est_consultant_de_mission(mission_du_chemin(name))` ;
    - insert et delete si cette même condition est vraie et que `mission_ouverte(mission_du_chemin(name))` l'est aussi ;
  - aucune politique update.
- [ ] **Step 4 : Appliquer et vérifier.** Commandes : `npx supabase migration up`, puis `npm run test:db`. Attendu : tout PASS.
- [ ] **Step 5 : Commit.** Message : « Crée l'espace de stockage privé des captures d'audit ».

### Task 3 : Logique pure de l'audit

**Files:**
- Create: `src/lib/audit/constantes.ts`, `src/lib/audit/validation.ts`, `src/lib/audit/image.ts`, `src/lib/audit/grille.ts`
- Test: `tests/unit/audit.test.ts`

**Interfaces:**
- Produces :
  - `NIVEAUX = [1, 2, 3] as const` ; `type Niveau`
  - `NATURES = ["fait_observe", "declaration", "prescription", "perception"] as const` ; `type Nature`
  - `SUPPORTS_SUGGERES: readonly string[]` (les 11 de la spec, dans l'ordre)
  - `TAILLE_MAX_CAPTURE = 4_194_304` ; `CAPTURES_MAX = 10` ; `LARGEUR_MAX = 1600` ; `SEUIL_REENCODAGE = 1_048_576` ; `QUALITE_JPEG = 0.85`
  - `aujourdhuiADouala(maintenant: Date): string` : renvoie la date au format `AAAA-MM-JJ`.
  - `schemaObservation` : Zod sur `{ niveau, critere_id ("" ou uuid), observe_le, nature, support, constat }`. Il refuse une date postérieure à `aujourdhuiADouala(new Date())`. Les erreurs suivent la convention `validerFormulaire` (clé = nom du champ).
  - `schemaCapture` : Zod sur `{ legende, capture_le }`.
  - `typeImage(octets: Uint8Array): "png" | "jpg" | null` : reconnaît la signature PNG `89 50 4E 47 0D 0A 1A 0A` et la signature JPEG `FF D8 FF`.
  - `reduction(largeur: number, hauteur: number, taille: number): { largeur: number; hauteur: number; reencoder: boolean }`
  - `regrouperParNiveau(criteres: Critere[], observations: ObservationListee[]): Record<Niveau, { criteres: { critere: Critere; observations: ObservationListee[] }[]; horsGrille: ObservationListee[] }>`, avec les types :
    - `Critere = { id; niveau; code; libelle; aide; ordre; actif }` ;
    - `ObservationListee = { id; niveau; critere_id: string | null; observe_le; nature; support; constat; created_at; pieces: { id; chemin_stockage; legende; capture_le }[] }`.

    Les critères inactifs ne figurent que s'ils ont des observations. Les critères sont triés par `ordre`, les observations par `observe_le` puis `created_at`, de la plus récente à la plus ancienne.

- [ ] **Step 1 : Écrire les tests qui échouent :**
  - `aujourdhuiADouala(new Date("2026-12-14T23:30:00Z"))` → `"2026-12-15"` ;
  - `aujourdhuiADouala(new Date("2026-12-14T22:59:00Z"))` → `"2026-12-14"` ;
  - `schemaObservation` : refus d'un constat vide, de 4001 caractères, d'un support vide, d'une nature inconnue, d'un niveau 4, d'une date de demain ; acceptation de `critere_id: ""` ;
  - `typeImage` : PNG → `"png"`, JPEG → `"jpg"`, `GIF89a` → `null`, `RIFF....WEBP` → `null`, 3 octets → `null` ;
  - `reduction` :
    - `(3200, 1800, 500_000)` → `{1600, 900, reencoder: true}` ;
    - `(1200, 800, 2_000_000)` → `{1200, 800, reencoder: true}` ;
    - `(1200, 800, 300_000)` → `{1200, 800, reencoder: false}` ;
  - `regrouperParNiveau` :
    - l'ordre des critères et des observations ;
    - un critère inactif sans observation est absent ;
    - un critère inactif avec observation est présent ;
    - une observation sans critère va dans `horsGrille`.
- [ ] **Step 2 : Lancer et vérifier l'échec.** Commande : `npm test -- tests/unit/audit.test.ts`. Attendu : FAIL (modules introuvables).
- [ ] **Step 3 : Implémenter les quatre modules.** `aujourdhuiADouala` utilise `Intl.DateTimeFormat("en-CA", { timeZone: FUSEAU_AGENCE })`.
- [ ] **Step 4 : Lancer et vérifier.** Commande : `npm test`. Attendu : PASS, les 178 tests existants compris.
- [ ] **Step 5 : Commit.** Message : « Ajoute la logique de saisie des observations d'audit ».

### Task 4 : Server Actions des observations et des captures

**Files:**
- Create: `src/lib/audit/actions.ts` (`"use server"`)
- Modify: `next.config.ts` (`experimental.serverActions.bodySizeLimit: "4.5mb"` ; vérifier l'emplacement exact de l'option dans la doc de Next 16 installée sous `node_modules/next/dist/docs`, sinon dans le type `NextConfig`)
- Test: couvert par l'e2e de la tâche 5 (conformément au motif des actions existantes, qui n'ont pas de tests unitaires propres)

**Interfaces:**
- Consumes : `schemaObservation`, `schemaCapture`, `typeImage`, `TAILLE_MAX_CAPTURE` (tâche 3) ; `codeDeRefus`, `EtatAction`, `validerFormulaire`, `versObjet`, `clientServeur`, `exigerMembre` (existants).
- Produces, toutes avec la signature `(_etat: EtatAction, formData: FormData) => Promise<EtatAction>` :
  - `creerObservation` : champs `mission_id` plus ceux du schéma ; en cas de succès, `message: "ajoutee"`.
  - `modifierObservation` : `id` plus les champs ; `message: "enregistree"`.
  - `supprimerObservation` : `id`. Lit les `chemin_stockage` des pièces, supprime la ligne puis les fichiers ; `message: "supprimee"`.
  - `ajouterCapture` : `observation_id`, `fichier` (File), `legende`, `capture_le`. Dans l'ordre :
    1. taille au plus `TAILLE_MAX_CAPTURE`, sinon `message: "taille"` ;
    2. `typeImage` non nul, sinon `"format"` ;
    3. lecture de la `mission_id` de l'observation (RLS : rien trouvé → `"serveur"`) ;
    4. dépôt sous `missions/{m}/observations/{o}/{randomUUID()}.{ext}` avec `contentType` ;
    5. insertion de la ligne ; en cas d'erreur, suppression du fichier et renvoi de `codeDeRefus`.

    En cas de succès, `message: "capture_ajoutee"`.
  - `supprimerCapture` : `id`. Supprime la ligne puis le fichier ; `message: "capture_supprimee"`.
- Chaque action se termine par `refresh()` en cas de succès. Les erreurs de base passent par `codeDeRefus`.

- [ ] **Step 1 : Implémenter les actions et la configuration.**
- [ ] **Step 2 : Vérifier.** Commandes : `npm run lint`, puis `rm -rf .next/dev/types && npm run build`. Attendu : 0 erreur, build OK.
- [ ] **Step 3 : Commit.** Message : « Enregistre les observations et les captures d'audit ».

### Task 5 : Onglets de mission et page Audit

**Files:**
- Create: `src/components/espace/onglets-mission.tsx` : `OngletsMission({ id, actif }: { id: string; actif: "suivi" | "audit" })`. C'est un `<nav aria-label>` avec des liens ; l'onglet actif porte `aria-current="page"`. Le lot 1 ne montre que Suivi et Audit.
- Create: `src/app/espace/(membre)/missions/[id]/audit/page.tsx` (Server Component : mission, critères, observations et pièces, URL signées groupées via `createSignedUrls(chemins, 600)`)
- Create: `src/app/espace/(membre)/missions/[id]/audit/formulaire-observation.tsx` (client : création et modification ; `<datalist>` des supports suggérés ; nature en boutons radio)
- Écart assumé par rapport à la spec (§ 6.2, « formulaire … captures avec légende ») : les captures s'ajoutent depuis la carte de l'observation, une fois celle-ci enregistrée, car il faut son identifiant pour le chemin. À consigner dans le registre comme `Ruling`.
- Create: `src/app/espace/(membre)/missions/[id]/audit/captures.tsx` (client : miniatures, formulaire d'ajout d'une capture avec réduction par `createImageBitmap` et canvas selon `reduction()`, suppression)
- Modify: `src/app/espace/(membre)/missions/[id]/page.tsx` (insérer `<OngletsMission id={m.id} actif="suivi" />` sous le `h1`)
- Modify: `src/components/espace/journal.tsx` et `messages/fr.json` (`espace.journal.actions` : `creation_observation`, `modification_observation`, `suppression_observation`, `ajout_capture`, `suppression_capture`, avec `{niveau}`)
- Modify: `messages/fr.json` (`espace.audit.*` : titres et questions des trois niveaux, natures, champs, erreurs, confirmations, « Hors grille », « Lecture seule : mission close ») ; `docs/textes-reformules.md`
- Test: `tests/e2e/espace/audit.spec.ts` ; `tests/e2e/espace/accessibilite.spec.ts` (ajouter `/espace/missions/{id}/audit` au parcours)

**Interfaces :**
- Consumes : toutes les actions de la tâche 4 ; `regrouperParNiveau`, `NATURES`, `SUPPORTS_SUGGERES`, `reduction` (tâche 3) ; `creerMissionDeTest` (tâche 1).

**Questions des niveaux**, copie fixée par la spec :
- niveau 1, « Conditions de production » : « Qui décide, avec quels moyens, sur la base de quels documents ? »
- niveau 2, « Communication émise » : « Que montrent réellement le site et les réseaux, à quel rythme, avec quelle cohérence d'identité ? »
- niveau 3, « Communication reçue » : « Que savent, utilisent et attendent les publics, et que pensent-ils des réponses obtenues ? »

- [ ] **Step 1 : Écrire le test e2e qui échoue**, `audit : observation, capture, modification, suppression, mission close`. Mise en place : consultante A, mission ouverte via `creerMissionDeTest`.
  1. A ouvre l'onglet « Audit ». Elle voit trois `h2` de niveau, et le premier critère du niveau 1 est « Propriétaires et accès ».
  2. Elle ajoute une observation au critère « Rythme de publication » (nature « Fait observé », support « Facebook », constat), puis la retrouve sous ce critère avec la pastille « Fait observé ».
  3. Elle joint un PNG valide de 1 × 1, écrit depuis une chaîne base64 dans le test (la réduction est testée en unitaire). La miniature apparaît (`img` dont `src` contient `token=`).
  4. Elle joint un faux PNG (texte renommé) : le message d'erreur de format s'affiche, et le nombre de miniatures reste à 1.
  5. Elle modifie le constat ; le nouveau texte s'affiche.
  6. Le journal de l'onglet Suivi contient la phrase d'ajout d'observation.
  7. L'admin clôt la mission. A recharge la page : « Lecture seule : mission close » s'affiche et aucun bouton « Ajouter une observation » n'est présent.
  8. Le consultant B ouvre l'URL de la page Audit de cette mission : la page « introuvable » s'affiche.
  9. Accessibilité de la page Audit, avec les mêmes vérifications que `verifierAccessibilite` dans `missions.spec.ts`.
- [ ] **Step 2 : Lancer et vérifier l'échec.** Commande : `npx playwright test tests/e2e/espace/audit.spec.ts`. Attendu : FAIL (pas de lien « Audit »).
- [ ] **Step 3 : Implémenter** les onglets, la page, les deux composants client, les phrases du journal et les textes. L'aide de chaque critère est repliable avec `<details>`. La nature est affichée en texte dans la pastille, pas seulement en couleur. La suppression demande une confirmation, sur le même modèle que la clôture de mission dans `suivi-mission.tsx`.
- [ ] **Step 4 : Lancer et vérifier.** Commandes : `npm run lint`, `npm test`, `npm run test:db`, puis `npx playwright test`. Attendu :
  - lint : 0 erreur (seul l'avertissement existant de `convertir/page.tsx` subsiste) ;
  - unitaires, base et e2e : tout PASS (e2e : 50 passés, 1 ignoré, plus le nouveau test).
- [ ] **Step 5 : Commit.** Message : « Ajoute l'onglet Audit à la fiche mission ».
