# Phase 2 : décisions prises pendant la construction

Décisions prises en cours de route quand ni la conception ni le plan ne tranchaient, avec ce que chacune coûte si elle est mauvaise. Les points marqués « à décider » attendent votre avis.

## Décisions

- **Préparation** : branche phase-2-espace-agence dans le dépôt, sans worktree — même choix qu'en phase 1, main reste intacte — coût si faux : nul.
- **Tâche 1** : tests DB à 60 s (hooks) / 30 s (tests) dans vitest.db.config.mts — le poste fait tourner d'autres conteneurs, la création de comptes dépassait 10 s — coût si faux : nul.
- **Tâche 1** : garde « dernier admin » en déclencheur après instruction (tables de transition) plutôt qu'avant ligne — robuste aux mises à jour de plusieurs lignes — coût si faux : nul.
- **Tâche 1** : test « admin rétrogradé » vérifie 0 ligne modifiée (la RLS filtre sans erreur) au lieu d'attendre une erreur — coût si faux : nul.
- **Tâche 2** : await io() dans clientServeur() — Supabase lit Date.now() et Next 16 refusait ce rendu au pré-rendu (erreur serveur relevée par l'e2e) — coût si faux : nul.
- **Tâche 2** : cookie de session Secure seulement si NEXT_PUBLIC_SITE_URL est en https — tests en http://localhost — coût si faux : en ligne le site est en https, donc Secure.
- **Tâche 2** : e2e à 2 navigateurs, 60 s par test, 15 s par attente ; limites d'auth Supabase locales relevées (email_sent 200, sign_in 1000, verifications 1000) — échecs par saturation du poste et par limite de 30 connexions/5 min — coût si faux : nul (local seulement).
- **Tâche 2** : tests e2e/espace réutilisent creerMembre de tests/db/comptes.ts (pas de copie) ; nettoyage des comptes en globalSetup/globalTeardown — les tests tournent en parallèle — coût si faux : nul.
- **Tâche 2** : lien « Mon compte » retiré de la navigation jusqu'à la tâche 3 — la page n'existe pas encore — coût si faux : nul.
- **Tâche 3** : inviterMembre vérifie d'abord les profils (ilike email) — Supabase renvoie l'invitation à un compte non activé au lieu de refuser, ce qui faisait supprimer le compte existant ; test unitaire RED→GREEN — coût si faux : nul.
- **Tâche 3** : commande d'amorçage lancée par tsx (devDependency) — node --experimental-strip-types ne résout pas l'alias @/ — coût si faux : nul.
- **Tâche 3** : inviterMembre reçoit toujours le client service_role en paramètre (pas de server-only dans comptes.ts) — la commande d'amorçage l'utilise hors de Next — coût si faux : nul.
- **Tâche 3** : « invitation en attente » = compte Auth jamais connecté (listUsers) ; bouton « Renvoyer » seulement dans ce cas — coût si faux : esthétique.
- **Tâche 3** : un administrateur voit aussi les boutons sur sa propre ligne ; la base refuse et le message soi_meme s'affiche — c'est le comportement testé par le plan — coût si faux : esthétique.
- **Tâche 4** : migrations appliquées par « supabase migration up --local » plutôt que db reset — garde le compte admin local de l'utilisatrice ; le reset complet reste fait avant la revue finale — coût si faux : nul.
- **Tâche 4** : journal « creation » à l'insertion d'une demande (acteur nul pour le public) — la conception liste la création parmi les actions journalisées — coût si faux : nul.
- **Tâche 5** : dates de l'espace affichées à l'heure de Douala (Africa/Douala, UTC+1) — agence au Cameroun — coût si faux : esthétique.
- **Tâche 5** : une fiche hors périmètre ou inexistante affiche la même page « Introuvable » de l'espace (not-found du groupe membre) — ne révèle pas l'existence de la fiche — coût si faux : nul.
- **Tâche 5** : « dernières demandes » du tableau de bord = 10 dernières « nouvelles » pour l'admin, 10 dernières visibles pour le consultant — conception § tableau de bord — coût si faux : esthétique.
- **Tâche 5** : on peut assigner une demande à tout membre actif (administrateurs compris) ; le choix « Personne » retire l'assignation — la conception ne restreint pas aux consultants — coût si faux : esthétique.
- **Tâche 5** : journal sans acteur = « Formulaire du site » pour la création d'une demande, « Système » sinon — coût si faux : esthétique.
- **Tâche 5** : le nettoyage e2e retire aussi les demandes test-demande-% — sinon la base locale se remplit à chaque passage — coût si faux : nul.
- **Tâche 6** : une demande convertie se lit par sa mission seulement (l'assignation d'avant ne donne plus accès) — conception « l'accès suit la mission » et test « réassignation : A ne lit plus la demande d'origine » — coût si faux : un consultant perd la lecture d'une demande qu'il a qualifiée puis vu partir à un autre.
- **Tâche 6** : convertir une demande sans suite → transition_interdite (et non deja_convertie, réservé à une demande déjà convertie) ; convertir_demande vérifie est_admin → reserve_admin — messages exacts — coût si faux : nul.
- **Tâche 6** : une mission avec demande_id ne se crée que par la conversion (déclencheur, sikolo.conversion) ; institution_id et demande_id d'une mission ne changent jamais — sinon une demande pourrait avoir une mission sans être « convertie » — coût si faux : nul.
- **Tâche 6** : terminée ↔ abandonnée directement refusé (mission_close) : rouvrir d'abord — coût si faux : un clic de plus pour l'admin.
- **Tâche 6** : le journal d'une modification d'institution, de contact ou de mission ne garde que les noms des champs modifiés ; la clôture garde le motif (conception) — coût si faux : nul.
- **Tâche 6** : libellés des phases gardés en minuscules dans fr.json (mot pour mot) ; l'interface met la majuscule à l'affichage — coût si faux : esthétique.
- **Tâche 6** : fabriques de test partagées (tests/db/fabriques.ts) ; le nettoyage e2e retire aussi missions et institutions « Test Institut… » — coût si faux : nul.
- **Tâche 7** : bouton principal assombri au survol au lieu d'éclairci (hover:bg-primary/80 donnait un contraste < 4,5:1, relevé par axe) — corrige aussi le site public — coût si faux : esthétique.
- **Tâche 7** : ChampTexte et ResumeErreurs acceptent un préfixe d'identifiants (plusieurs formulaires sur la fiche institution) — coût si faux : nul.
- **Tâche 7** : un contact peut n'avoir ni e-mail ni téléphone (seul le nom est exigé) ; les décideurs s'affichent en premier — coût si faux : esthétique.
- **Tâche 7** : les vérifications axe des tests e2e affichent l'élément fautif (identifiant de règle + sélecteur) — coût si faux : nul.
- **Tâche 8** : un double envoi de « Convertir » mène à la mission déjà créée (l'action rattrape deja_convertie et redirige) au lieu d'afficher une erreur — la base garantit déjà une seule mission — coût si faux : nul.
- **Tâche 8** : titre proposé à la conversion = libellé du pôle demandé, sinon nom de l'institution ; contact = la personne de la demande, coché par défaut ; institution existante proposée si un nom identique (sans casse) existe — conception — coût si faux : une saisie de plus.
- **Tâche 8** : liste des missions triée par dernière modification ; filtre « étape » prioritaire sur « phase » s'ils sont donnés ensemble — coût si faux : esthétique.
- **Tâche 8** : dates et clôture modifiables par le consultant de la mission ; consultant et réouverture par l'administration seulement (garde-fous en base) — conception — coût si faux : nul.
- **Tâche 8** : une mission terminée garde un motif facultatif ; abandonnée l'exige — conception — coût si faux : nul.
- **Tâche 9** : journal_activite.entite_id devient facultatif — les paramètres du site forment une seule ligne sans identifiant propre — coût si faux : nul.
- **Tâche 9** : le test e2e des paramètres tourne dans un projet Playwright à part, après les autres (dependencies) — il change des réglages partagés (tarifs affichés) que le test du site vérifie masqués ; il remet l'état initial en fin de test — coût si faux : nul.
- **Tâche 9** : enregistrer l'affichage met à jour les étiquettes tarifs-publics et parametres-publics ; les prestations (grille interne) restent non publiques — coût si faux : nul.
- **Tâche 9** : les montants acceptent les espaces (« 250 000 ») ; deux montants vides = seule la note s'affiche (ex. « Sur devis ») — coût si faux : nul.
- **Tâche 9** : textes de Paramètres reformulés pour respecter la garde de phase 1 (ni « mémoire », ni « hypothèse », ni « à confirmer » dans fr.json) — coût si faux : nul.
- **Tâche 9** : le journal de la portée admin (comptes, paramètres) s'affiche en bas de la page Paramètres — coût si faux : esthétique.
- **Tâche 10** : les fiches introuvables ou hors périmètre rendent directement la page « Introuvable » (statut HTTP 200) au lieu de notFound() — notFound() dupliquait le gabarit (deux main#contenu, dont un caché) et cassait le lien d'évitement — coût si faux : un outil de supervision ne voit pas de 404 sur ces adresses internes.
- **Relecture finale** : est_hypothese non exposé dans l'interface — le libellé contiendrait « hypothèse », interdit par la garde de phase 1 ; à décider avec l'utilisatrice — coût si faux : une case manquante.
- **Relecture finale** : nouvelle → sans_suite et conversion depuis « nouvelle » permis — choix validés dans la conception (transitions listées) — coût si faux : un clic de qualification en plus.
- **Relecture finale** : la conversion propose seulement l'institution de même nom — conforme au plan ; choisir une autre institution existante reste à faire si besoin — coût si faux : rattachement manuel.
- **Relecture finale** : l'API laisse l'administration assigner un profil inactif ; l'interface ne propose que les actifs — geste réservé à l'admin — coût si faux : nul.
- **Relecture finale** : un compte inactif qui saisit le bon mot de passe revient sur la connexion sans message — ne révèle pas l'état du compte — coût si faux : confusion pour la personne désactivée.
- **Relecture finale** : ruling 33 (demande convertie lue par sa mission seulement) maintenu ; le relecteur le juge défendable, à confirmer — coût si faux : le consultant qui a qualifié perd la demande si la mission va à un autre.

## Corrections après la relecture finale

- motif de clôture copié dans le journal immuable — le journal garde etat + motif_renseigne, le motif reste sur la mission — test DB « le motif d'abandon reste sur la mission… » RED→GREEN, suite 40/40
- consultant modifiant titre/dates/motif d'une mission close — missions_garde lève mission_close, dates en lecture seule sur la fiche — test DB « un consultant ne modifie plus une mission close… » RED→GREEN, suite 40/40
- ordre et note des prestations non modifiables — champs ajoutés — e2e parametres (prestation e2e) RED→GREEN, suite e2e verte
- (relevé de Mineur à Important : un échec annoncé comme réussite) blocage Auth en échec annoncé réussi — profil d'abord, puis blocage, profil remis en cas d'échec — tests unitaires changerActivation RED→GREEN, suite 68/68
- (relevé : exigence du plan, point 4) seconde conversion sans message — redirection ?deja_convertie=1 et alerte sur la fiche — e2e « une seconde conversion… » RED→GREEN
- (relevé : sécurité) mailto: injectable (?bcc=) — lienMailto n'accepte qu'une adresse simple, sinon texte — test unitaire RED→GREEN
- (relevé : accessibilité) résumé d'erreurs vide qui prend le focus — contenuDuResume ne rend rien sans champ ni message — test unitaire RED→GREEN

## Points mineurs reportés

- course sur le dernier administrateur (deux admins se désactivent l'un l'autre au même instant) — verrou pg_advisory_xact_lock
- les consultants lisent email et actif des profils de l'équipe (conception : nom, rôle)
- traductions espace.utilisateurs.messages.reserve_admin / champ_protege manquantes (cas rare)
- jokers % et _ dans ilike(email) de inviterMembre
- « invitation en attente » = jamais connecté ; ouvrir le lien sans choisir de mot de passe affiche « Actif » (contournement : mot de passe oublié)
- README à compléter : ne pas pousser en ligne les limites d'authentification relevées de supabase/config.jsonc
