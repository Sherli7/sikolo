# Phase 4, lot 1 : décisions et points reportés

Branche `phase-4-lot-1`, plan `docs/superpowers/plans/2026-12-15-phase-4-lot-1-comptes-visibilite.md`.

## Décisions prises pendant la construction

| Décision | Pourquoi | Coût si c'est un mauvais choix |
|---|---|---|
| L'institution d'un compte client est protégée deux fois : aucun droit de modification sur la colonne, et refus par la base. | Un compte ne doit jamais emporter l'accès d'une institution vers une autre. | Aucun. |
| Le journal « Compte invité » affiche le rôle : « Compte invité (Client) », « (Consultant) »… | Distinguer une invitation de client d'une invitation dans l'équipe. | Libellé à valider. |
| La mise à disposition d'une version accepte l'identifiant de mission envoyé, mais la base le recopie toujours depuis la version. | Même règle que les envois notés. | Aucun. |
| Hors de son périmètre, une version est « introuvable » avant d'être « déjà disponible ». | Ne rien révéler de l'état d'une autre mission. | Aucun. |
| L'avertissement « mission non visible » s'affiche une fois, en tête de la liste des versions, et non sur chaque carte. | Un seul message pour toutes les versions. | Le répéter sur chaque carte. |

## Corrections pendant la construction et après la relecture

- **Journal.** Les nouveaux cas avaient été insérés au milieu d'une suite de cas partagés : « Note ajoutée » et la conversion d'une demande s'affichaient avec un autre texte. Détecté par un test existant, corrigé.
- **Invitation vers une institution inexistante** (relecture finale). L'e-mail partait avant que la base refuse l'institution, et l'administratrice voyait un message général. L'institution est maintenant vérifiée avant l'envoi : erreur sur le champ Institution, aucun e-mail (test « si l'institution n'existe pas, aucune invitation n'est envoyée »).

## Points reportés

1. **Deux mises à disposition au même instant** (deux onglets, ou l'administratrice et le consultant ensemble) : la seconde affiche « L'opération n'a pas abouti », alors que la version est bien disponible.
2. **Retrait de l'espace client** : rien n'est annoncé au lecteur d'écran et le focus revient en haut de la page (la perte de focus est déjà reportée depuis le lot 1 de la phase 3).
3. **Requête forgée de changement de rôle d'un client** : le message affiché est la clé de traduction brute.
4. **Fonctions `mission_ouverte` / `mission_fermee`** : un compte client qui connaît l'identifiant d'une mission peut savoir si elle existe et si elle est close. **À fermer au lot 2**, avec l'ouverture de l'espace client.

## À valider par la commanditaire

- Libellés de l'invitation d'un client (rôle « Client », « Institution », « Comptes clients »).
- Case « Visible par le client » et son aide.
- Mise à disposition : « Mettre à disposition du client », « Disponible pour le client depuis le … », « Retirer de l’espace client », et l'avertissement de mission non visible.
