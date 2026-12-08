# Phase 2 — Espace agence : conception

Date : 8 décembre 2026. Statut : **validé le 8 décembre 2026** (« lance »).
Sources : prompt du projet ; `docs/cadrage-phase-0.md` (validé, en particulier § 4, § 5.3, § 5.5, § 6 et § 8) ; chapitre 6 du mémoire (§ 4.1, figure 19, pour le parcours client).

Convention : « mot pour mot » renvoie au mémoire. **[choix]** marque une décision que j'ai prise sans qu'elle soit fixée par vous, le prompt ou le cadrage ; vous pouvez la changer.

---

## 1. Intention

Donner à l'agence un outil de travail interne pour suivre chaque relation client, de la demande reçue sur le site jusqu'à la fidélisation, en suivant le parcours en onze étapes du mémoire. Le mémoire justifie ce parcours « pour empêcher qu'une mission commence par la production avant que le besoin soit clarifié » : l'outil rend visible où en est chaque mission et garde la trace de chaque décision.

Utilisateurs : la fondatrice (administratrice) et, plus tard, des consultants. La confidentialité des informations sur les institutions clientes est une exigence de premier rang (prompt : « RLS sur toutes les tables, accès minimal par rôle »).

## 2. Objectifs, non-objectifs, anti-objectifs

**Objectifs**
- Connexion réservée à l'équipe ; comptes créés **par invitation par e-mail** (décision du 8 décembre 2026).
- Deux rôles : administrateur (tout) et consultant (seulement ce qui lui est assigné).
- Traiter les demandes du site : lire, qualifier, assigner, convertir en mission, classer sans suite, purger.
- Suivre institutions, contacts et missions ; faire avancer ou reculer une mission dans le parcours.
- Notes internes et journal d'activité infalsifiable.
- Tableau de bord : demandes par statut, missions par étape et par phase.
- Administration : utilisateurs, coordonnées, réseaux sociaux, tarifs, interrupteur « afficher les tarifs ».

**Non-objectifs (phase 2)**
- Grilles d'audit, recommandations, plan d'action, rapport PDF (phase 3).
- Accès des clients (phase 4). Le rôle `client` existe dans le schéma mais aucune page ni politique ne le sert.
- Toute fonction d'IA (phase 5).
- Modifier depuis l'administration les **textes** des formules et des pôles : ils sont repris mot pour mot du mémoire et restent dans `messages/fr.json`. Seuls les **prix** sont modifiables.
- E-mail de notification à chaque nouvelle demande (décision 8 du cadrage, à rouvrir quand un domaine existera).
- Plusieurs consultants par mission (décision 5 du cadrage).
- Double authentification.

**Anti-objectifs (échec même si « ça marche »)**
- Un consultant peut lire, par n'importe quel moyen (page, requête directe avec sa session, appel d'API), une demande, une institution, une mission, une note ou une ligne de journal qui ne le concerne pas.
- La clé d'administration Supabase (`service_role`) atteint le navigateur, ou sert à autre chose qu'à la gestion des comptes.
- Le journal peut être modifié ou effacé, même par un administrateur.
- L'administrateur peut se retrouver sans aucun administrateur actif (verrouillage).
- Un ancien membre désactivé garde un accès, même avec une session déjà ouverte.
- Une institution cliente est présentée comme défaillante dans un libellé de l'interface (ton « expert posé »).

## 3. Contraintes

Reprises du prompt et de la phase 1 :
- Next.js 16 (App Router, `cacheComponents`), TypeScript, Tailwind, shadcn/ui, Supabase, Zod, next-intl ; tous les textes d'interface dans `messages/fr.json` ; apostrophe typographique ’.
- RLS sur toutes les tables, droits accordés explicitement (colonne par colonne quand il le faut), comme dans la migration de phase 1.
- Accessibilité au niveau de la phase 1 : contrastes (texte bleu `#4A6CA6`), focus visible, erreurs reliées aux champs, tests axe, affichage à 360 px.
- Petites étapes : après chacune, lint et build OK ; commits atomiques en français.
- Secrets dans `.env.local` ; `.env.example` à jour.
- Ne pas deviner : tout comportement non défini ici ou dans le cadrage se demande.

## 4. Approches envisagées

1. **Rendu serveur + RLS (retenue).** Pages de `/espace` rendues sur le serveur, modifications par Server Actions, session Supabase dans des cookies gérés par `@supabase/ssr`. La base décide des droits (RLS) ; le code de l'application ne fait que refléter ces droits dans l'interface. La clé `service_role` sert uniquement aux invitations et à la gestion des comptes, côté serveur. *Coût :* plus de SQL (politiques, déclencheurs) à écrire et à tester. *Gain :* un bug dans une page ne peut pas ouvrir l'accès à des données ; même architecture qu'en phase 1.
2. **Application dans le navigateur interrogeant Supabase directement.** Écartée : expose toute la logique et les requêtes au navigateur, contredit l'architecture de la phase 1, sans gain pour un outil interne à faible trafic.
3. **Outil d'administration générique (Supabase Studio, react-admin…).** Écartée : en anglais, générique, ne connaît ni le parcours en onze étapes ni le journal, et donne trop de droits.

Pour les invitations : **mécanisme d'invitation intégré à Supabase Auth** (`auth.admin.inviteUserByEmail`) plutôt qu'une table de jetons maison, qui reproduirait ce que Supabase fait déjà en mieux (expiration, usage unique).

## 5. Décisions déjà prises (rappel)

Cadrage § 8 : quatre statuts de demande (`nouvelle`, `en_qualification`, `convertie`, `sans_suite`) ; la conversion crée ou rattache une institution et crée une mission à l'étape 2 ; une mission créée sans demande démarre à l'étape 1 ; l'étape change dans les deux sens et chaque changement est journalisé avec l'étape d'avant et d'après ; un consultant ne voit que ce qui lui est assigné ; l'administrateur reçoit, trie et assigne ; un seul consultant par mission ; conservation de 12 mois pour une demande sans suite, purge manuelle par l'administrateur.

8 décembre 2026 : comptes créés par invitation par e-mail.

## 6. Conception

### 6.1 Parcours client (référence)

Onze étapes, libellés **mot pour mot** de la figure 19 du mémoire :

| N° | Étape | Phase |
|---|---|---|
| 1 | Prospection | avant-vente |
| 2 | Prise de contact | avant-vente |
| 3 | Diagnostic initial | avant-vente |
| 4 | Rendez-vous | avant-vente |
| 5 | Proposition commerciale | avant-vente |
| 6 | Contrat | engagement |
| 7 | Onboarding | engagement |
| 8 | Prestation | réalisation |
| 9 | Reporting | réalisation |
| 10 | Évaluation | bilan et fidélisation |
| 11 | Fidélisation | bilan et fidélisation |

**[choix]** Ces libellés vivent dans `messages/fr.json` et une constante TypeScript (numéro → phase), comme les pôles et les formules en phase 1 ; la base ne stocke que le numéro (`etape smallint check (etape between 1 and 11)`). Le cadrage prévoyait une table `etapes_parcours` : elle n'apporterait rien (données fixes, jamais modifiées) et dupliquerait les textes. Même raisonnement pour les pôles et les formules, référencés par leur slug comme en phase 1.

### 6.2 Comptes, connexion et rôles

**Invitation.**
- L'administrateur saisit nom, adresse e-mail et rôle (administrateur ou consultant). Le serveur vérifie qu'il est administrateur actif, puis appelle `inviteUserByEmail` avec la clé `service_role` et crée la ligne `profils` correspondante (nom, rôle, `actif = vrai`).
- L'e-mail (modèle en français, configuré dans `supabase/config.jsonc` et ses gabarits) contient un lien vers `/espace/auth/confirmer`, qui valide le jeton (`verifyOtp` avec `token_hash`, type `invite`) puis envoie vers `/espace/mot-de-passe` pour choisir un mot de passe.
- L'administrateur peut **renvoyer** une invitation non acceptée.
- En local, les e-mails sont interceptés par la boîte de test de Supabase (Mailpit, port 54324) : rien ne part réellement. En ligne, un service d'envoi (SMTP) et un domaine devront être branchés dans les réglages Supabase avant d'inviter de vraies personnes ; c'est un réglage, pas du code.

**Premier administrateur.** Personne ne peut l'inviter. Une commande `npm run admin:inviter -- <email> "<nom>"` (script Node côté poste, clé `service_role` lue dans `.env.local`) envoie l'invitation et crée le profil administrateur. Elle sert pour le local comme pour la mise en ligne.

**Connexion.** Adresse e-mail et mot de passe sur `/espace/connexion`. Lien « Mot de passe oublié » : e-mail de réinitialisation (type `recovery`), même page `/espace/mot-de-passe`. L'inscription libre est **désactivée** dans Supabase (`enable_signup = false`). Déconnexion depuis l'en-tête de l'espace.

**Session.** `@supabase/ssr` côté serveur uniquement (aucun client Supabase dans le navigateur pour l'espace). Un `src/proxy.ts` (nouveau nom de `middleware` dans Next.js 16) rafraîchit la session sur `/espace/*` et renvoie vers la connexion si elle est absente. Chaque page vérifie de nouveau l'utilisateur côté serveur (le proxy n'est pas une barrière de sécurité) ; la RLS reste la barrière finale.

**Désactivation.** L'administrateur peut désactiver un compte (et le réactiver). Effets : `profils.actif = faux`, **et** le compte est bloqué dans Supabase Auth (bannissement), ce qui coupe le renouvellement des sessions ouvertes. Les fonctions de droits (`est_admin()`, `est_equipe()`) exigent `actif`, donc un jeton encore valide quelques minutes ne donne plus accès à rien. On ne supprime pas un compte : son nom reste dans le journal et sur les missions passées. **[choix]**

**Garde-fou.** Une contrainte (déclencheur) empêche qu'il ne reste aucun administrateur actif ; l'administrateur ne peut ni se désactiver ni se retirer son propre rôle.

**Mon compte.** Chacun peut modifier son nom et son mot de passe.

### 6.3 Données

Une nouvelle migration `supabase/migrations/<horodatage>_phase2.sql`. Pas de modification destructive des tables de phase 1.

- **profils** : `id` (= `auth.users.id`, suppression en cascade interdite), `nom`, `email` (copie pour l'affichage), `role` (`admin` | `consultant` | `client`), `actif`, `created_at`, `updated_at`.
- **institutions** : `id`, `nom`, `sigle`, `type` (`universite` | `institut` | `grande_ecole` | `centre_recherche` | `autre`), `ville`, `pays` (défaut « Cameroun » **[choix]**), `site_web` (`https://` ou vide), `created_at`, `updated_at`.
- **contacts_institution** : `id`, `institution_id`, `nom`, `fonction`, `email`, `telephone`, `est_decideur`, `created_at`.
- **missions** : `id`, `institution_id`, `demande_id` (nullable, unique), `formule` (slug de phase 1, nullable), `titre`, `etape` (1–11), `consultant_id` (nullable : une mission peut attendre son consultant), `date_debut`, `date_fin` (nullable, `date_fin >= date_debut`), `etat` (`en_cours` | `terminee` | `abandonnee`, défaut `en_cours`), `motif_cloture` (obligatoire si `abandonnee`), `cloturee_le`, `created_at`, `updated_at`. Le champ `visible_client` du cadrage attend la phase 4.

  **État d'une mission (décision du 8 décembre 2026, option recommandée).** Une mission peut être déclarée terminée ou abandonnée à n'importe quelle étape ; l'abandon exige un motif. Une mission close garde son étape, sort des compteurs du tableau de bord et des listes par défaut (un filtre permet de la retrouver), et ne peut plus changer d'étape tant qu'elle n'est pas rouverte. **[choix]** Le consultant peut clore ses propres missions ; seul l'administrateur peut rouvrir une mission.
- **notes_internes** : `id`, `auteur_id`, exactement une cible parmi `demande_id` | `institution_id` | `mission_id` (contrainte), `contenu` (1–5000 caractères), `created_at`, `updated_at`. Modifiable par son auteur seulement ; non supprimable.
- **journal_activite** : `id` (bigint croissant), `acteur_id` (nullable : action système ou commande d'amorçage), `entite`, `entite_id`, `action`, `details` jsonb, `created_at`. Écrit **uniquement** par des déclencheurs `security definer` ; aucun droit d'écriture, de modification ni de suppression pour personne.
- **demandes** (phase 1) — colonnes ajoutées : `assignee_a` (profil), `institution_id`, `mission_id`, `statut_le` (date du dernier changement de statut, pour la purge), `updated_at`. Les droits d'insertion du public restent strictement ceux de la phase 1.
- **tarifs**, **parametres_site**, **reseaux_sociaux** (phase 1) — droits d'écriture accordés à l'administrateur.

**Le journal ne contient pas de données personnelles** : uniquement des identifiants, statuts, étapes et noms de champs modifiés. Ainsi la purge d'une demande efface bien les données de la personne, sans toucher au journal. **[choix]**

Actions journalisées : création, changement de statut, assignation, conversion et suppression d'une demande ; création et modification d'une institution ou d'un contact ; création d'une mission, changement d'étape (avant → après), clôture (terminée ou abandonnée, avec le motif) et réouverture, changement de consultant, changement de dates ; création et modification d'une note (sans son contenu) ; invitation, changement de rôle, désactivation et réactivation d'un compte ; modification des tarifs, des coordonnées, des réseaux et de l'interrupteur d'affichage des tarifs.

### 6.4 Droits (RLS)

Fonctions d'aide `security definer`, `search_path = ''` : `est_admin()`, `est_equipe()` (admin ou consultant, **actifs**), `est_consultant_de_mission(mission_id)`.

| Table | Consultant actif | Administrateur actif |
|---|---|---|
| profils | lit les profils de l'équipe (nom, rôle) ; modifie son propre nom | tout, sauf suppression |
| demandes | lit et modifie (statut `en_qualification` ou `sans_suite`) celles qui lui sont assignées | tout, suppression seulement si `sans_suite` |
| institutions, contacts | lecture si liés à une de ses missions | tout |
| missions | lecture ; modification de `etape`, `titre`, dates sur les siennes tant qu'elles sont en cours ; clôture des siennes ; pas de réouverture, de changement de consultant ni de suppression | tout, sauf suppression |
| notes_internes | lecture et création sur ses demandes et missions et les institutions qui y sont liées ; modification de ses propres notes | lecture, création ; modification de ses propres notes |
| journal_activite | lecture des lignes concernant ses entités | lecture de tout |
| tarifs | aucun | tout |
| parametres_site, reseaux_sociaux | lecture (comme le public) | tout |

Compte désactivé, rôle `client` ou anonyme : rien de plus que le public de la phase 1.

**[choix] La conversion d'une demande en mission est réservée à l'administrateur**, car elle crée une institution et attribue une mission, deux gestes de tri que le cadrage confie à l'administrateur. Elle passe par une fonction SQL `convertir_demande(...)` (`security invoker`, donc soumise à la RLS) qui, en une seule transaction : crée l'institution ou rattache une institution existante, crée la mission à l'étape 2, passe la demande en `convertie` et y inscrit `institution_id` et `mission_id`. Le contact qui a fait la demande est proposé comme premier contact de l'institution (pré-rempli, modifiable).

**Purge.** L'administrateur voit un filtre « À purger » (sans suite depuis plus de 12 mois) et peut supprimer une demande sans suite après confirmation. Une demande convertie n'est jamais supprimable. **[choix]** La purge supprime aussi les notes internes rattachées à cette demande (elles peuvent citer la personne) : c'est la seule exception à la règle « notes non supprimables ». Le journal garde une ligne « suppression », sans donnée personnelle.

**Statuts d'une demande [choix].**
- `nouvelle` → `en_qualification` → `convertie` ou `sans_suite`.
- `sans_suite` → `en_qualification` est permis (réouverture) ; `statut_le` est alors remis à jour, ce qui relance le délai de 12 mois.
- Rien ne revient à `nouvelle`. `convertie` est définitif et ne s'obtient que par la fonction de conversion.
- Le consultant assigné peut passer une demande en `en_qualification` ou `sans_suite`, et rouvrir une demande sans suite. L'administrateur peut tout, sauf écrire `convertie` hors de la conversion.
- Ces transitions sont contrôlées par un déclencheur en base, pas seulement par l'interface.

**Qui voit la demande d'origine d'une mission [choix].** À la conversion, le consultant de la mission prend par défaut la valeur `assignee_a` de la demande (l'administrateur peut en choisir un autre). Ensuite, un consultant lit une demande s'il en est l'assigné **ou** s'il est le consultant de la mission qui en est issue. Si l'administrateur change le consultant d'une mission, l'accès à la demande d'origine suit la mission.

**Institution partagée entre plusieurs consultants [choix].** Si une institution a des missions confiées aux consultants A et B, A voit : la fiche de l'institution, ses contacts, les notes et lignes de journal qui portent sur l'institution ou ses contacts, et **ses** missions uniquement. Il ne voit ni les missions de B, ni leurs notes, ni leur journal.

### 6.5 Pages de l'espace (`/espace`)

Toutes en français, `noindex`, déjà exclues par `robots.txt`. Gabarit propre à l'espace (en-tête avec navigation, nom de la personne connectée, déconnexion), différent de celui du site public ; même charte.

| Page | Contenu | Rôles |
|---|---|---|
| Connexion, mot de passe oublié, choisir un mot de passe | formulaires | tous |
| Tableau de bord | nombre de demandes par statut ; missions **en cours** par étape, regroupées par les quatre phases ; nombre de missions terminées et abandonnées ; dernières demandes nouvelles (admin) ou assignées (consultant) | tous, chacun sur son périmètre |
| Demandes | liste filtrable (statut, assignée à, « à purger »), paginée | tous, chacun sur son périmètre |
| Fiche demande | détail ; changer le statut ; assigner (admin) ; convertir (admin) ; supprimer si sans suite (admin) ; notes ; journal | idem |
| Institutions | liste, fiche (coordonnées, contacts, missions, notes, journal) ; création et modification (admin) | consultant : seulement celles liées à ses missions |
| Missions | liste filtrable (état, étape, phase, consultant ; en cours par défaut) ; fiche : étape (avancer, reculer ou choisir), dates, consultant (admin), clore (terminée ou abandonnée avec motif), rouvrir (admin), notes, journal ; création d'une mission sans demande à l'étape 1 (admin) | idem |
| Utilisateurs | liste, inviter, renvoyer l'invitation, changer le rôle, désactiver ou réactiver | admin |
| Paramètres | coordonnées ; réseaux sociaux ; tarifs (formules et prestations) ; interrupteur « afficher les tarifs » | admin |
| Mon compte | nom, mot de passe | tous |

**Paramètres : ce que l'administrateur peut changer [choix].**
- Tarifs des cinq formules : montants minimum et maximum, unité, note, « hypothèse » oui ou non. Les cinq lignes de formules ne se créent ni ne se suppriment (elles correspondent aux formules du site).
- Tarifs des prestations : mêmes champs plus l'intitulé ; l'administrateur peut ajouter, supprimer et réordonner des prestations.
- Réseaux sociaux : ajouter, supprimer, réordonner ; modifier plateforme, URL (`https://` ou vide) et activation.
- Coordonnées : e-mail, téléphone, adresse.

Après un enregistrement dans Paramètres, le site public est mis à jour **immédiatement** (invalidation des étiquettes de cache `parametres-publics`, `reseaux-sociaux`, `tarifs-publics` posées en phase 1). Cela règle le point mineur 7 de la phase 1.

Pour chaque changement, l'interface demande une confirmation seulement quand le geste est irréversible (suppression d'une demande, désactivation d'un compte).

### 6.6 Sécurité

- La clé `service_role` est lue dans une variable **sans** préfixe `NEXT_PUBLIC_` (`SUPABASE_SERVICE_ROLE_KEY`), dans un seul module marqué `server-only`, utilisé seulement par les actions de gestion des comptes et par la commande d'amorçage, après vérification que l'appelant est administrateur actif.
- Cookies de session `httpOnly`, `secure` en production, `sameSite=lax`.
- Les messages d'erreur de connexion ne révèlent pas si une adresse existe.
- Aucune donnée de l'espace n'est mise en cache sur le serveur entre utilisateurs.

### 6.7 Tests

- **Base (Vitest + base locale)** : pour chaque table et chaque rôle (anonyme, administrateur, consultant A, consultant B, compte désactivé), ce qui est permis et ce qui est refusé. Points obligatoires : le consultant B ne lit rien des entités du consultant A ; personne ne peut écrire, modifier ou effacer le journal ; un compte désactivé ne lit plus rien ; il reste toujours un administrateur actif ; la conversion est atomique ; la purge n'efface que des demandes sans suite.
- **Unitaires** : schémas Zod des formulaires, calcul de la phase d'une étape, règles « à purger ».
- **Bout en bout (Playwright)** : invitation lue dans la boîte de test locale → choix du mot de passe → connexion ; consultant limité à son périmètre ; conversion d'une demande ; changement d'étape visible au journal ; mise à jour immédiate du site après modification des coordonnées ; axe et 360 px sur chaque page de l'espace ; un utilisateur non connecté est renvoyé vers la connexion.

### 6.8 Livraison en quatre lots

Chaque lot se termine par lint, build et tests au vert, puis un résumé.
1. Comptes : migration des profils et fonctions de droits, connexion, invitations, mot de passe, mon compte, utilisateurs, commande d'amorçage, gabarit de l'espace.
2. Demandes et tableau de bord : colonnes ajoutées, liste, fiche, statut, assignation, purge, journal des demandes.
3. Institutions, contacts, missions, notes, journal complet, conversion.
4. Paramètres : coordonnées, réseaux, tarifs, interrupteur, mise à jour immédiate du site.

## 7. Laissé au constructeur

- Structure exacte des fichiers et des composants, découpage des Server Actions.
- Présentation du tableau de bord (tableaux ou graphiques simples), dans la charte.
- Taille de page des listes (50 par défaut).
- Libellés des boutons et messages, à ranger dans `messages/fr.json` et à signaler dans `docs/textes-reformules.md` quand ils ne viennent pas du mémoire.
- Durées d'expiration des invitations et des sessions (valeurs par défaut de Supabase si raisonnables).

## 8. Mes choix à vérifier en lisant

1. Étapes, pôles et formules gardés dans le code et les textes, sans tables de référence (§ 6.1).
2. Comptes jamais supprimés, seulement désactivés (§ 6.2).
3. Pays par défaut « Cameroun » pour une institution (§ 6.3).
4. Journal sans données personnelles (§ 6.3).
5. Conversion réservée à l'administrateur ; un consultant peut seulement qualifier ou classer sans suite (§ 6.4).
6. Notes non supprimables, sauf quand la demande à laquelle elles sont rattachées est purgée (§ 6.3, § 6.4).
7. Transitions de statut d'une demande, dont la réouverture d'une demande sans suite (§ 6.4).
8. Le consultant d'une mission voit sa demande d'origine ; l'accès suit la mission (§ 6.4).
9. Sur une institution partagée, chaque consultant ne voit que ses propres missions (§ 6.4).
10. Ce que l'administrateur peut modifier dans les tarifs et les réseaux (§ 6.5).
11. Le consultant clôt ses missions, seul l'administrateur les rouvre (§ 6.3).
