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

## Validé par la commanditaire

Les libellés sont validés le 16 décembre 2026. La consigne donnée au modèle est validée le même jour, après deux retouches : « institution » au lieu d'« institution académique », et les quatre natures définies comme dans l'aide de l'écran d'observation.

## Corrections après la relecture finale

- Le bouton « Proposer un premier jet » ne crée plus de formulaire imbriqué dans celui des textes (HTML invalide ; avant le chargement complet, un clic pouvait enregistrer les textes).
- Une réponse coupée par la limite de longueur ne garde que ses paragraphes complets ; la limite passe de 4 000 à 16 000 jetons.
- Le nom et le sigle de l'institution sont remplacés par « l'institution » dans tous les textes envoyés ; l'aide de la case d'accord le dit, et précise que les noms de personnes écrits dans les constats partent tels quels.
- Un texte saisi ne peut plus fermer le bloc de données de la consigne.
- Seul un message court est annoncé ; en cas d'erreur, le focus revient au bouton.

## Points reportés

1. La ligne « Premier jet demandé » est écrite avant le contrôle de la clé et du contenu vide : une demande qui n'est pas partie peut y figurer.
2. Si le deuxième paragraphe d'un texte de plus de 6 000 caractères est très long, la coupe peut ne garder que le premier.
3. La conclusion s'appuie sur la synthèse enregistrée, pas sur celle reprise à l'écran sans être enregistrée.
4. Les fins de ligne envoyées par le navigateur peuvent faire dépasser 6 000 caractères à un texte proche de la limite (antérieur à ce lot).
5. Pas de limite d'appels par personne ; chaque demande est notée au journal.
