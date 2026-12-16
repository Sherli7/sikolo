# Phase 3, lot 2 : décisions et points reportés

Branche `phase-3-lot-2`, plan `docs/superpowers/plans/2026-12-14-phase-3-lot-2-recommandations.md`.

## Décisions prises pendant la construction

| Décision | Pourquoi | Coût si c'est un mauvais choix |
|---|---|---|
| Le formulaire de création est placé en haut de la page, dans une section « Nouvelle recommandation ». Il n'y en a pas un par groupe. | Le groupe découle de la case « direction ». | Déplacer le bouton. |
| Effet et effort sont affichés en pastilles « Effet attendu : fort » et « Effort demandé : moyen ». | L'information est portée par le texte, pas seulement par la couleur. | Aucun. |
| `tests/db/comptes.ts` n'a pas été modifié. | Une recommandation n'a pas d'auteur, et elle est supprimée en cascade avec sa mission. | Aucun. |

## Corrections après la relecture finale

- Une observation cochée qui a été supprimée entre-temps est maintenant refusée avec le code `observation_introuvable`. Le message affiché est « Une des observations cochées a été supprimée entre-temps. Rechargez la page. ». Avant, le refus portait le code `mission_differente`, sans texte correspondant.
- Un test unitaire vérifie désormais que chaque code de refus a son message.
- Le test e2e des ex aequo vérifie vraiment l'ordre final. Le plan affirmait par erreur l'ordre inverse de la règle.

## Points reportés

1. **Focus et annonce perdus lors d'un changement de groupe.** Quand on modifie une recommandation en cochant ou décochant « direction », elle change de groupe. Le focus revient alors au début de la page et « Recommandation enregistrée. » n'est pas annoncé (critères WCAG 2.4.3 et 4.1.3). Correction possible : une annonce au niveau de la page, et le focus placé sur le titre de la carte déplacée.
2. **Départage de deux recommandations ex aequo.** Il se fait par `created_at`, comparé avec `localeCompare`, puis sans critère supplémentaire. Deux cas improbables restent mal départagés : un horodatage aux microsecondes nulles, et deux dates strictement identiques. Correction : comparer les dates elles-mêmes, puis départager par identifiant.
3. **Erreur sur les observations cochées.** Elle n'apparaît que dans le résumé d'erreurs, pas à côté du groupe de cases.
4. **Journal trop bavard.** Il note « Recommandation modifiée » à chaque enregistrement, même quand seuls les liens changent ou que rien ne change.
5. **Test e2e des paramètres instable.** Il échoue à chaque passage complet de la suite. La cause : il recharge la page avant la fin de l'enregistrement. Ce problème existait avant ce lot.

## Validé par la commanditaire

Les libellés des deux groupes et de la case « Dépend d'une décision de la direction » sont validés le 15 décembre 2026 ; les trois degrés (faible, moyen, fort) le 16 décembre 2026.
