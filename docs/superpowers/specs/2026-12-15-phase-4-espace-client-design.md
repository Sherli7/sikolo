# Phase 4 — Espace client : conception

Date : 15 décembre 2026. Statut : à valider (questions du relecteur tranchées le 15 décembre).

Sources : prompt du projet ; `docs/cadrage-phase-0.md` (§ 4 rôles, § 5.5 droits : « Phase 4 : ajout de politiques de lecture pour le rôle `client`, limitées à `institution_id = la sienne` et `visible_client = vrai`. Notes internes et journal restent exclus. ») ; conception des phases 2 et 3 ; échanges du 15 décembre.

## 1. Intention

Une institution cliente de SIKOLO dispose d'un espace en ligne pour **suivre l'avancement de son plan d'action** et **télécharger ses rapports d'audit** (réponse de la commanditaire, 15 décembre). Aujourd'hui, elle reçoit le rapport par e-mail et ne voit plus rien ensuite. L'espace lui montre où en sont les actions que l'audit a fixées, et lui donne toujours accès aux versions du rapport qui lui ont été remises.

C'est une vitrine de suivi, en lecture seule : **seule l'agence met à jour l'avancement** (choix A, 15 décembre). Le client lit, il ne saisit rien.

**La mission reste « en cours » pendant tout le suivi** (choix A, 15 décembre) : elle n'est close qu'à la fin de l'accompagnement (étapes 10 et 11, bilan et fidélisation). La règle de la phase 3 ne change pas : une mission close fige tout l'audit, statut des actions compris.

**Le client découvre son plan avec le rapport** (choix A, 15 décembre) : le plan d'action n'apparaît dans son espace qu'à partir de la première version mise à disposition ; ensuite, il est suivi en direct.

## 2. Objectifs, non-objectifs, anti-objectifs

**Objectifs**
- Des comptes « client » rattachés à une institution, invités par l'administratrice.
- Pour chaque mission, une case « Visible par le client » (décochée par défaut), gérée par l'équipe.
- Pour chaque version finale du rapport, un geste explicite « Mettre à disposition du client », réversible (choix A, 15 décembre).
- Un espace client qui montre, pour chaque mission visible de son institution : le plan d'action avec l'avancement de chaque action, et les versions mises à disposition, téléchargeables en PDF.

**Non-objectifs (phase 4)**
- Toute saisie par le client : statut, commentaire, pièce, message (choix A ; un passage au choix B reste possible plus tard sans rien défaire).
- Les constats, captures, notes internes, journal, rédaction en cours et aperçu « PROJET » : jamais montrés au client.
- Les notifications par e-mail (nouvelle version disponible, action en retard).
- L'espace client en anglais (les textes passent par `messages/fr.json`).
- La modification, par le client, de son nom ou de son institution.

**Anti-objectifs (échec même si « ça marche »)**
- Un client qui lit, **par n'importe quel moyen** (pages, ou appel direct à la base avec la clé publique visible dans le navigateur), une donnée hors de son périmètre : une autre institution, une mission non visible, une version non mise à disposition, un brouillon de recommandation, un constat, une capture, une note, le journal.
- Un client qui atteint une page de l'espace de l'équipe (`/espace/...` hors de son espace), ou qui modifie quoi que ce soit en base.
- Une version mise à disposition qui ne se télécharge pas à l'identique de ce qui a été généré.
- Un espace client qui présente l'institution comme défaillante (ton « expert posé », règle de la phase 2) : on montre un avancement, pas un réquisitoire.

## 3. Contraintes

- Les règles du projet : petites étapes ; lint, build et tests verts après chacune ; commits atomiques en français ; RLS sur toutes les tables ; accès minimal par rôle ; aucun secret versionné ; accessibilité WCAG 2.1 AA, 360 px de large.
- La clé `service_role` reste confinée à `src/lib/supabase/admin.ts` et ne sert qu'à l'**invitation** et à la **(dés)activation** des comptes, comme en phase 2. Toutes les lectures du client passent par sa propre session.
- Textes dans `messages/fr.json`, sans « mémoire », « hypothèse », « à confirmer », Bertoua ni UBe.
- Une version finale reste figée (règle de la phase 3) : la mise à disposition ne modifie pas la ligne `rapports`.

## 4. Approches envisagées

Comment le client lit-il ses données, sachant que la clé publique Supabase est dans le navigateur ?

- **A. Politiques RLS de lecture pour le rôle client sur les tables existantes.** Simple, dans la lettre du cadrage. Mais la RLS filtre des lignes, pas des colonnes, et les droits par colonne valent pour tout le rôle `authenticated` : le client pourrait lire directement la description complète d'une recommandation encore en brouillon, ses fondements et ses liens vers les constats.
- **B. Fonctions de lecture dédiées (retenue, 15 décembre).** Le client n'a **aucune** politique sur les tables de l'audit. Des fonctions `security definer` lui renvoient exactement les champs que montrent ses pages, après avoir vérifié son rôle, son institution, la visibilité de la mission et la mise à disposition. Le téléchargement passe par une politique de lecture sur le bucket `rapports`, limitée aux versions mises à disposition. Accès minimal par construction.
- C. Lecture côté serveur avec la clé `service_role` et filtrage dans le code : écartée (règle du projet, et une erreur de filtrage exposerait tout).

## 5. Ce qui a été décidé

### 5.1 Comptes client

- `profils` gagne `institution_id` (nullable, référence `institutions`). Contrainte : `institution_id` est renseigné **si et seulement si** `role = 'client'`.
- L'administratrice invite un compte client depuis la page **Utilisateurs** existante : rôle « Client », institution choisie dans la liste (obligatoire pour ce rôle). Plusieurs comptes par institution sont possibles.
- Désactivation et réactivation : le mécanisme existant s'applique tel quel.
- Un compte client n'est jamais rattaché à une autre institution après coup (choix de Claude : on désactive et on réinvite ; évite qu'un compte « emporte » l'accès d'une institution à l'autre).
- Les fonctions `est_admin()` et `est_equipe()` restent fausses pour un client : aucune politique existante ne s'ouvre à lui.

### 5.2 Visibilité, côté équipe

- `missions.visible_client` (booléen, faux par défaut). Modifiable par l'admin et par le consultant de la mission, **y compris sur une mission close** (l'agence remet souvent le rapport final à la clôture ; choix de Claude). Inscrit au journal de la mission.
- Fiche mission, onglet Suivi : une case « Visible par le client » avec une phrase qui dit ce que le client verra.
- **Mise à disposition d'une version** : table `rapports_client` (`rapport_id` clé primaire, `mission_id` recopié, `mis_a_disposition_par` forcé à l'utilisateur, `mis_a_disposition_le`). Une ligne = la version est disponible ; supprimer la ligne = la retirer. Ajout et retrait par l'admin ou le consultant de la mission, y compris mission close, inscrits au journal. Table séparée pour que `rapports` reste figée (choix de Claude).
- Onglet Rapport, carte de chaque version : bouton « Mettre à disposition du client » / « Retirer de l'espace client », avec confirmation pour le retrait. La carte indique « Disponible pour le client depuis le … ».
- Si la mission n'est pas visible, l'onglet Rapport le signale près du bouton : la version mise à disposition n'apparaîtra qu'une fois la mission visible.

### 5.3 Lecture, côté client (approche B)

Trois fonctions, `security definer`, `search_path = ''`, `stable`, exécutables par `authenticated` seulement. Chacune vérifie d'abord que l'appelant est un profil **actif** de rôle `client` ; sinon elle ne renvoie rien.

- `client_missions()` : missions visibles de son institution — id, titre, état (en cours / terminée / abandonnée), date de début, date de fin, date de clôture, nombre de versions disponibles et, seulement si au moins une version est disponible, nombre d'actions par statut et nombre d'actions en retard (zéro en retard sur une mission close).
- `client_plan(mission_id)` : pour une mission visible de son institution **ayant au moins une version mise à disposition** (sinon rien), les recommandations (intitulé, groupe « le service peut conduire seul » / « décision de la direction », ordre du classement) et leurs actions (intitulé, responsable, échéance, indicateur, statut). Pas de description, d'effet, d'effort, ni de lien vers les constats.
- `client_rapports(mission_id)` : versions mises à disposition (id, numéro, date de génération, taille, date de mise à disposition, chemin de stockage pour la signature).

Stockage : politique `select` sur `storage.objects` du bucket `rapports` pour un client, limitée aux chemins d'une version mise à disposition d'une mission visible de son institution. Le serveur signe l'URL avec la session du client (URL de courte durée, comme ailleurs).

Aucune politique sur les tables pour le rôle client ; aucune écriture.

### 5.4 Pages du client

- Après connexion, un client arrive sur **`/espace/client`** ; l'équipe garde `/espace`. Toute page de l'équipe renvoie un client vers son espace, et inversement (la vérification se fait dans chaque page, comme aujourd'hui).
- **`/espace/client`** : nom de l'institution, puis une carte par mission visible — titre, période, état, avancement (« 3 actions faites sur 8 », « 1 en retard »), nombre de rapports disponibles. Message clair s'il n'y a encore rien.
- **`/espace/client/missions/[id]`** : 
  - les rapports disponibles, du plus récent au plus ancien, chacun avec « Télécharger la version N (PDF) », la date et la taille ;
  - le plan d'action, groupé par recommandation dans l'ordre du classement, avec le statut de chaque action et la mention « En retard » (même règle qu'en phase 3 : échéance passée, action ni faite ni abandonnée) ;
  - tant qu'aucune version n'est mise à disposition : « Le plan d'action sera disponible avec le rapport. » à la place du plan ;
  - sur une mission close : le plan tel qu'il était à la clôture, avec « Suivi terminé le … », et **aucune** mention « En retard ».
  - Mission inexistante, non visible ou d'une autre institution : la même page « introuvable ».
- **Mon compte** : changer son mot de passe ; se déconnecter. Même mécanisme que l'équipe.
- Même charte et même gabarit que l'espace de l'équipe, navigation réduite (Mes missions, Mon compte, Déconnexion).

### 5.5 Ce que le client ne voit jamais

Constats, captures, notes internes, journal, textes en rédaction, aperçu « PROJET », versions non mises à disposition, consultant assigné et autres comptes, missions non visibles, autres institutions, demandes de diagnostic.

## 6. Découpage proposé

- **Lot 1 — Comptes et visibilité (côté équipe).** Migration (`profils.institution_id`, `missions.visible_client`, `rapports_client`, journal), invitation d'un client, case « Visible par le client », mise à disposition des versions. Tests base de données et e2e.
- **Lot 2 — Espace du client.** Fonctions de lecture, politique de stockage, routage après connexion, pages client, téléchargement. Tests base de données (dont : tout ce que le client **ne doit pas** lire, y compris par appel direct), e2e, accessibilité.

## 7. Laissé au constructeur

Noms des fichiers et des composants, mise en page fine des cartes, libellés exacts (à reporter dans `docs/textes-reformules.md` comme textes rédigés par nous, à valider par la commanditaire).
