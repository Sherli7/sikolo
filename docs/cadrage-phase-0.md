# SIKOLO Agence Conseil — Cadrage, phase 0

Statut : **validé le 8 décembre 2026**. Vous m'avez laissé trancher les questions ouvertes (« Fais des choix raisonnables ») : les décisions sont au § 8.
Source de référence : chapitre 6 du mémoire (`FINAL Memoire NTYAM Paule Shannie Chanelle.pdf`), « Application entrepreneuriale : conception du projet SIKOLO Agence Conseil ».

Convention de ce document : les citations entre « » sont reprises mot pour mot du mémoire. Tout ce qui est marqué **[ajout]**, **[reformulation]** ou **[omission]** s'écarte du mémoire et doit être validé.

---

## 1. Écarts relevés entre le prompt et le mémoire

| # | Point | Prompt | Mémoire | Conséquence proposée |
|---|---|---|---|---|
| 1 | Pagination | pp. 111–131 | Le chapitre 6 commence p. 112 et finit en haut de la p. 132 | Aucune |
| 2 | Méthode, niveau 1 | « qui décide, avec quels moyens techniques, humains et organisationnels » | ajoute « et sur la base de quels documents » | Reprendre la formule complète du mémoire |
| 3 | Méthode, niveau 3 | « ce que savent, utilisent et attendent les publics » | ajoute « et ce qu'ils pensent des réponses qu'ils obtiennent » | Reprendre la formule complète |
| 4 | Méthode, règle des sources | absente | « la règle qui sépare le fait observé, la déclaration, la prescription et la perception » | Chaque observation d'audit porte sa **nature** (une de ces quatre valeurs) |
| 5 | Première question d'audit | absente | « faire de l'inventaire des propriétaires et des accès (site, domaine, comptes) […] la première question du premier niveau » | Prévoir cet inventaire en tête de la grille du niveau 1 (phase 3) |
| 6 | Classement des recommandations | « dépendance à une décision de la direction » | « la part qui dépend d'une décision de l'organisation » ; « celles qui supposent un arbitrage de la direction » | Libellé du champ : « Dépend d'une décision de la direction » (oui/non) — à confirmer |
| 7 | Tarifs | « tableau 3 » | Le tableau 3 donne les prix **par prestation** ; les prix **des cinq formules** sont dans le texte du § 4.2 | Stocker les deux : prestations (tableau 3) et formules (§ 4.2) |
| 8 | Parcours client | onze étapes | onze étapes **regroupées en quatre phases** : avant-vente (1 à 5), engagement (6 et 7), réalisation (8 et 9), bilan et fidélisation (10 et 11) | Utiliser ces quatre phases dans le tableau de bord |
| 9 | Logotype | `docs/logo.*` | Image 20 du mémoire | **Aucun fichier logo dans le dossier** (voir question 1) |
| 10 | Emplacement du mémoire | `docs/memoire.pdf` | Le fichier est à la racine sous un autre nom | Je le laisse tel quel ; à déplacer si vous le souhaitez |

Contenus du mémoire que le prompt ne cite pas mais que le site peut reprendre mot pour mot : la **mission**, la **vision**, la **proposition de valeur**, le **principe du transfert de compétences** et le **contenu de chaque formule** (§ 1.1, 2.3 et 4.2).

---

## 2. Stack retenue

| Brique | Choix | Justification |
|---|---|---|
| Framework | **Next.js (App Router), version stable courante** + TypeScript strict | Pages publiques générées à l'avance (statiques, légères : le mémoire souligne les contraintes de connexion) et espace agence dynamique dans un seul projet ; Server Actions pour les formulaires sans exposer de clé |
| Styles | **Tailwind CSS** + **shadcn/ui** | Les composants sont copiés dans le projet (pas de dépendance opaque) et accessibles (Radix) ; les couleurs et typographies de la charte deviennent des variables de thème |
| Polices | Playfair Display + Montserrat via `next/font` (auto-hébergées) | Pas d'appel à Google Fonts depuis le navigateur du visiteur : plus rapide, plus respectueux de la vie privée |
| Base, authentification, fichiers | **Supabase** (PostgreSQL, Auth, Storage, RLS) | RLS au niveau de la base : la confidentialité ne dépend pas seulement du code de l'application. Migrations SQL versionnées dans `supabase/migrations` |
| Validation | **Zod** | Mêmes règles côté formulaire et côté serveur |
| i18n | **next-intl** ; tous les textes dans `messages/fr.json` ; français sans préfixe d'URL | Ajouter l'anglais revient plus tard à créer `messages/en.json` et à activer `/en`, sans réécrire les pages |
| PDF (phase 3) | **@react-pdf/renderer**, côté serveur | Fonctionne sur Vercel sans navigateur headless ; accepte les polices de la charte |
| Tests | **Vitest** (logique, schémas) + **Playwright** (parcours : formulaire, connexion, droits) | Les tests de droits vérifient la RLS avec de vrais comptes de test |
| Hébergement | **Vercel** + Supabase en **région européenne** (Paris ou Francfort) | Supabase n'a pas de région en Afrique ; l'Europe est la plus proche. Point juridique : voir la question 7 |

Je n'ai retenu aucune autre dépendance à ce stade.

---

## 3. Arborescence

```
Projet/                       (le dossier « sikolo » du prompt)
├─ docs/                      mémoire, logo, cadrage, décisions
├─ messages/fr.json           tous les textes de l'interface et du site
├─ public/                    logo (SVG/PNG), favicon, image de partage
├─ supabase/
│  ├─ migrations/             schéma, RLS, triggers (SQL versionné)
│  └─ seed.sql                pôles, étapes, formules, tarifs (hypothèses), comptes de test locaux
├─ src/
│  ├─ app/
│  │  ├─ (public)/            accueil, agence, poles, methode, formules, contact, mentions
│  │  ├─ espace/              espace agence (protégé)
│  │  ├─ sitemap.ts, robots.ts
│  ├─ components/ui/          shadcn/ui
│  ├─ components/site/        en-tête, pied de page, sections du site
│  ├─ components/espace/      tableaux, fiches, journal
│  ├─ lib/supabase/           clients navigateur / serveur / middleware
│  ├─ lib/validation/         schémas Zod
│  ├─ i18n/                   configuration next-intl
│  └─ middleware.ts           session + protection de /espace
├─ tests/                     unitaires et e2e
├─ .env.example
└─ README.md
```

---

## 4. Rôles

| Rôle | Phase | Droits |
|---|---|---|
| Visiteur (anonyme) | 1 | Lit le site ; **soumet** une demande de diagnostic ; ne lit rien en base hors contenus publics |
| Administrateur | 2 | Tout : demandes, institutions, missions, utilisateurs, paramètres, tarifs |
| Consultant | 2 | Les missions qui lui sont assignées et les demandes associées (périmètre exact : question 4) ; pas d'accès aux paramètres, aux tarifs ni aux utilisateurs |
| Client (institution) | 4 | Lecture seule de ses missions, rapports et plan d'action, sur les éléments marqués « visibles par le client » |

Pas d'inscription libre : l'administrateur invite les comptes.

---

## 5. Schéma de base de données

### 5.1 Référentiels et paramètres (phase 1)

- **poles** : `id`, `numero` (1–5), `slug`, `libelle`, `description`, `ordre`. Libellés repris du § 2.3.
- **etapes_parcours** : `numero` (1–11), `libelle`, `phase` (`avant_vente` | `engagement` | `realisation` | `bilan_fidelisation`). Données de référence non modifiables.
- **formules** : `id`, `slug`, `libelle`, `contenu` (texte du § 4.2), `sur_devis`, `ordre`, `publiee`. **Sans aucun prix.**
- **tarifs** *(table séparée, non lisible par le public)* : `id`, `formule_id` ou `prestation`, `montant_min`, `montant_max`, `unite` (`forfait` | `jour` | `session` | `mois`), `devise` (`XAF`), `est_hypothese` (vrai par défaut), `note`.
  *Pourquoi séparée :* la clé publique Supabase est visible dans le navigateur. Si les prix étaient dans `formules`, que le site lit, n'importe qui pourrait les interroger directement, même sans qu'ils soient affichés. Séparer les tables garantit qu'ils restent privés.
- **parametres_site** (une seule ligne) : `email_contact`, `telephone`, `adresse`, `afficher_tarifs` (faux), `updated_at`.
- **reseaux_sociaux** : `id`, `plateforme`, `url`, `ordre`, `actif`. Masqués si vides ou inactifs.

### 5.2 Demandes (phase 1)

- **demandes** : `id`, `institution`, `nom`, `fonction`, `email`, `telephone`, `besoin`, `pole_id` (nullable), `consentement` (booléen + `consentement_le`) **[ajout, question 6]**, `statut`, `assignee_a` (profil, nullable), `institution_id` (nullable, renseigné à la qualification), `mission_id` (nullable), `created_at`.
  `statut` proposé **[ajout, question 3]** : `nouvelle` → `en_qualification` → `convertie` | `sans_suite`.

### 5.3 Espace agence (phase 2)

- **profils** : `id` (= `auth.users.id`), `nom`, `role` (`admin` | `consultant` | `client`), `institution_id` (clients seulement, phase 4), `actif`.
- **institutions** : `id`, `nom`, `sigle`, `type` (`universite` | `institut` | `grande_ecole` | `centre_recherche` | `autre`), `ville`, `pays`, `site_web`, `created_at`.
- **contacts_institution** : `id`, `institution_id`, `nom`, `fonction`, `email`, `telephone`, `est_decideur`. *Raison :* le cadrage fixe « l'interlocuteur qui décide ».
- **missions** : `id`, `institution_id`, `demande_id` (nullable), `formule_id` (nullable), `titre`, `etape` (1–11), `consultant_id`, `date_debut`, `date_fin`, `visible_client` (phase 4), `created_at`, `updated_at`.
- **notes_internes** : `id`, `auteur_id`, `demande_id` | `institution_id` | `mission_id` (une seule des trois, contrainte CHECK), `contenu`, `created_at`. Jamais visibles par un client.
- **journal_activite** : `id`, `acteur_id`, `entite` (`demande` | `institution` | `mission` | …), `entite_id`, `action` (`creation`, `changement_etape`, `assignation`, `note`, …), `details` (jsonb : avant/après), `created_at`. **Écrit uniquement par des triggers** ; ni modification ni suppression possibles, y compris par l'administrateur.

### 5.4 Audit (phase 3)

- **criteres_audit** (modèles de grille) : `id`, `niveau` (1 conditions | 2 émis | 3 reçu), `libelle`, `aide`, `ordre`, `actif`.
- **observations** : `id`, `mission_id`, `niveau`, `critere_id` (nullable), `observe_le` (date), `nature` (`fait_observe` | `declaration` | `prescription` | `perception`), `support` (site, Facebook, WhatsApp, document…), `constat`, `auteur_id`, `created_at`.
- **pieces_jointes** : `id`, `observation_id`, `chemin_stockage` (bucket **privé**), `legende`, `capture_le`.
- **recommandations** : `id`, `mission_id`, `intitule`, `description`, `effet_attendu` (faible | moyen | fort), `effort` (faible | moyen | fort), `depend_direction` (booléen), `ordre`. Lien n–n avec `observations` (le constat qui la fonde).
- **actions** (plan d'action) : `id`, `recommandation_id`, `intitule`, `responsable` (personne côté institution, texte), `echeance`, `indicateur`, `statut`.
- **rapports** : `id`, `mission_id`, `version`, `chemin_stockage`, `genere_par`, `genere_le`.

### 5.5 Politiques RLS (toutes les tables, sans exception)

Fonctions d'aide (`security definer`, lecture du rôle dans `profils`) : `est_admin()`, `est_equipe()` (admin ou consultant), `a_acces_mission(mission_id)`.

| Table | Anonyme | Consultant | Admin |
|---|---|---|---|
| poles, etapes_parcours | lecture | lecture | lecture (+ écriture poles) |
| formules | lecture si `publiee` | lecture | tout |
| tarifs | **aucun** | aucun | tout |
| parametres_site, reseaux_sociaux | lecture | lecture | tout |
| demandes | **insertion seule**, statut forcé à `nouvelle`, sans assignation ; aucune lecture | lecture/modification si assignée à lui (périmètre : question 4) | tout |
| institutions, contacts | aucun | lecture si lié à une de ses missions | tout |
| missions | aucun | lecture/modification si `consultant_id = lui` ; pas de suppression | tout |
| notes_internes | aucun | lecture/création sur ses entités ; modification de ses propres notes seulement | tout |
| journal_activite | aucun | lecture sur ses entités ; **aucune écriture directe** | lecture ; aucune écriture directe |
| observations, pièces, recommandations, actions, rapports | aucun | tout sur ses missions | tout |
| bucket Storage `audit` | aucun | chemins de ses missions | tout |

Phase 4 : ajout de politiques de lecture pour le rôle `client`, limitées à `institution_id = la sienne` et `visible_client = vrai`. Notes internes et journal restent exclus.

Formulaire public : enregistrement par une Server Action (validation Zod, champ piège anti-robots, contrôle du délai de saisie) qui utilise la clé publique. **La clé `service_role` n'est jamais utilisée pour ce formulaire** : la RLS s'applique.

---

## 6. Pages

### Site public (phase 1)

| Page | Contenu issu du mémoire |
|---|---|
| `/` Accueil | Slogan, signature, quatre verbes, aperçu des cinq pôles, appel « Demander un diagnostic » |
| `/agence` | Présentation (§ 1.1), mission, vision, six valeurs, transfert de compétences, explication du nom (§ 1.2) — **sans** la mention « sens à confirmer » (question 2) |
| `/poles` | Les cinq pôles, une ancre par pôle (§ 2.3) |
| `/methode` | Trois niveaux, cinq temps, règle de classement des recommandations (§ 2.4) |
| `/formules` | Cinq formules et leur contenu ; « Une proposition personnalisée reste possible. » ; prix masqués tant que `afficher_tarifs` est faux |
| `/contact` | Formulaire « Demander un diagnostic », accusé de réception à l'écran, coordonnées et réseaux s'ils sont renseignés |
| `/mentions-legales`, `/confidentialite` | **[ajout, question 6]** |
| `sitemap.xml`, `robots.txt`, page 404 | métadonnées et Open Graph par page |

### Espace agence `/espace` (phase 2, connexion obligatoire)

Connexion · Tableau de bord (demandes par statut, missions par étape et par phase) · Demandes (liste filtrable, fiche, assignation, conversion en mission) · Institutions (liste, fiche, contacts, missions) · Missions (liste, fiche : étape du parcours, consultant, notes, journal) · **Admin seulement** : Utilisateurs (invitations, rôles), Paramètres (coordonnées, réseaux, formules, tarifs, interrupteur « afficher les tarifs »).

Phase 3, ajouts dans la fiche mission : Audit (trois grilles), Recommandations, Plan d'action, Rapport PDF.

---

## 7. Questions

Par ordre d'importance :

1. **Logo.** Il n'y a aucun fichier de logo dans le dossier. Pouvez-vous fournir le fichier source (SVG de préférence, sinon un PNG haute définition sur fond transparent) ? Sans lui, j'utiliserai une version texte provisoire (« SIKOLO » en Playfair Display), à remplacer.
2. **Textes du site.** Le mémoire fournit la matière des pages Agence, Pôles, Méthode et Formules. L'accueil et le contact demandent quelques phrases de liaison que je rédigerais, chacune signalée comme reformulation. Faut-il aussi :
   (a) retirer du site les précautions propres au mémoire (« sens à confirmer », « hypothèse d'offre » pour le pôle IA, vérification juridique du nom) ? Je propose de les retirer : elles relèvent du mémoire, pas de la communication de l'agence ;
   (b) ne jamais citer l'Université de Bertoua ni « UBe Numérique 360 » ? Je propose de ne pas les citer : aucun accord de l'Université, et le mémoire interdit de « rien publier sans accord ».
3. **Demandes ↔ parcours.** Je propose ces statuts pour les demandes : nouvelle, en qualification, convertie, sans suite. Une demande convertie crée une mission qui démarre à l'**étape 2 (Prise de contact)**. Une mission créée par l'agence sans demande démarre à l'étape 1 (Prospection). Une mission peut-elle revenir à une étape antérieure, ou seulement avancer ?
4. **Périmètre d'un consultant.** Voit-il **toutes** les demandes (pour les qualifier) ou seulement celles qui lui sont assignées ? Je propose : seulement les siennes ; l'administrateur trie et assigne. Le mémoire décrit une structure à une fondatrice : combien de consultants prévoyez-vous ?
5. **Une mission, un consultant ?** Le prompt dit « assignation à un consultant ». Je pars sur un seul consultant responsable par mission. Faut-il pouvoir en associer plusieurs ?
6. **Données personnelles du formulaire.** Je propose d'ajouter une case de consentement obligatoire et des pages « Mentions légales » et « Politique de confidentialité », dont vous fournirez le texte (éditeur, hébergeur, durée de conservation des demandes). Le Cameroun dispose d'une loi récente sur les données personnelles (loi n° 2024/017, à faire vérifier par un juriste). Est-ce validé ? Et quelle durée de conservation pour une demande sans suite ?
7. **Hébergement des données.** Les données (dont, en phase 3, les constats d'audit sur les institutions clientes) seraient stockées chez Supabase en Europe. Est-ce acceptable pour vous, et pour de futurs clients publics ?
8. **Notification.** Faut-il prévenir l'agence par e-mail à chaque nouvelle demande ? Le prompt ne prévoit que l'accusé à l'écran. Un e-mail demande un service d'envoi (Resend ou équivalent) et un domaine vérifié. Je propose : pas d'e-mail en phase 1.
9. **Comptes et domaine.** C'est à vous de créer les comptes Supabase et Vercel et de choisir le nom de domaine ; je ne crée aucun compte. En attendant, je peux tout développer et tester en local avec Supabase CLI (Docker requis). Docker est-il installé sur votre poste, ou préférez-vous créer tout de suite un projet Supabase de développement ?
10. **Coordonnées.** Le mémoire ne donne ni e-mail, ni téléphone, ni adresse de l'agence. Je les rends configurables et masquées si elles sont vides, comme les réseaux sociaux. Est-ce validé ?

Phase 3 (pas bloquant maintenant) : le contenu des grilles d'audit. Le mémoire donne les questions de chaque niveau, pas une liste de critères. Je proposerai une grille initiale tirée du § 2.4, à valider le moment venu.

---

## 8. Décisions (8 décembre 2026)

Vous m'avez délégué les questions du § 7. Voici mes choix, modifiables à tout moment.

1. **Logo.** Version provisoire extraite de l'image 20 du mémoire : `docs/logo-provisoire.png` (PNG, 516 × 518 px). Elle convient pour le site, pas pour l'impression. À remplacer par le fichier source vectoriel dès qu'il est disponible. Le logo est rond : l'en-tête utilisera le cercle seul, en petit, à côté du nom composé en Playfair Display.
2. **Textes du site.**
   (a) Les précautions propres au mémoire ne figurent pas sur le site : « sens à confirmer », « hypothèse d'offre », vérification juridique du nom, statut d'hypothèse des chiffres.
   (b) Le site ne cite ni l'Université de Bertoua, ni « UBe Numérique 360 », ni le mémoire.
   Les phrases de liaison que je rédige sont listées dans `docs/textes-reformules.md`, pour relecture.
3. **Demandes et parcours.** Quatre statuts de demande : nouvelle, en qualification, convertie, sans suite. La conversion crée une institution (ou la rattache à une institution existante) et une mission à l'étape 2. Une mission créée sans demande démarre à l'étape 1. Une mission peut changer d'étape **dans les deux sens**, car une proposition peut être refaite ou un contrat renégocié. Chaque changement est inscrit au journal avec l'étape d'avant et celle d'après.
4. **Périmètre d'un consultant.** Il ne voit que les demandes et les missions qui lui sont assignées. L'administrateur reçoit, trie et assigne. Rien dans le schéma ne limite le nombre de consultants.
5. **Un seul consultant responsable par mission.** Une table d'association pourra être ajoutée plus tard sans casser l'existant.
6. **Données personnelles.**
   - Case de consentement obligatoire sur le formulaire.
   - Pages « Mentions légales » et « Politique de confidentialité » créées avec des champs à compléter, clairement marqués (raison sociale, responsable de publication, hébergeur).
   - Durée de conservation affichée : **12 mois** pour une demande sans suite. Suppression **automatique** chaque nuit, notes comprises (décision du 28 décembre 2026, qui remplace la purge seulement manuelle prévue au départ). L'administrateur peut toujours supprimer une demande sans suite plus tôt.
7. **Hébergement.** Supabase en région **Paris (eu-west-3)**, Vercel pour l'application. À reconsidérer si un client public exige un hébergement au Cameroun.
8. **Notification.** Pas d'e-mail en phase 1. Les nouvelles demandes apparaissent dans l'espace agence (phase 2). À rouvrir quand un domaine sera choisi.
9. **Environnement de développement.** Docker Desktop est installé mais n'est pas lancé. Je développe avec Supabase en local (Supabase CLI via `npx`, sans installation globale), ce qui demande de démarrer Docker Desktop. Les comptes Supabase et Vercel en ligne et le nom de domaine restent à créer par vous, au moment du déploiement.
10. **Coordonnées de l'agence.** Configurables depuis l'administration, et masquées tant qu'elles sont vides. Avant la phase 2, elles se règlent dans le fichier `supabase/seed.sql`.

Autres choix techniques :
- gestionnaire de paquets **npm** (déjà installé) ;
- dépôt Git local sur la branche `main`, sans dépôt distant tant que vous n'en avez pas désigné un ;
- le fichier du mémoire reste à la racine, mais il est **exclu du dépôt Git** (fichier volumineux, document personnel).
