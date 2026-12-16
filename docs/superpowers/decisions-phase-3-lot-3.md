# Phase 3, lot 3 : décisions et points reportés

Branche `phase-3-lot-3`, plan `docs/superpowers/plans/2026-12-14-phase-3-lot-3-plan-action.md`.

## Décisions prises pendant la construction

| Décision | Pourquoi | Coût si c'est un mauvais choix |
|---|---|---|
| À la création, le statut vaut « À faire » et n'est pas proposé ; il se change en modification. | Une action nouvelle n'est pas encore commencée. | Ajouter le champ au formulaire de création. |
| Une échéance déjà passée est acceptée à la saisie ; l'action apparaît alors « En retard ». | Un plan peut être saisi après coup. | Ajouter un contrôle de date. |
| L'ajout se fait depuis l'onglet Plan d'action, avec la recommandation choisie dans une liste ; le lien « Ajouter une action » de chaque carte la présélectionne. | Un seul formulaire d'ajout. | Déplacer le formulaire. |

## Correction après la relecture finale

- Le formulaire de modification s'ouvrait dans une ligne du tableau, large de 56 rem : sur téléphone, il fallait défiler dans les deux sens pour le remplir (WCAG 1.4.10). Il s'ouvre maintenant sous le tableau, à la largeur de la page ; le focus y est placé, puis rendu au bouton « Modifier ». Un test e2e le vérifie à 360 px.

## Points reportés

1. **Recommandation supprimée pendant la saisie d'une action.** Le refus `introuvable` n'a pas de message propre : la personne lit « L'opération n'a pas abouti. Réessayez dans un instant. », alors qu'il faudrait recharger la page.
2. **Statut absent en modification.** Une requête forgée sans statut remet une action à « À faire ». L'interface envoie toujours le statut.
3. **Pas d'en-tête de ligne dans le tableau.** L'intitulé de l'action est une cellule ordinaire ; un lecteur d'écran n'annonce pas l'action en parcourant les colonnes Statut ou Gestes, et les boutons portent le même nom sur chaque ligne.
4. **Test du déplacement d'une action.** Le refus vient des droits sur les colonnes ; la branche `champ_protege` du déclencheur n'est pas exercée par un test.

## Validé par la commanditaire

Les statuts et la mention « En retard » sont validés le 15 décembre 2026 ; les aides des champs Responsable et Indicateur et l'en-tête « Gestes » le 16 décembre 2026.
