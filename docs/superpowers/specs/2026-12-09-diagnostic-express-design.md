# Diagnostic express d'un site — conception

Date : 2026-12-09 · Branche : `diagnostic-express` (depuis `main`) · Statut : à valider par l'utilisatrice

## Intention

Un visiteur du site public (par exemple la personne chargée de la communication d'une université) colle l'adresse du site de son institution et obtient **immédiatement, à l'écran**, un premier diagnostic. Le but (supposition, non dit par l'utilisatrice) : montrer en quelques secondes ce que SIKOLO sait voir, et amener le visiteur à demander un vrai diagnostic.

Décidé avec l'utilisatrice :
- public visé : visiteur du site public ;
- résultat immédiat à l'écran (pas d'envoi différé relu par l'agence) ;
- approche A : notre serveur lit la page, sans navigateur et sans service extérieur.

## Objectifs

- Un formulaire d'une seule question (« Adresse du site ») et un résultat en moins de 15 s.
- Des constats tirés de la grille d'analyse du site web institutionnel (tableau 1 du chapitre 2) : pour chaque aspect, le **constat**, son **appréciation** et le **critère de référence**.
- Quatre appréciations : **Appui** ; **Limite** ; **À noter** (vu, sans jugement : redirection vers un autre domaine, aucun lien vers un réseau social, aucune image, une seule langue…) ; **Non vérifié** (nous n'avons pas pu voir : délai, refus, contenu chargé par JavaScript), toujours avec la raison.
- Le mot « nature » n'est pas employé : sur la page « Notre méthode », il désigne déjà le fait observé, la déclaration, la prescription ou la perception. La page précise que tous les constats du diagnostic express sont des **faits observés** par la machine.
- Une liste claire de ce que le diagnostic automatique **ne couvre pas** (ce qui demande un regard humain).
- Un appel « Demander un diagnostic » qui ouvre le formulaire de contact avec le pôle audit présélectionné et l'adresse analysée déjà écrite dans le besoin.

## Non-objectifs

- Pas d'intelligence artificielle : ni rédaction, ni analyse (règle du cahier des charges : aucune IA avant que les phases 1 à 3 fonctionnent, et toute sortie d'IA est relue par une personne).
- Pas de note globale ni de score sur 100 : le mémoire classe des constats, il ne note pas.
- Pas d'analyse de plusieurs pages en profondeur, ni des comptes de réseaux sociaux eux-mêmes.
- Pas de rapport PDF ni d'envoi par e-mail.
- Pas d'enregistrement de l'adresse analysée ni du résultat.

## Anti-objectifs (échec même si « ça marche »)

- Le site sert de relais pour attaquer d'autres machines : lecture d'adresses internes (réseau privé, `localhost`, métadonnées du cloud) ou envoi massif de requêtes vers un site tiers.
- Un constat faux présenté comme sûr. Un site construit entièrement en JavaScript, un refus d'accès, un délai dépassé doivent produire « non vérifié » avec la raison, jamais une « limite » inventée.
- Le visiteur confond cet outil avec le **diagnostic initial** payant (§ 4.1). Le nom et le texte de la page le distinguent explicitement.
- Le texte de la page sur l'institution analysée est affiché tel quel sans échappement (injection).

## Contraintes

- Cahier des charges : RLS sur toute table ; secrets côté serveur seulement ; la clé `service_role` reste dans `src/lib/supabase/admin.ts` ; textes en français dans `messages/fr.json` ; garde de phase 1 (ni « mémoire », ni « hypothèse », ni « à confirmer », ni le nom de l'université étudiée) ; WCAG 2.1 AA ; textes non repris mot pour mot du mémoire consignés dans `docs/textes-reformules.md` et soumis à validation.
- Stack existante : Next.js 16 (`cacheComponents`), Server Actions avec `useActionState`, Zod 4, next-intl, Supabase local, Vitest (unitaires et base), Playwright avec axe.
- Hébergement prévu sans navigateur côté serveur (même raison que le choix du PDF en phase 3).

## Approches envisagées

| | Approche | Pour | Contre |
|---|---|---|---|
| **A (choisie)** | Le serveur télécharge le HTML de la page d'accueil et l'analyse | Rapide, aucun tiers, colle à la grille du mémoire, tourne sur l'hébergement prévu | Un site 100 % JavaScript paraît presque vide (signalé comme tel) |
| B | Navigateur sans tête côté serveur (Chromium) | Rendu réel, contrôle d'accessibilité complet | Lourd, 10–30 s, incompatible avec l'hébergement prévu |
| C | API Google PageSpeed Insights | Notes reconnues | 10–30 s, clé et quotas, dépendance à Google, notes génériques hors grille |

L'utilisatrice a choisi A. C pourra compléter A plus tard (notes de vitesse).

## Parcours du visiteur

```
/diagnostic-express
  Diagnostic express de votre site
  [texte : automatique, gratuit, ne remplace pas le diagnostic initial]
  Adresse du site [ https://www.exemple.cm        ] [Analyser le site]

  → pendant l'analyse : « Analyse en cours… » (bouton désactivé, annonce aux lecteurs d'écran)

  Résultat pour www.exemple.cm  (analysé le 9 décembre 2026 à 14 h 05)
  Appuis (n) · Limites (n) · À noter (n) · Non vérifiés (n)   ← simple décompte, pas une note
  ┌ Aspect                 Constat                                 Appréciation Critère
  │ Sécurité de la connexion  Le site s'ouvre en https              Appui    Cohérence et standards
  │ Réseaux sociaux        2 icônes ne mènent nulle part (lien « # ») Limite   Cohérence / gestion des erreurs
  │ …
  Ce que ce diagnostic ne regarde pas : qualité éditoriale, cohérence de l'identité,
  actualisation, organisation de la communication (qui décide, avec quels moyens)…
  [Demander un diagnostic]  → /contact?pole=audit&site=https%3A%2F%2Fwww.exemple.cm
```

Sur mobile (360 px), le tableau devient une liste de fiches (aspect, constat, nature, critère), sans défilement horizontal.

## Vérifications (première version)

Toutes portent sur la **page d'accueil** atteinte après redirections. Les critères reprennent ceux du tableau 1 ; quand aucun ne convient, c'est signalé « (mon choix) ».

| Aspect | Ce qui est vérifié | Appui | Limite | Critère |
|---|---|---|---|---|
| Sécurité de la connexion | Adresse finale en `https` ; une adresse `http` redirige vers `https` | https | http seul | Cohérence et standards |
| Nom de domaine | L'adresse saisie et l'adresse finale ont le même domaine | même domaine | — (« redirige vers … » : à noter) | Cohérence |
| Ce qu'affichent les moteurs de recherche | `<title>` présent et non générique ; `meta description` présente | les deux | absent ou vide | Qualité du contenu |
| Langue déclarée | Attribut `lang` sur `<html>` ; versions linguistiques (`hreflang` ou liens « English/Français ») | `lang` présent | absent | Cohérence et standards (une seule version linguistique : à noter) |
| Lecture sur téléphone | Balise `viewport` adaptée | présente | absente | Lisibilité |
| Images | Part des images sans texte alternatif (`alt` absent ; `alt=""` accepté comme décoratif) | 0 % | > 0 %, avec le nombre | Lisibilité / exploitabilité des contenus (aucune image : à noter) |
| Coordonnées | Lien `mailto:`, lien `tel:` ou lien vers une page dont le texte ou l'adresse évoque « contact » | au moins un | aucun | Guidage |
| Réseaux sociaux | Liens vers Facebook, Instagram, LinkedIn, X/Twitter, YouTube, TikTok, WhatsApp ; liens vides (`#`, `javascript:`) ; liens cassés (DNS, 404, 410) | plateformes trouvées et liens valides | lien vide ou cassé, avec la plateforme | Cohérence / gestion des erreurs (aucun lien : à noter) |
| Liens internes | Échantillon de 10 liens internes de la page (menu d'abord) : réponse 4xx/5xx (un délai dépassé : non vérifié) | aucun cassé | n cassés, avec leur adresse | Gestion des erreurs (aucun lien interne : à noter) |
| Poids de la page | Taille du HTML (pas le rendu complet) | < 500 Ko (mon choix) | au-delà | Fonctionnement technique (mon choix) |
| Temps de réponse | Temps jusqu'au premier octet, mesuré depuis nos serveurs (Europe) | — | — | Toujours « à noter », avec la mention « mesuré depuis l'Europe » : depuis le Cameroun, l'expérience peut être différente |
| Contenu lisible sans JavaScript | Moins de 200 caractères de texte visible dans le HTML | — | — | « non vérifié » pour les aspects qui dépendent du contenu, avec la raison |

Un réseau social qui répond par un refus (403, 429, 999, page de connexion) est « non vérifié », jamais « cassé » : ces plateformes bloquent souvent les robots.

## Sécurité de la lecture d'adresses

- Seuls `http` et `https`, ports 80 et 443 ; pas d'identifiants dans l'adresse.
- Résolution DNS avant chaque connexion ; refus des adresses privées, de bouclage, locales au lien, multicast, réservées, IPv4 et IPv6 (y compris IPv4 mappées en IPv6 et `169.254.169.254`). La connexion utilise **l'adresse IP vérifiée** (pas de nouvelle résolution entre vérification et connexion).
- 5 redirections au plus, chacune revérifiée.
- Délai : 8 s pour la page d'accueil, 3 s par lien vérifié, 15 s au total ; 2 Mo lus au plus ; `Content-Type` HTML exigé.
- Requêtes de vérification de liens : 20 au plus par analyse, jamais plus de 3 en parallèle vers un même domaine.
- Agent utilisateur explicite : `SIKOLO-diagnostic-express (+<adresse du site>/diagnostic-express)`.
- Le contenu lu n'est jamais rendu comme HTML : seuls des textes extraits (titre, adresses) sont affichés, échappés par React.
- Les tests de bout en bout ont besoin de lire un faux site local. Le contournement de la protection « adresses internes » est réservé aux tests et **impossible en production** (à décider par le bâtisseur, mais vérifié par un test).

## Limitation des essais

- 5 analyses par visiteur et par heure, 200 par heure au total (mon choix).
- Le visiteur est reconnu par une **empreinte** de son adresse IP (hachage avec un sel secret, `DIAGNOSTIC_SEL` dans `.env.local` et `.env.example`), jamais l'adresse IP en clair.
- Table Supabase `essais_diagnostic (empreinte, cree_le)`, RLS activée sans politique ; une fonction appelée seulement par le serveur (`service_role`) enregistre l'essai et dit s'il est permis ; les lignes de plus de 24 h sont supprimées.
- Au-delà de la limite : message clair (« Vous avez fait plusieurs analyses en peu de temps. Réessayez dans une heure. »).

## Intégration au site

- Page `/diagnostic-express`, ajoutée à `PAGES_PUBLIQUES` (donc au sitemap ; le test « six pages publiques » passe à sept).
- Liens : un second bouton sous l'accroche de l'accueil (« Faire un diagnostic express »), un lien dans la page « Notre méthode », et le pied de page. Pas d'ajout au menu principal (mon choix : le menu reste centré sur l'agence).
- Formulaire de contact : lecture de `?site=` comme de `?pole=` (dans le navigateur, sans écraser une saisie) ; le besoin est prérempli par « Site analysé : <adresse> ».
- Page de confidentialité : une phrase sur l'empreinte d'adresse IP conservée 24 h pour limiter les abus.
- Textes nouveaux consignés dans `docs/textes-reformules.md`, marqués « à valider ».

## Décidé par l'utilisatrice

- Visiteur du site public ; résultat immédiat à l'écran ; approche A.

## Mes choix (à vérifier en lisant)

- Nom « Diagnostic express », pour ne pas le confondre avec le diagnostic initial.
- Quatre appréciations (appui, limite, à noter, non vérifié) et le mot « appréciation » au lieu de « nature », déjà pris par la méthode.
- Le temps de réponse est une information (« à noter »), jamais une limite : mesuré depuis l'Europe, il dirait surtout la distance.
- Pas de score global ; un décompte appuis / limites / non vérifiés.
- Liste des vérifications ci-dessus et seuils de poids et de rapidité.
- 5 analyses par heure et par visiteur, 200 au total ; empreinte d'IP conservée 24 h.
- Page hors du menu principal, liée depuis l'accueil, la méthode et le pied de page.

## Laissé au bâtisseur

- Bibliothèque d'analyse HTML (une seule, légère, côté serveur) et mise en œuvre de la connexion à l'IP vérifiée.
- Découpage en modules : validation d'adresse, lecture sûre, analyse (fonction pure testable sur des fichiers HTML d'exemple), présentation.
- Mise en œuvre du contournement réservé aux tests.
- Formulation exacte des constats, dans le registre du site.
