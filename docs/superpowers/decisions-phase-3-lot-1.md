# Phase 3, lot 1 : décisions et points reportés

Branche `phase-3-lot-1`, plan `docs/superpowers/plans/2026-12-14-phase-3-lot-1-observations.md`.

## Décisions prises pendant la construction

| Décision | Pourquoi | Coût si c'est un mauvais choix |
|---|---|---|
| Une capture s'ajoute depuis la carte d'une observation déjà enregistrée, et non dans le formulaire de saisie (spec § 6.2). | L'identifiant de l'observation fait partie du chemin du fichier. | Une étape de plus pour le consultant. |
| Les titres de niveau s'écrivent « Niveau 1 : conditions de production ». | Lisibilité. | Libellé à retoucher. |
| La suppression se confirme par un second bouton dans la carte, sans boîte de dialogue. | Accessible au clavier, sans dépendance. | Aucun. |
| Le journal affiche « Observation ajoutée (niveau n) » et « Capture jointe (niveau n) ». | Il n'enregistre jamais le contenu. | Libellé à retoucher. |
| Toute modification de `mission_id` ou `auteur_id` est refusée par les droits sur les colonnes, avant même le déclencheur. | Double protection. | Aucun pour l'utilisateur. |

## Corrections après la relecture finale

- Une capture qui dépasse encore 4 Mo après réduction est refusée dans le navigateur, avec le message « La capture dépasse 4 Mo. ». Avant, au-delà de 4,5 Mo, la requête échouait et l'écran d'erreur s'affichait.
- Le formulaire de modification permet de reclasser l'observation sous un autre critère du même niveau, ou hors grille. Les captures suivent.

## Points mineurs reportés

1. Un membre de l'équipe qui connaît l'identifiant d'une mission d'autrui peut déduire si elle est close. En effet, les déclencheurs passent avant la RLS, et `mission_ouverte` peut être appelée par tout compte connecté.
2. `chemin_stockage` est fourni par l'application et n'est pas contrôlé en base contre la mission et l'observation. Seul un appel direct à l'API pourrait en abuser.
3. Si la mission est close entre le dépôt du fichier et son enregistrement, le fichier reste orphelin. Il reste privé et n'est rattaché à rien.
4. Le message « Cette mission est close : rouvrez-la d'abord. » s'adresse aussi au consultant, alors que seul l'admin peut rouvrir une mission.
5. Quand une observation est supprimée avec ses captures, le journal affiche « Capture retirée (niveau —) ».
6. Un GIF ou un WebP renommé en .png est traité de deux façons selon sa taille. S'il est lourd, le navigateur le réencode en JPEG et il est accepté ; s'il est petit, il est refusé.
7. Plusieurs manques d'accessibilité dans les formulaires :
   - après une suppression, le focus n'est pas replacé ;
   - les messages « Observation supprimée » et « Capture retirée » ne s'affichent pas ;
   - les erreurs sur la légende et la date d'une capture apparaissent seulement dans le résumé, pas à côté du champ.
8. Le nettoyage des tests est fragile quand une mission close avec observations survit à une exécution interrompue.
9. Aucun test ne vérifie `schemaObservation` à 23 h 30 UTC avec une horloge simulée.
10. Les suggestions de support sont écrites en dur dans `src/lib/audit/constantes.ts`, plutôt que dans `messages/fr.json`.
11. Le test e2e des paramètres est instable : il recharge la page avant la fin de l'enregistrement. Ce problème existait avant ce lot.

## À valider par la commanditaire

- La grille de départ : 22 critères, voir `docs/textes-reformules.md`, section « Outil d'audit ».
- Les libellés des natures et leur phrase d'aide.
