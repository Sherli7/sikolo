# Diagnostic express : décisions et points reportés

Choix faits pendant la réalisation (branche `diagnostic-express`, décembre 2026), avec ce qu'ils coûtent s'ils sont faux.

## Décisions

- **Setup** : branche diagnostic-express dans le dépôt, sans worktree — même choix qu'aux phases 1 et 2 — coût si faux : nul.
- **Task 1** : forme punycode attendue corrigée en xn--universit-j4a.cm (valeur du plan devinée, la norme URL donne j4a) — coût si faux : nul.
- **Task 2** : test ajouté pour une IP interne littérale (169.254.169.254, [::1]) et un nom résolu en interne (localhost) — la redirection vers 127.0.0.2:port du plan est refusée par la règle de port avant la vérification d'IP — coût si faux : nul.
- **Task 2** : hotesDeTest prend Record<string, string|undefined> au lieu de NodeJS.ProcessEnv — NODE_ENV y est obligatoire pour TypeScript — coût si faux : nul.
- **Task 2** : dureeMs = temps jusqu'aux en-têtes du dernier saut (premier octet de la page finale) — coût si faux : esthétique.
- **Task 3** : une icône de réseau sans lien (href « # » ou javascript:) est reconnue par sa classe, son titre ou son image — c'est le cas relevé par le tableau 1 (icônes non fonctionnelles) — coût si faux : une icône non reconnue n'est pas signalée.
- **Task 3** : www.exemple.cm et exemple.cm comptent comme le même site pour les liens internes — coût si faux : nul.
- **Task 4** : lire reçoit la méthode (url, "GET"|"HEAD") — le plan demande HEAD puis GET sur 405, impossible avec (url) seul — coût si faux : nul.
- **Task 4** : autres 4xx (400…) = refuse (non vérifié) ; trop_lourd = ok (le lien répond) ; redirections en boucle = refuse — le plan ne les classait pas ; jamais « cassé » sans 404/410/DNS — coût si faux : un lien réellement cassé noté « non vérifié ».
- **Task 5** : textes rangés en niveaux (constats.connexion.https) — next-intl lit les points comme des niveaux — coût si faux : nul.
- **Task 5** : plateformes et moyens transmis en codes (facebook,x), mis en mots à l'affichage depuis fr.json — tous les textes restent dans fr.json — coût si faux : nul.
- **Task 5** : ajout de moteurs.titre_generique (limite) pour un titre « Accueil », « Home »… — la spec demande un titre « non générique » ; le plan n'avait pas de clé — coût si faux : une limite discutable sur un titre court.
- **Task 5** : critère « aucun » affiché « Information » pour le temps de réponse — coût si faux : esthétique.
- **Task 5** : un lien de réseau en délai compte « non vérifié » avec les refus — coût si faux : nul.
- **Task 6** : ResultatDiagnostic porte aussi detail (vide, protocole, port…) pour un message d'erreur précis sur le champ — coût si faux : nul.
- **Task 6** : liens de réseaux vérifiés avant les liens internes dans la limite de 20 — coût si faux : nul.
- **Task 6** : .env.local reçoit un sel local aléatoire (DIAGNOSTIC_SEL) — nécessaire aux tests ; .env.example documente la variable vide — coût si faux : nul.
- **Task 7** : le préremplissage du contact accepte toute adresse http(s) de 300 caractères au plus (pas normaliserAdresse) — le navigateur ignore les hôtes de test ; ce n'est que du texte dans un champ que le visiteur relit — coût si faux : nul.
- **Task 7** : sans en-tête x-forwarded-for (serveur local), tous les visiteurs partagent l'empreinte « inconnue » — sur Vercel l'en-tête est toujours présent — coût si faux : limite commune en local.
- **Task 7** : tableau à partir de 640 px, fiches en dessous (deux rendus, un seul visible) — coût si faux : esthétique.
- **Task 7** : task-done 7 reporté — Docker (Supabase local) arrêté, la limite d'essais renvoie « serveur » ; les 33 tests e2e étaient verts avant l'arrêt — à relancer quand Docker répond.
- **Task 8** : dans lacunaire.html, « Formations » n'est pas testé non relevé mais « composantes » l'est — le lien /presentation n'est pas une formation, mais le plan faisait dépendre le test d'un mot absent du fixture ; même couverture — coût nul.
- **Task 8** : les dates sont lues dans structuredText (blocs séparés) — avec .text, « Actualités</h2><p>10/08/2026 » collait les mots aux chiffres — coût si faux : une date manquée.
- **Task 8** : un lien vers un réseau refusé (non vérifié) compte comme présent dans le plan cible — le lien existe, seul le contrôle a été refusé — coût si faux : un faux « Présent ».
- **Task 9** : commit avant le passage des tests e2e (Docker arrêté) — tsc, lint et tests unitaires verts ; task-done 7 et 9 attendent la relance de Docker — coût si faux : un correctif de plus après les e2e.
- **Final** : « mesuré depuis l'Europe » alors que la région Vercel n'est pas fixée — à trancher à la mise en ligne (région du projet Vercel, maxDuration) — coût si faux : texte inexact sur la mesure.
- **Final** : pages anti-robots servies en 200 et différences HEAD/GET laissées en l'état — cas rares, Cloudflare/Sucuri répondent 403 — coût si faux : constats sur une page de défi.
- **Final** : confiance dans x-forwarded-for valable sur Vercel seulement — hébergement prévu sur Vercel — coût si faux : limite par visiteur contournable ailleurs.

## Corrections issues de la relecture finale

- connexion coupée après les en-têtes (lecture bloquée) — « échoue sans attendre quand la connexion est coupée pendant la lecture » RED→GREEN, suite 160/160
- faux « Présent » du plan cible (domaine, liens externes, faux amis) — « ne prend pas le domaine ni les mots voisins pour des éléments du plan » RED→GREEN, suite 160/160
- (re-gradé Important : faux « Présent ») langues « Présent » sans version anglaise — « n'exige une version anglaise… » RED→GREEN, suite 160/160
- (re-gradé Important : faux « Présent ») date du jour du gabarit — « ignore la date du jour affichée par le gabarit » RED→GREEN, suite 160/160
- (re-gradé Important : « jamais d'erreur brute ») exception imprévue — « une exception imprévue devient une erreur serveur » RED→GREEN, suite 160/160

## Points mineurs reportés

- adresse affichée en punycode (xn--…) au lieu de l'unicode.
- « trop d'essais » affiché aussi quand la limite globale (200/h) est atteinte ; IPv6 d'un même /64 contourne la limite par visiteur.
- empreintes effacées à l'appel suivant, pas exactement à 24 h (nuancer la page de confidentialité ou pg_cron).
- messages imprécis pour trop_lourd / trop de redirections et pour les liens non vérifiés (401/403, au-delà de 20).
- recherche par lien « rechercher » non repérée ; dates mm/jj/aaaa des sites anglophones lues à l'envers.
- test e2e du double clic ne compte pas les analyses envoyées.
- IP ::/96, 2002::/16, 2001::/32 non refusées (risque faible, AAAA seulement).
- constat langue — hreflang x-default compté comme une version.
