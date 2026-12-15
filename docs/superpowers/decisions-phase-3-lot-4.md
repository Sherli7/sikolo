# Phase 3, lot 4 : décisions et points reportés

Branche `phase-3-lot-4`, plan `docs/superpowers/plans/2026-12-15-phase-3-lot-4-rapport.md`.

## Décisions prises pendant la construction

| Décision | Pourquoi | Coût si c'est un mauvais choix |
|---|---|---|
| Plan exécuté sans relecture préalable. | La commanditaire a demandé de terminer les lots restants. | Reprendre des choix du plan après coup. |
| Les PDF sont rangés dans un espace de stockage à part, « rapports » (PDF, 25 Mo au plus), et non avec les captures. | L'espace des captures n'accepte que des images de 4 Mo au plus. | Aucun pour l'utilisatrice. |
| Les observations sans critère de la grille figurent sous « Autres constats », en fin de niveau ; les constats sont classés par date. | La conception ne dit rien des observations hors grille. | Déplacer une section du rapport. |
| Chaque chapitre du rapport commence sur une nouvelle page ; les trois niveaux sont des sous-parties du chapitre « Constats ». | Lecture plus continue des constats. | Ajouter un saut de page par niveau. |
| Le pied de page du PDF est placé depuis le haut de la page. | Défaut de la bibliothèque PDF : placé depuis le bas, il disparaissait. Un test vérifie sa présence. | Aucun. |
| Les captures sont réduites (1200 × 1600 px au plus) et recompressées en JPEG avant d'entrer dans le PDF. | Une capture de 4 Mo telle quelle rendait l'aperçu trop lourd pour l'hébergeur (4,5 Mo par réponse) et la version finale trop lourde pour le stockage. | Une figure un peu moins nette qu'à l'écran. |
| L'aperçu ne reprend que les 20 premières figures cochées ; la version finale reste bloquée au-delà. | Même raison ; la liste de vérification signale le dépassement. | Aucun. |

## Corrections après la relecture finale

- **Poids du PDF.** Les captures entraient telles quelles : trois captures de 2 Mo dépassaient la limite de réponse de l'hébergeur et l'aperçu échouait. Elles sont maintenant réduites et recompressées, et l'aperçu respecte le plafond de 20 figures (tests `preparerImagePdf` et `limiterFigures`).
- **Recommandation longue tronquée.** Une recommandation de 4 000 caractères ne tenait pas sur une page et sa fin disparaissait sans erreur, dans un document figé. Elle passe désormais à la page suivante (test « une recommandation de 4000 caractères est rendue en entier »).
- **Génération sans retour pour un lecteur d'écran.** Après « Confirmer la génération », rien n'était annoncé et le focus se perdait ; on pouvait figer une seconde version par erreur. La page annonce « Version finale N générée. » et place le focus sur le titre de la nouvelle version (test e2e).

## Points reportés

1. **Ce qu'un membre non affecté peut déduire d'une autre mission.** En essayant des valeurs, un membre de l'équipe non affecté peut distinguer les refus et apprendre le nombre de versions d'une autre mission, ou si elle est close. Aucun contenu n'est lisible.
2. **Fichier supprimé entre la vérification et l'enregistrement d'une version.** La fenêtre est de quelques millisecondes et suppose un geste volontaire sur un chemin aléatoire.
3. **Erreur de rendu.** Une image corrompue fait échouer la génération sur la page d'erreur générale, au lieu d'un message dans le formulaire.
4. **Capture introuvable au moment du rendu.** La figure est imprimée sans image et sans alerte.
5. **Refus `introuvable`.** Il n'a pas de message propre et s'affiche comme une erreur générale (déjà noté au lot 3).
6. **Course réelle entre deux générations.** Elle n'est testée que de façon séquentielle ; le verrou en base la couvre.
7. **Ligne du plan d'action.** Elle reste insécable dans le PDF ; une ligne très longue (indicateur de 500 caractères) pourrait déborder.

## À valider par la commanditaire

- Les textes du rapport : titre, page de garde, mention de confidentialité, présentation de la méthode, intitulés des chapitres.
- Les libellés de l'onglet Rapport : rédaction, annexes, vérification, versions et envois.
