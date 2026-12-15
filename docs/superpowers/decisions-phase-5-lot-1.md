# Phase 5, lot 1 — Premier jet de la synthèse et de la conclusion : décisions et points reportés

Branche `phase-5-lot-1`, plan `docs/superpowers/plans/2026-12-15-phase-5-lot-1-synthese-assistee.md`.

## Décisions prises pendant la construction

| Décision | Pourquoi | Coût si c'est un mauvais choix |
|---|---|---|
| Boutons au libellé distinct : « Proposer un premier jet de la synthèse » / « … de la conclusion ». | Deux boutons au même nom gênent les lecteurs d'écran. | Libellé plus long. |
| Case d'accord : « Enregistrer l'autorisation » / « Autorisation enregistrée. » | Même forme que la case « Visible par le client ». | Libellé à retoucher. |
| Section « Intelligence artificielle » de la fiche mission visible par l'administration seule. | Seule l'administration peut changer l'accord. | Le consultant ne voit l'accord qu'au bouton et au journal. |
| Codes de refus `ia_non_autorisee` et `introuvable` reconnus partout, avec leur message. | Sans eux, le refus de la base devenait « L'opération n'a pas abouti ». | Un refus « introuvable » ailleurs affiche désormais « Cet élément est introuvable… ». |
| Le texte proposé est limité à 6 000 caractères, coupé à une fin de paragraphe. | Limite des champs du rapport. | Fin d'un texte très long perdue. |

## À valider par la commanditaire

- Les libellés de la case d'accord, des boutons, de l'encadré et des messages d'erreur (voir `docs/textes-reformules.md`).
- La consigne donnée au modèle (`src/lib/ia/donnees.ts`).
