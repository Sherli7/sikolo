# Arbitrage des points reportés (phases 1 à 4)

Arbitrage du 15 décembre 2026, demandé par la commanditaire. Chaque point reporté des documents `decisions-*.md` reçoit une décision :

- **Corriger** : la gêne touche une personne qui utilise la plateforme (message faux, accessibilité, document figé, donnée affichée). À traiter dans un lot de corrections.
- **Accepter** : risque improbable, sans donnée lisible ni gêne réelle ; on garde le comportement actuel.
- **Mise en ligne** : dépend de l'hébergement ; à régler au déploiement.
- **Clos** : déjà réglé depuis.

Règle suivie : tout ce qui touche un client ou l'accessibilité est corrigé ; ce qu'un membre de l'équipe peut seulement déduire d'une autre mission, sans en lire le contenu, est accepté.

## À corriger (24 points)

| Lot | Point | Correction retenue | Corrigé |
| --- | --- | --- | --- |
| Phase 2 | Messages `reserve_admin` et `champ_protege` sans traduction (aussi phase 4, lot 1, point 3 : clé brute affichée) | Ajouter les deux messages dans `messages/fr.json` | c0e910e |
| Phase 2 | Jokers `%` et `_` non échappés dans la recherche d'adresse de `inviterMembre` | Échapper ces caractères | 7a48ad2 |
| Phase 2 | Deux administrateurs qui se désactivent l'un l'autre au même instant | Verrou en base sur la vérification du dernier administrateur | 7a48ad2 (migration 20261218000001) |
| Phase 2 | README : ne pas reprendre en ligne les limites d'authentification relevées en local | Compléter le README | 7a48ad2 |
| Phase 3, lot 1 | « Rouvrez-la d'abord » affiché à un consultant, qui ne peut pas rouvrir | Message adapté au rôle | c0e910e (texte neutre, un seul pour tous les rôles) |
| Phase 3, lot 1 | Journal « Capture retirée (niveau —) » après suppression d'une observation | Afficher le niveau, ou ne pas journaliser la capture emportée | b8f64f8 (capture emportée non journalisée) |
| Phase 3, lot 1 | Accessibilité des formulaires d'observation : focus après suppression, messages de suppression absents, erreurs de capture seulement dans le résumé | Replacer le focus, afficher les messages, erreurs à côté des champs | 2a3424a |
| Phase 3, lot 1 | Pas de test de `schemaObservation` à 23 h 30 UTC | Ajouter le test avec horloge simulée | 2a3424a (le test passait déjà) |
| Phase 3, lot 1 | Suggestions de support écrites en dur dans `constantes.ts` | Les déplacer dans `messages/fr.json` | 2a3424a |
| Phase 3, lot 2 | Focus et annonce perdus quand une recommandation change de groupe | Annonce de page et focus sur la carte déplacée | 9629db4 |
| Phase 3, lot 2 | Départage de deux recommandations ex aequo | Comparer les dates, puis l'identifiant | 9629db4 |
| Phase 3, lot 2 | Erreur sur les observations cochées seulement dans le résumé | Erreur aussi à côté du groupe de cases | 9629db4 |
| Phase 3, lots 3 et 4 | Refus `introuvable` affiché comme erreur générale | Message propre : « Cet élément a été supprimé entre-temps. Rechargez la page. » | lot 1 de la phase 5 (texte qui couvre aussi un élément hors périmètre, validé le 16 décembre 2026) |
| Phase 3, lot 3 | Requête sans statut qui remet une action à « À faire » | Statut obligatoire en modification | 7134d93 |
| Phase 3, lot 3 | Pas d'en-tête de ligne dans le tableau du plan d'action | Intitulé de l'action en en-tête de ligne, boutons nommés par l'action | 7134d93 |
| Phase 3, lot 4 | Image corrompue : la génération échoue sur la page d'erreur générale | Message dans le formulaire de génération | 9f20e76 |
| Phase 3, lot 4 | Capture introuvable : figure imprimée sans image ni alerte | Signaler la capture manquante dans la vérification avant version finale | 9f20e76 (refus de la version finale) |
| Phase 3, lot 4 | Ligne du plan d'action insécable dans le PDF | Permettre la coupure d'une ligne très longue | 9f20e76 (test ajouté ; aucune coupure fautive aux longueurs permises, PDF inchangé) |
| Phase 4, lot 1 | Deux mises à disposition simultanées : la seconde affiche une erreur | Traiter « déjà disponible » comme un succès | f0c1cd4 |
| Phase 4, lot 1 | Retrait de l'espace client sans annonce ni focus | Annonce et focus, comme pour la mise à disposition | f0c1cd4 |
| Phase 4, lot 2 | Lien de téléchargement client expiré après 10 minutes | Signer le lien au moment du clic | 176f9c6 |
| Phase 4, lot 2 | Nom de l'institution absent du corps de l'accueil client | L'afficher sous « Vos missions » | 176f9c6 |
| Phase 4, lot 2 | « 0 action faite sur 0 » sur une carte | Afficher « Aucune action prévue. » | 176f9c6 |
| Phase 4, lot 2 | Liens « Voir la mission » identiques ; deux commentaires empilés dans `introuvable.tsx` | Lien décrit par le titre de la mission ; fusionner les commentaires | 176f9c6 |

## Acceptés (17 points)

| Lot | Point | Raison |
| --- | --- | --- |
| Phase 2 | Les consultants lisent l'adresse et l'état des profils de l'équipe | Informations internes à l'équipe |
| Phase 2 | Lien d'invitation ouvert sans mot de passe choisi : le compte s'affiche « Actif » | Contournement simple par « Mot de passe oublié » |
| Phase 3, lot 1 | Un membre de l'équipe peut déduire si une mission d'autrui est close | Interne à l'équipe, aucun contenu lisible ; fermé pour les clients au lot 2 de la phase 4 |
| Phase 3, lot 1 | `chemin_stockage` non contrôlé en base | Seul un appel direct d'un membre de l'équipe, dans sa propre mission |
| Phase 3, lot 1 | Fichier orphelin si la mission est close pendant le dépôt | Fichier privé, rattaché à rien |
| Phase 3, lot 1 | GIF ou WebP renommé en .png traité selon sa taille | Cas marginal, sans perte de données |
| Phase 3, lot 1 | Nettoyage des tests fragile après une exécution interrompue | Outil de test seulement |
| Phase 3, lot 2 | Journal « Recommandation modifiée » même sans changement | Trace exacte de l'enregistrement, sans gêne |
| Phase 3, lot 3 | Branche `champ_protege` du déclencheur non testée | Déjà bloquée par les droits sur les colonnes, testés |
| Phase 3, lot 4 | Un membre non affecté peut déduire des informations d'une autre mission | Interne à l'équipe, aucun contenu lisible |
| Phase 3, lot 4 | Fichier supprimé entre vérification et enregistrement | Fenêtre de quelques millisecondes, geste volontaire |
| Phase 3, lot 4 | Course entre deux générations testée seulement en séquence | Le verrou en base la couvre |
| Phase 4, lot 2 | `actions_garde` et `envois_rapport_garde` révèlent l'existence d'un identifiant | Aucune donnée lisible ; identifiants aléatoires |
| Diagnostic express | Pages anti-robots servies en 200 ; différences HEAD/GET | Cas rares |
| Diagnostic express | Visiteurs sans `x-forwarded-for` en local partagent la même limite | Local seulement |
| Diagnostic express | Lien de réseau en délai compté « non vérifié » | Formulation prudente, voulue |
| Diagnostic express | Lien vers un réseau refusé compté « Présent » dans le plan cible | Le lien existe ; seul le contrôle est refusé |

## À la mise en ligne (2 points)

| Lot | Point | À faire au déploiement |
| --- | --- | --- |
| Diagnostic express | « Mesuré depuis l'Europe » alors que la région n'est pas fixée | Fixer la région du projet Vercel et ajuster le texte |
| Diagnostic express | Confiance dans `x-forwarded-for`, valable sur Vercel seulement | Héberger sur Vercel, ou revoir la limite par visiteur |

## Clos (4 points)

| Lot | Point | Pourquoi |
| --- | --- | --- |
| Phase 4, lot 1 | `mission_ouverte` / `mission_fermee` ouvertes aux clients | Fermé au lot 2 de la phase 4 |
| Phase 3, lots 1 et 2 | Test e2e des paramètres instable | Plus observé : suites complètes vertes depuis la phase 4 (à surveiller) |
| Diagnostic express | Tâches 7 et 9 en attente des tests e2e (Docker arrêté) | Les suites e2e passent depuis |
| Phase 4, lot 1 | Requête forgée de changement de rôle d'un client : clé brute | Regroupé avec les traductions manquantes, ci-dessus |
