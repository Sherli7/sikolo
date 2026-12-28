# Guide d'utilisation de la plateforme SIKOLO

15 décembre 2026

## Présentation

La plateforme SIKOLO réunit trois espaces : le site public de l'agence, l'espace agence où l'équipe conduit ses missions, et l'espace client où chaque institution suit sa mission. Une mission va de la demande reçue sur le site jusqu'au rapport remis et au suivi du plan d'action.

| Qui | Où | Ce qu'il fait |
| --- | --- | --- |
| Visiteur | Site public | Découvre l'agence, fait un diagnostic express, envoie une demande |
| Administrateur | Espace agence | Tout ce que fait un consultant, plus les utilisateurs et les paramètres |
| Consultant | Espace agence | Traite les demandes, gère institutions et missions, conduit l'audit, produit le rapport |
| Client | Espace client | Suit le plan d'action de ses missions et télécharge les rapports mis à sa disposition |

Pour entrer dans l'espace agence ou l'espace client, ouvrez `/espace/connexion` et saisissez votre adresse e-mail et votre mot de passe. La plateforme vous dirige ensuite vers votre espace : un client ne voit jamais l'espace agence, et un membre de l'équipe n'ouvre pas l'espace client.

Personne ne crée son compte soi-même : un administrateur l'invite, et la personne reçoit un e-mail pour choisir son mot de passe. Un mot de passe oublié se réinitialise depuis le lien « Mot de passe oublié » de la page de connexion.

## Démarrer l'application sur le poste

En local, la commande `npm run demarrer` lance tout : Docker Desktop, la base de données Supabase, puis l'application. Lancez-la dans un terminal ouvert sur le dossier du projet (`C:\Users\Sherl\Documents\PSh\Projet`).

1. Ouvrez un terminal PowerShell dans le dossier du projet.
2. Tapez `npm run demarrer` et attendez le message « Ready ». Docker met en général une à deux minutes à démarrer.
3. Ouvrez le site sur http://localhost:3000 et l'espace agence sur http://localhost:3000/espace.
4. Pour arrêter l'application, faites Ctrl+C dans le terminal.

En local, aucun e-mail ne part vraiment : invitations et réinitialisations de mot de passe arrivent dans la boîte de test Mailpit, sur http://localhost:54324.

Ne lancez jamais `npx supabase db reset` : cette commande efface toute la base locale, comptes compris.

## Site public

Le site public présente l'agence et fait entrer les demandes. Toute demande envoyée par le formulaire apparaît aussitôt dans l'espace agence, rubrique Demandes.

| Page | Contenu |
| --- | --- |
| Accueil | Présentation de l'agence et accès au diagnostic |
| L'agence | Qui est SIKOLO et sa façon de travailler |
| Nos pôles | Les domaines d'intervention |
| Notre méthode | Les étapes d'une mission |
| Formules | Les cinq formules ; les tarifs n'apparaissent que si un administrateur les affiche |
| Diagnostic express | Analyse automatique de la page d'accueil d'un site |
| Contact | Formulaire « Demander un diagnostic » et coordonnées de l'agence |

### Diagnostic express

Le visiteur colle l'adresse du site de son institution et clique sur « Analyser le site ». En quelques secondes, l'outil relève ce qu'une machine peut constater sur la page d'accueil : connexion sécurisée, langue, coordonnées, réseaux sociaux, liens, poids et temps de chargement, fréquence de mise à jour. Ni l'adresse ni le résultat ne sont enregistrés, et un même visiteur est limité à quelques analyses par heure. Ce diagnostic gratuit ne remplace pas le diagnostic conduit par l'agence.

### Formulaire de demande

Le formulaire demande l'institution, le nom, la fonction, l'adresse e-mail, le téléphone et le besoin ; le pôle concerné est facultatif. Le visiteur doit accepter l'utilisation de ses informations. Après l'envoi, il voit « Demande bien reçue » ; l'agence lui répond ensuite par e-mail, en dehors de la plateforme.

## Espace agence

L'espace agence est le poste de travail de l'équipe : on y traite les demandes, on y gère les institutions et on y conduit les missions. Un consultant ne voit que les demandes qui lui sont assignées et les missions dont il a la charge ; un administrateur voit tout.

### Tableau de bord

Il affiche les dernières demandes et le nombre de missions en cours, par phase du parcours puis par étape, avec les missions terminées et abandonnées.

### Demandes

Chaque demande du site arrive avec le statut « Nouvelle ». L'administrateur l'assigne à un membre de l'équipe, qui la fait avancer depuis sa fiche.

1. **Passer en qualification** : la demande est étudiée.
2. **Convertir en mission** : la plateforme crée la mission à l'étape « Prise de contact », la rattache à une institution existante ou nouvelle, peut ajouter le demandeur comme contact, et classe la demande « Convertie ». La conversion ne se fait qu'une fois.
3. **Classer sans suite** si la demande n'aboutit pas ; elle peut être rouverte. Après 12 mois sans suite, elle est supprimée automatiquement et définitivement, coordonnées et notes comprises. Une demande qui n'est jamais classée n'est pas supprimée : pensez à classer celles qui n'aboutissent pas.

Les **notes internes**, sur une demande ou une mission, ne sont visibles que par l'équipe, jamais par le client.

### Institutions

La fiche d'une institution porte son nom, son sigle, son type, sa ville, son pays et son site web, ainsi que ses contacts et ses missions. Créez-la depuis « Nouvelle institution » ou lors d'une conversion.

### Missions

Une mission se crée par conversion d'une demande, ou directement depuis « Nouvelle mission » ; elle démarre alors à l'étape « Prospection ». Sa fiche a cinq onglets : Suivi, Audit, Recommandations, Plan d'action et Rapport.

L'onglet Suivi sert à confier la mission à un consultant, à saisir ses dates, à changer d'étape et à la clore. Le parcours compte onze étapes regroupées en quatre phases :

| Phase | Étapes |
| --- | --- |
| Avant-vente | 1. Prospection · 2. Prise de contact · 3. Diagnostic initial · 4. Rendez-vous · 5. Proposition commerciale |
| Engagement | 6. Contrat · 7. Onboarding |
| Réalisation | 8. Prestation · 9. Reporting |
| Bilan et fidélisation | 10. Évaluation · 11. Fidélisation |

Pour clore une mission, choisissez « Terminée » ou « Abandonnée » ; un motif est obligatoire en cas d'abandon. Une mission close ne se modifie plus, et seul un administrateur peut la rouvrir. Le journal de la fiche garde la trace de chaque changement.

### Utilisateurs (administrateur)

Un compte se crée par invitation : nom, adresse e-mail et rôle (administrateur, consultant ou client ; pour un client, son institution). La personne reçoit un e-mail et choisit son mot de passe. Un compte n'est jamais supprimé : on le désactive, et la personne perd aussitôt l'accès. On peut aussi le réactiver, renvoyer une invitation ou changer le rôle d'un membre de l'équipe.

### Paramètres (administrateur)

Ces réglages s'appliquent au site public dès l'enregistrement : coordonnées publiques (e-mail, téléphone, adresse ; un champ vide n'est pas affiché), tarifs des formules en FCFA et case « Afficher les tarifs sur le site ». Tant que cette case n'est pas cochée, le site ne montre aucun montant.

### Mon compte

Chacun y modifie son nom et son mot de passe.

## Audit, recommandations et plan d'action

L'audit se mène en trois onglets de la mission, dans cet ordre : on note les observations, on en tire des recommandations, puis on décline chaque recommandation en actions datées. Sur une mission close, ces onglets passent en lecture seule.

### Onglet Audit

Les observations se rangent par niveau, puis par critère de la grille ; celles qui ne relèvent d'aucun critère vont dans « Hors grille ».

| Niveau | Question à se poser |
| --- | --- |
| 1. Conditions de production | Qui décide, avec quels moyens, sur la base de quels documents ? |
| 2. Communication émise | Que montrent réellement le site et les réseaux, à quel rythme, avec quelle cohérence d'identité ? |
| 3. Communication reçue | Que savent, utilisent et attendent les publics, et que pensent-ils des réponses obtenues ? |

Chaque observation porte une date, un support, un constat et une nature :

- **Fait observé** : vu sur un support.
- **Déclaration** : dit par une personne.
- **Prescription** : écrit dans un texte.
- **Perception** : opinion des publics.

On peut joindre des captures d'écran (PNG ou JPEG) à une observation, avec une légende et une date ; l'image est réduite automatiquement avant l'envoi. Supprimer une observation supprime aussi ses captures, définitivement.

### Onglet Recommandations

Une recommandation a un intitulé, une description, un effet attendu et un effort demandé (faible, moyen ou fort), et s'appuie sur les observations que vous cochez. Cochez « Dépend d'une décision de la direction » si le service ne peut pas la conduire seul.

Le classement est automatique : d'abord les actions que le service peut conduire seul, puis celles qui demandent une décision de la direction. Dans chaque groupe, l'effet le plus fort passe en premier, puis l'effort le plus faible.

### Onglet Plan d'action

Chaque action se rattache à une recommandation et précise qui la conduit (responsable), pour quand (échéance) et à quoi on verra qu'elle est réalisée (indicateur). Son statut est « À faire », « En cours », « Faite » ou « Abandonnée ».

Une action est marquée **En retard** quand son échéance est passée (date de Douala) et qu'elle n'est ni faite ni abandonnée. Le tableau suit l'ordre des recommandations, puis les échéances. Pendant le suivi, l'agence met les statuts à jour : c'est ce que voit le client.

## Rapport

L'onglet Rapport produit le PDF remis à l'institution. Une version finale est numérotée et ne peut plus être modifiée : pour corriger, on génère une nouvelle version.

1. **Rédigez les textes** : « Contexte et mandat », « Synthèse » (obligatoire, pour une direction qui ne lira que cette page) et « Conclusion » (facultative). Laissez une ligne vide entre deux paragraphes.
2. **Choisissez les annexes** : cochez les captures à reproduire ; elles sont numérotées « Figure 1, 2… » dans l'ordre des constats, 20 au plus.
3. **Vérifiez** la liste « Vérification avant version finale » : synthèse rédigée, au moins une observation, au moins une recommandation, au moins une action par recommandation. Tant qu'un point est « À faire », la version finale ne peut pas être générée.
4. **Relisez l'aperçu** (PDF dans un nouvel onglet). Il porte la mention « PROJET » sur chaque page et n'est pas archivé.
5. **Générez la version finale** et confirmez. Le PDF est figé, numéroté (version 1, 2…) et archivé sous « Versions finales ».

Chaque version se télécharge depuis sa carte. L'agence envoie le PDF au client par ses propres moyens, puis note l'envoi avec « Marquer comme envoyée » (date et destinataire) ; un envoi noté par erreur peut être retiré, et le retrait reste inscrit au journal.

Pour que le client télécharge une version depuis son espace, cliquez « Mettre à disposition du client » sur sa carte. La carte indique alors « Disponible pour le client depuis le … ». « Retirer de l'espace client » annule cette mise à disposition. Une version n'apparaît chez le client que si la mission est aussi visible par lui (voir la section suivante).

### Premier jet de la synthèse et de la conclusion par l'IA

L'IA peut proposer un premier jet de la synthèse ou de la conclusion, à partir des constats et recommandations de la mission. C'est une proposition : rien n'est enregistré sans vous.

1. **Accord (administratrice).** Dans la fiche de la mission, section « Intelligence artificielle », cochez « Autoriser l'IA pour cette mission » puis « Enregistrer l'autorisation ». Ne cochez qu'avec l'accord du client. Le journal note l'autorisation et son retrait.
2. **Demande (équipe de la mission).** Dans l'onglet Rapport, sous Synthèse ou Conclusion, cliquez « Proposer un premier jet ». Le bouton n'apparaît que si l'IA est autorisée, la mission ouverte et le service configuré (clé `ANTHROPIC_API_KEY`). La demande est notée au journal, sans le texte.
3. **Relecture.** La proposition s'affiche dans l'encadré « Proposition à relire ». « Reprendre dans le champ » la place dans la zone de texte, où vous la corrigez ; elle n'est enregistrée qu'avec « Enregistrer les textes ». « Écarter » la referme sans rien changer.

**Ce qui est envoyé au service d'IA :** le contexte rédigé, les constats (texte, niveau, nature, critère, date) et les recommandations (intitulé, détail, effet, effort, dépendance à la direction) ; pour la conclusion, la synthèse déjà écrite. **Ce qui n'est jamais envoyé :** les captures, le nom de l'institution, les noms des personnes (équipe, responsables du plan d'action), les adresses. Évitez d'écrire des noms de personnes dans les constats.

## Espace client

L'espace client permet à une institution de suivre l'avancement de son plan d'action et de télécharger ses rapports. Il est en lecture seule : seule l'agence met les statuts à jour.

### Ouvrir l'espace à un client (équipe)

1. **Inviter le compte** : dans Utilisateurs, choisissez le rôle « Client » et son institution. Une institution peut avoir plusieurs comptes ; un client ne change jamais d'institution (désactivez le compte et invitez-en un nouveau).
2. **Rendre la mission visible** : dans l'onglet Suivi de la mission, cochez « Visible par le client » et enregistrez. Par défaut, une mission n'est pas visible.
3. **Mettre une version à disposition** : dans l'onglet Rapport, cliquez « Mettre à disposition du client » sur la version voulue.

Le plan d'action n'apparaît chez le client qu'à partir de la première version mise à sa disposition ; avant, sa page indique « Le plan d'action sera disponible avec le rapport. ».

### Ce que voit le client

- **Vos missions** : une carte par mission visible, avec son état, ses dates, l'avancement (par exemple « 1 action faite sur 2 », « 1 en retard ») et le nombre de rapports disponibles.
- **La page d'une mission** : les versions à télécharger, et le plan d'action groupé comme dans le rapport (recommandation, puis actions avec responsable, échéance, indicateur et statut). Sur une mission close, elle affiche « Suivi terminé le … » et plus aucune mention « En retard ».
- **Mon compte** : changement de mot de passe.

Le client ne voit jamais les observations, les descriptions, l'effet et l'effort des recommandations, les notes internes, le journal, ni les versions non mises à sa disposition. Un lien de téléchargement reste valable 10 minutes : au-delà, il faut recharger la page.

## Règles et points d'attention

- **Confidentialité** : chaque personne ne voit que ce que son rôle autorise, et la base de données le vérifie elle-même. Un consultant ne voit que ses demandes et ses missions ; un client, que les missions visibles de son institution.
- **Ce qui est définitif** : une version finale du rapport, la conversion d'une demande en mission, la suppression d'une demande ou d'une observation. Une mission close se rouvre, mais seulement par un administrateur.
- **Comptes** : on ne supprime jamais un compte, on le désactive. La personne perd l'accès immédiatement.
- **Lien d'invitation ou de réinitialisation expiré** : un lien ne sert qu'une fois et expire au bout d'une heure. Pour une invitation, l'administrateur la renvoie depuis Utilisateurs ; pour un mot de passe, la personne refait la demande depuis « Mot de passe oublié ».
- **Tarifs** : vérifiez la grille dans Paramètres avant de cocher « Afficher les tarifs sur le site ».
- **En local** : les e-mails arrivent dans Mailpit (http://localhost:54324), et `npx supabase db reset` est à proscrire.
