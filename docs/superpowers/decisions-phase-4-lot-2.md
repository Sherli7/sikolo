# Phase 4, lot 2 — Espace du client : décisions et points reportés

## Décisions prises pendant l'exécution (à valider)

1. Fonction d'aide `client_mission_visible(m)` partagée par les fonctions client ; elle ne révèle que ce que `client_missions` montre déjà.
2. Données de test communes dans `tests/db/fabriques-client.ts`, réutilisées par les tests e2e.
3. En-tête de l'espace client : « Connecté·e : {nom} », comme l'espace de l'équipe.
4. Navigation client sous `client.navigation` (libellé « Espace client ») ; « Mes missions » n'est pas la page courante sur « Mon compte ».
5. Recommandations en titre de niveau 4 sous les deux groupes (niveau 3).
6. Page introuvable côté client : lien « Retour à vos missions ».
7. Plan disponible sans recommandation : « Aucune action prévue. ». Lien de téléchargement non signé : « Le téléchargement n’est pas disponible pour l’instant. Rechargez la page. »
8. Relecture : la garde des versions de rapport vérifie d'abord le périmètre de l'appelant (un client déduisait le nombre de versions, même non mises à disposition) ; le tableau du plan défile au clavier à 360 px.

## Points reportés

1. Liens de téléchargement valables 10 minutes : après ce délai, un clic renvoie une erreur ; il faut recharger la page.
2. Le nom de l'institution n'apparaît que dans l'en-tête, pas dans le corps de l'accueil.
3. « 0 action faite sur 0 » quand le plan est disponible sans action.
4. Deux commentaires de documentation empilés dans `introuvable.tsx`.
5. Liens « Voir la mission » identiques sur chaque carte.
6. `actions_garde` et `envois_rapport_garde` révèlent l'existence d'un identifiant inconnu (pas d'autre donnée).
