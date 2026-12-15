# Phase 5, lot 1 : premier jet de la synthèse et de la conclusion

Conception courte, 15 décembre 2026.

## Intention

La synthèse est le texte du rapport qui demande le plus de temps d'écriture : c'est la page que la direction de l'institution lira en entier. L'agence veut partir d'un premier jet tiré de ses propres constats et recommandations, puis le réécrire. L'IA accélère l'écriture ; l'analyse reste celle de l'agence.

## Règles du prompt de départ, appliquées

- L'appel à l'IA part **uniquement du serveur** ; la clé `ANTHROPIC_API_KEY` vit dans `.env.local` et n'est jamais envoyée au navigateur.
- Toute sortie est une **proposition** : elle s'affiche à côté du champ et n'est jamais enregistrée d'elle-même. La personne la reprend dans le champ, la corrige, puis enregistre comme aujourd'hui.
- **Aucune donnée d'un client ne part sans l'accord de l'administratrice** : une case par mission, « Autoriser l'IA pour cette mission », que seule l'administratrice coche, après accord du client. Sans elle, les boutons n'apparaissent pas.

## Approches envisagées

| Approche | Pour | Contre |
| --- | --- | --- |
| **A. Premier jet de la synthèse et de la conclusion (retenue)** | Gain de temps le plus fort ; relecture humaine déjà imposée par la version finale | Envoie le contenu de l'audit |
| B. Recommandations proposées à partir des observations | Gain fort | Touche au cœur de l'expertise ; à envisager après A |
| C. Résumé des demandes reçues | Peu de données | Gain faible |
| D. Relecture du style | Simple | Gain moyen |

## Ce qui est construit

1. **Accord par mission.** Nouvelle colonne `ia_autorisee` sur la mission, modifiable par l'administratrice seule (droit sur la colonne et refus en base). Case dans la fiche mission avec son aide. Le journal note « IA autorisée » ou « IA retirée ».
2. **Boutons dans l'onglet Rapport.** Sous les champs Synthèse et Conclusion : « Proposer un premier jet ». Visibles pour l'équipe de la mission quand la mission est ouverte, l'IA autorisée et la clé présente.
3. **Proposition.** Le texte proposé s'affiche dans un encadré « Proposition à relire », avec deux boutons : « Reprendre dans le champ » (remplace le contenu du champ, rien n'est enregistré) et « Écarter ». Le journal note « Premier jet demandé (synthèse) », sans le texte.
4. **Données envoyées, au plus juste.** Les constats (texte, niveau, nature, critère), les recommandations (intitulé, détail, effet, effort, dépendance à la direction) et le contexte déjà rédigé. **Jamais** : les captures, le nom de l'institution, les noms des personnes (auteurs, responsables du plan d'action), les adresses.
5. **Consigne au modèle.** Écrire en français, en paragraphes, pour une direction ; s'en tenir aux constats fournis, ne rien inventer ; signaler un manque plutôt que le combler ; ne pas dépasser 6 000 caractères.

## Choix techniques (les miens)

- SDK officiel `@anthropic-ai/sdk`, modèle `claude-opus-5-5`, effort `medium`, réponse en flux côté serveur puis texte complet renvoyé à la page. Repli automatique en cas de refus du modèle (`fallbacks: "default"`).
- Le module d'appel est isolé (`src/lib/ia/`) et remplaçable par une version simulée dans les tests : aucun test n'appelle le vrai service.
- Erreurs : clé absente, service indisponible, refus ou délai dépassé donnent un message clair dans l'encadré, sans perdre le texte du champ.

## Non-objectifs

- Aucune écriture automatique en base, aucune génération du PDF par l'IA.
- Rien dans l'espace client ni sur le site public.
- Pas de recommandations proposées (approche B, plus tard).

## Ce qui reste au constructeur

Disposition exacte de l'encadré, libellés d'erreur, forme des tests (unitaires sur la sélection des données envoyées, base sur la colonne d'accord, e2e avec l'IA simulée).
