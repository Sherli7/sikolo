# Diagnostic express : tout type de site et aperçu aux couleurs du site

Date : 28 décembre 2026. Conception approuvée par l'utilisatrice le 28 décembre 2026. Complète `2026-12-09-diagnostic-express-design.md` et remplace, dans la page de résultat, la section « Comment un site institutionnel devrait se présenter » (plan cible annoté du 14 décembre).

## Pourquoi

Essai de l'utilisatrice sur allobayeur237.com, une plateforme de location (logements, terrains, véhicules). Deux défauts :

1. L'outil a jugé ce site avec la grille d'une université (formations, bibliothèque, vie étudiante) : rien de cela n'a de sens pour une plateforme de location.
2. Le plan cible annoté reste abstrait. Elle veut voir **à quoi ressemblerait le site analysé, bien présenté, à partir de ce qu'il montre déjà**, et **avec sa propre charte graphique** (logo, couleurs, polices).

## Décisions de l'utilisatrice (28 décembre 2026)

- Le diagnostic sert à **tout type de site**, plus seulement aux institutions.
- Le **visiteur choisit le type** de son site dans le formulaire (l'outil ne le devine pas).
- L'aperçu est construit **avec le propre contenu du site**, lu dans son code (page d'accueil et feuilles de style), **sans navigateur sur le serveur et sans IA**.
- L'aperçu **reprend la charte graphique** du site : logo, couleurs, polices.

## Objectifs, non-objectifs, anti-objectifs

**Objectifs**
- Un formulaire qui demande l'adresse et le type de site.
- Un plan cible propre à chaque type (éléments attendus, repérage par mots-clés).
- Un aperçu de page d'accueil réorganisée, aux couleurs, polices et logo du site, rempli avec ses vrais textes ; chaque élément attendu porte son marquage (Présent, À améliorer, Non relevé).

**Non-objectifs**
- Lire les sites dessinés par JavaScript (allobayeur237.com est une application Flutter) : l'aperçu montre alors la charte et le peu de texte disponible, et le dit. Un navigateur sur le serveur pourra venir plus tard.
- Reproduire le site à l'identique ou en proposer une maquette complète : l'aperçu montre l'ordre et les éléments attendus, pas une refonte.
- Juger la qualité de la charte (harmonie, lisibilité des couleurs du site).

**Anti-objectifs** (ce qui serait un échec même si cela marche)
- Inventer du contenu : tout texte de l'aperçu vient du site, ou est un emplacement marqué « à ajouter ».
- Une page de résultat moins accessible : l'aperçu ne doit faire apparaître aucune violation grave ou critique d'axe, quelles que soient les couleurs du site.
- Enregistrer quoi que ce soit : ni l'adresse, ni le résultat, ni le logo, ni les polices (règle actuelle maintenue).
- Ouvrir la page aux contenus extérieurs : le navigateur du visiteur ne charge rien depuis le site analysé ni depuis un service tiers (en-têtes de sécurité du 28 décembre maintenus).

## Approches envisagées

1. **Contenu et charte lus dans le code du site** — retenue par l'utilisatrice. Rapide (quelques lectures de plus), rien d'inventé, pas d'IA. Limite : un site dessiné par JavaScript donne peu de texte.
2. **Vrai navigateur sur le serveur** — voit tout, même les sites JavaScript, et relève les couleurs et polices réellement affichées. Écartée pour l'instant : 10 à 20 s de plus par analyse, hébergement plus lourd, plus fragile.
3. **Aperçu rédigé par l'IA** — écartée : sur le site public, aucun humain ne relit le résultat avant affichage, contraire à la règle de l'utilisatrice sur l'IA.

## Ce que voit le visiteur

### Formulaire

Un champ obligatoire « Type de site », liste déroulante, sous l'adresse. Sans choix, l'erreur s'affiche sur ce champ, comme pour l'adresse. Cinq types :

| Code | Libellé proposé |
|---|---|
| `enseignement` | Établissement d'enseignement ou de formation |
| `public` | Administration ou organisme public |
| `entreprise` | Entreprise ou commerce |
| `association` | Association ou ONG |
| `plateforme` | Plateforme ou application en ligne |

Le type ne change ni la lecture du site ni les constats techniques : il ne règle que le plan cible et l'aperçu.

### Section « Aperçu de votre page d'accueil, bien présentée »

Remplace la section du plan cible annoté, à la même place (entre les constats et « Ce que ce diagnostic ne regarde pas »). Elle contient, dans l'ordre :

1. Un titre, une phrase d'introduction et la règle « Non relevé ne veut pas dire absent » (reprise).
2. La charte relevée, en clair : couleurs (pastilles avec leur code), police, logo ; ou « non relevé » pour chaque part.
3. Le décompte des marquages (repris).
4. L'aperçu : une page d'accueil dessinée aux couleurs du site, découpée selon les quatre questions de Hardy et Palermo plus la cinquième zone du type.

Croquis pour allobayeur237.com (type « plateforme ») :

```
┌─ bandeau couleur principale #2e7d6b ────────────────────────┐
│ [logo]  Allobayeur237   Nom [Présent] · Logo [Non relevé]    │
│ Menu : à ajouter                          [Non relevé]       │
│ « Allobayeur237 facilite la recherche, la publication et la  │
│   gestion de biens à louer au Cameroun… »                    │
├──────────────────────────────┬───────────────────────────────┤
│ Que peut m'offrir ce site ?  │ Qu'y a-t-il de neuf ?         │
│ Annonces : à ajouter         │ Nouveautés : à ajouter        │
│ Fonctionnement : à ajouter   │                               │
├──────────────────────────────┴───────────────────────────────┤
│ Quels chemins puis-je emprunter ? Recherche · Contact …      │
├──────────────────────────────────────────────────────────────┤
│ Services : Publier une annonce · Aide · Réseaux sociaux …    │
└──────────────────────────────────────────────────────────────┘
```

Chaque bloc :
- **Présent** : montre le vrai texte du site (intitulé du lien trouvé, phrase de description, titres d'actualités, adresse e-mail et téléphone).
- **À améliorer** : montre le vrai texte et la raison (reprise des précisions actuelles, par exemple la date de la dernière actualité).
- **Non relevé** : emplacement en pointillés, avec le nom de l'élément et « à ajouter ».

Le marquage est toujours écrit en toutes lettres, jamais porté par la seule couleur.

### Phrase pour un site dessiné par JavaScript

Si la page a moins de 200 caractères de texte visible (règle actuelle), l'aperçu affiche la charte relevée et une phrase : la page affiche son contenu par JavaScript, que l'outil ne lit pas, d'où les nombreux emplacements « à ajouter ». (Texte à rédiger et à valider.)

## Plans cibles par type [validés par l'utilisatrice le 28 décembre 2026]

Les quatre premières zones (questions de Hardy et Palermo) valent pour tous les types. Le titre de la cinquième zone devient « Services et ouverture » pour tous. Les éléments marqués « commun » gardent leur repérage actuel.

| Zone | Commun à tous les types |
|---|---|
| Où suis-je ? | Nom dans le titre · Logo · Langue déclarée et version anglaise |
| Qu'y a-t-il de neuf ? | Actualités (ajouter « blog », « nouveautés » aux mots-clés) · Actualité de moins de trois mois |
| Quels chemins puis-je emprunter ? | Menu · Recherche dans le site · Plan du site · Contact et plan d'accès |
| Services et ouverture | Réseaux sociaux |

Éléments propres à chaque type (mots-clés proposés, ajustables) :

| Type | Que peut m'offrir ce site ? | Services et ouverture (en plus des réseaux sociaux) |
|---|---|---|
| Enseignement | Présentation ; composantes ; formations (repérages actuels) | Ouverture internationale ; débouchés et orientation ; vie des étudiants ; inscription en ligne ; bibliothèque en ligne (repérages actuels) |
| Public | Présentation et missions (« missions », « attributions », « organigramme », « mot du ministre / directeur ») ; services et démarches (« démarches », « services », « procédures », « formalités ») ; documents officiels (« textes », « lois », « décrets », « arrêtés », « formulaires », « téléchargements ») | Démarches en ligne (« en ligne », « e-services », « téléservices », « rendez-vous ») ; accueil du public (« horaires », « accueil du public », « nous rencontrer ») ; appels d'offres et recrutements (« appels d'offres », « marchés publics », « recrutement », « concours ») |
| Entreprise | Présentation (« à propos », « qui sommes-nous », « notre histoire », « notre équipe ») ; produits ou services (« produits », « services », « solutions », « nos offres », « boutique ») ; prix (« tarifs », « prix », « devis ») | Commande ou devis en ligne (« commander », « panier », « demander un devis ») ; références et avis (« références », « clients », « témoignages », « avis ») ; recrutement (« recrutement », « carrières », « offres d'emploi », « rejoignez-nous ») |
| Association | Présentation et mission (« qui sommes-nous », « notre mission », « nos valeurs », « à propos ») ; actions et projets (« actions », « projets », « programmes », « nos réalisations ») ; résultats et rapports (« rapports », « rapport annuel », « bilan », « impact ») | Don (« faire un don », « soutenir », « donate ») ; adhésion et bénévolat (« adhérer », « devenir membre », « bénévole », « s'engager ») ; partenaires (« partenaires », « ils nous soutiennent ») |
| Plateforme | Fonctionnement (« comment ça marche », « fonctionnement », « à propos », « découvrir ») ; offres ou annonces (« annonces », « catalogue », « offres », « explorer », « parcourir ») ; application à télécharger (liens vers Google Play ou l'App Store, « télécharger l'application ») | Compte (« inscription », « connexion », « créer un compte », « se connecter ») ; publier ou déposer (« publier », « déposer », « proposer », « vendre ») ; aide (« aide », « FAQ », « questions fréquentes », « assistance ») ; conditions et confidentialité (« conditions d'utilisation », « CGU », « confidentialité ») |

Repérage : même mécanisme qu'aujourd'hui (texte, `title`, `aria-label` et chemin interne des liens, titres `h1`–`h3`, sans accents ni casse ; faux amis exclus). Pour « application à télécharger », le domaine du lien compte (`play.google.com`, `apps.apple.com`), par exception à la règle « jamais le domaine d'un lien externe ».

## Charte graphique : ce qui est relevé, et comment [mon choix, sauf mention]

**Sources lues** : la page d'accueil (déjà lue) et au plus **2 feuilles de style** liées (`<link rel="stylesheet">`, dans l'ordre de la page, même site ou non), plus les blocs `<style>` et attributs `style` de la page. Au plus 300 Ko par feuille. Lues par la lecture sûre existante, dans le budget de 20 s, en parallèle avec la vérification des liens.

**Couleurs**
- Couleur principale : `<meta name="theme-color">` si présente, sinon la couleur saturée la plus fréquente dans les déclarations `background`, `background-color`, `color`, `border-color` et les variables CSS (`--…`).
- Une ou deux couleurs secondaires : les suivantes en fréquence, assez éloignées de la principale.
- Écartées : blancs, noirs, gris (saturation faible), transparences.
- Formats lus : `#rgb`, `#rrggbb`, `rgb()`, `rgba()`, `hsl()`. Les couleurs nommées (`red`…) sont ignorées.

**Police**
- La première famille déclarée pour `body` ou `html`, sinon la plus fréquente dans les `font-family`. Les familles génériques et système (`sans-serif`, `Arial`, `system-ui`…) ne comptent pas comme police propre au site.
- Le fichier de la police (`@font-face`, ou feuille Google Fonts liée) est téléchargé par le serveur : un seul fichier, **woff2, woff, TTF ou OTF, 300 Ko au plus**, graisse normale. Il est servi au navigateur dans la réponse (adresse `data:`), jamais chargé depuis le site ni depuis Google.
- Si le fichier n'est pas trouvé ou trop lourd : la police de remplacement générique la plus proche (avec ou sans empattement), et la charte indique le nom de la police du site.

**Logo**
- Le logo affiché vient de la charte ; le marquage de l'élément « Logo » suit la règle actuelle (un logo trouvé seulement dans `apple-touch-icon` ou `og:image` ne le rend pas « Présent »).
- Image repérée comme aujourd'hui (image d'en-tête, ou `alt`, `src`, `class` contenant « logo »…), à défaut `apple-touch-icon` ou `og:image`.
- Téléchargée par le serveur, **200 Ko au plus**, PNG, JPEG, WebP ou SVG (type vérifié sur les premiers octets, pas sur l'extension), servie en `data:`.

**Lisibilité (exigence d'accessibilité)** : le texte de l'aperçu n'est pas écrit dans les couleurs du site. Sur chaque fond, l'outil choisit le noir ou le blanc selon le meilleur contraste (au moins 4,5:1). Si une couleur du site ne permet aucun des deux, elle ne sert qu'aux bordures et aux pastilles.

**En-têtes de sécurité** : ajouter `data:` à `font-src` (les images l'acceptent déjà). Rien d'autre ne change.

**Ce qui est envoyé au navigateur** : le résultat grandit du logo et de la police (au plus 500 Ko de plus). Rien n'est enregistré.

## Contenu repris du site [mon choix]

- Nom : celui retenu par le constat du nom (`releverNoms`), sinon le titre de la page.
- Description : `meta description`, sinon `og:description`. Coupée à 300 caractères.
- Menu : jusqu'à 7 intitulés de liens internes du `nav` ou du `header`.
- Éléments présents : l'intitulé du premier lien ou titre qui a déclenché le repérage (coupé à 60 caractères).
- Actualités : jusqu'à 3 titres (`h2`–`h4` ou liens) situés après le titre de section qui a déclenché « Actualités », avec leur date si elle est repérée.
- Contact : adresses e-mail et numéros des liens `mailto:` et `tel:` (au plus un de chaque).
- Tout texte repris est affiché comme texte (jamais comme HTML).

## Textes à rédiger et à soumettre à l'utilisatrice

- Libellé, aide et erreur du champ « Type de site » ; les cinq libellés.
- Titre, introduction et phrase JavaScript de la nouvelle section ; libellés de la charte ; « à ajouter ».
- Libellés des nouveaux éléments par type ; titre « Services et ouverture ».
- Textes qui supposent une institution, à rendre neutres (« structure » ou nom du type) : `page.meta.description`, `page.intro`, `page.aide` (« www.mon-universite.cm »), `aspects.nom`, `constats.nom.*` (« L'institution est nommée… »), `projection.elements.nom`, `projection.elements.presentation`.

## Décisions prises à la relecture [mon choix]

- **Site dessiné par JavaScript** : la règle actuelle des marquages ne change pas (tout « Non relevé » sauf le nom et les langues). La charte, le logo et la description lus dans `<head>` servent seulement à l'affichage de l'aperçu ; ils ne changent ni les marquages ni le décompte.
- **Constats** : le type ne change aucun constat. `nom.ts` n'est pas modifié : sur allobayeur237.com, le nom de marque est déjà reconnu (« Allobayeur237 », cohérent entre titre, nom du site et logo). Seuls les textes qui disent « institution » deviennent neutres.
- **Google Fonts** : l'outil garde son agent identifié (`SIKOLO-diagnostic-express`) ; Google lui sert souvent du TTF. TTF et OTF sont donc acceptés, jusqu'à 300 Ko ; au-delà, police de remplacement.
- **Type « enseignement »** : il reprend les repérages actuels, à deux écarts près, voulus pour tous les types : « blog » et « nouveautés » comptent comme actualités, et la cinquième zone s'intitule « Services et ouverture ». Les tests actuels sont adaptés en conséquence.
- **Validation** : la construction part des plans par type et des textes validés par l'utilisatrice. Les plans sont rangés dans une seule table de données, facile à ajuster ensuite.

## Tests attendus

- Unitaires : extraction de la charte (exemples HTML et CSS avec `theme-color`, variables CSS, `rgb()`, `@font-face`, Google Fonts, police générique seule, gris seuls) ; choix noir ou blanc ; plan cible de chaque type sur un exemple par type ; type absent ou inconnu refusé ; tailles maximales du logo et de la police ; type de fichier vérifié sur les octets.
- Bout en bout : le faux site de test sert une feuille de style, une police et un logo ; le parcours vérifie le choix du type, l'aperçu, les marquages écrits et aucune violation grave d'axe ; le résultat d'un site dessiné par JavaScript montre la phrase dédiée.
- Les tests actuels du plan cible sont adaptés au nouveau titre et aux types.

## Laissé au constructeur

- Le découpage en fichiers (extraction de la charte, plans par type, composant d'aperçu).
- L'extension de la lecture sûre pour rendre des octets (logo, police) avec les mêmes protections (adresses privées refusées, redirections contrôlées, taille maximale).
- Le calcul exact de la saturation et de l'écart entre couleurs.
- La disposition sur mobile : les zones s'empilent, comme le plan actuel.
