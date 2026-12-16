# Lot de corrections des points reportés : décisions

Lot exécuté le 15 décembre 2026 sur la branche `corrections-points-reportes`, d'après le plan `docs/superpowers/plans/2026-12-15-corrections-points-reportes.md`. Les 24 points sont marqués, avec leur commit, dans `arbitrage-points-reportes.md`.

## Arbitrages pris pendant l'exécution

- **Messages de la liste des comptes** : un seul crochet partagé (`useMessageCompte`) cherche le code dans les messages des comptes, puis dans les refus généraux.
- **Mission close** : un texte neutre pour tous les rôles, plutôt qu'un texte par rôle (le code est produit à 43 endroits sans connaître le rôle).
- **Annonces et focus** : une zone d'annonce commune (`ZoneAnnonce`) affiche le message en bas à gauche et le lit aux lecteurs d'écran. Le focus suit sa cible pendant 3 secondes, car la carte d'origine est redessinée avant d'être remplacée. Il s'arrête si la personne a déplacé le focus elle-même.
- **Focus après suppression** : sur le titre de la section pour une observation, sur « Joindre » pour une capture, sur « Modifier » pour une recommandation déplacée, sur « Mettre à disposition » après un retrait.
- **Plan d'action** : le bouton « Modifier » reprend la clé existante « Modifier l'action « … » ». « Supprimer » est aussi nommé par l'action.
- **Rapport** : une capture manquante ou illisible n'empêche pas l'aperçu ; elle bloque la version finale avec un message. Les lignes longues du plan d'action se coupaient déjà correctement : test ajouté, PDF inchangé.
- **Téléchargement client** : signé au clic, valable 60 secondes. Une version retirée ou d'une autre institution renvoie la page introuvable générale (statut 404) : une route ne peut pas afficher celle de l'espace.
- **Tests déjà verts** : le test de l'heure de Douala à 23 h 30 UTC et celui des lignes longues du PDF passaient avant toute modification. Ils sont gardés comme garde-fous.

## Ce qui reste

- Les nouveaux textes sont « À valider » dans `docs/textes-reformules.md`.
- Le texte du refus `introuvable` (phase 5) diffère de celui de l'arbitrage ; à trancher à la relecture.
- Les 17 points acceptés et les 2 points de mise en ligne ne changent pas.
