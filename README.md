# SIKOLO Agence Conseil — plateforme web

Site public et, à terme, espace agence de SIKOLO Agence Conseil.
Cadrage : [`docs/cadrage-phase-0.md`](docs/cadrage-phase-0.md).

## Prérequis

- Node.js 24 et npm
- Docker Desktop (pour Supabase en local)

## Démarrer en local

```bash
npm install
npx supabase start          # démarre Supabase en local (Docker)
cp .env.example .env.local  # puis y reporter l'URL, la clé « anon » et la clé « service_role »
                            # (`npx supabase status -o env` : API_URL, ANON_KEY, SERVICE_ROLE_KEY)
npx supabase db reset       # applique les migrations et les données initiales
npm run dev                 # http://localhost:3000
```

Ensuite, au quotidien : `npm run demarrer` ouvre Docker Desktop, démarre la base et lance l'application. Il installe les dépendances s'il en manque, et s'arrête avec un message si `.env.local` n'existe pas encore.

## Commandes

| Commande | Rôle |
|---|---|
| `npm run lint` | Analyse statique |
| `npm run build` | Build de production |
| `npm test` | Tests unitaires |
| `npm run test:db` | Tests des règles d'accès (Supabase local démarré) |
| `npm run test:e2e` | Tests de bout en bout (Playwright) |
| `npm run admin:inviter -- <email> "<nom>"` | Invite le premier administrateur de l'espace agence |

## Espace agence (`/espace`)

Les comptes se créent par invitation : l'administrateur saisit nom, adresse et rôle, la personne reçoit un lien et choisit son mot de passe. Personne ne pouvant inviter le tout premier administrateur, `npm run admin:inviter` s'en charge (clé `SUPABASE_SERVICE_ROLE_KEY` de `.env.local`).

En local, aucun e-mail ne part : Supabase les intercepte dans la boîte de test Mailpit, http://127.0.0.1:54324.

Ce que fait chaque rôle :

| | Administrateur | Consultant |
|---|---|---|
| Demandes | toutes : tri, assignation, qualification, conversion en mission, suppression des demandes sans suite | celles qui lui sont assignées (avant conversion) |
| Institutions et contacts | toutes ; création et modification | celles où il a une mission ; lecture seule |
| Missions | toutes ; création, attribution, réouverture | les siennes : étape, dates, clôture |
| Notes internes et journal | partout | sur son périmètre ; chacun ne modifie que ses notes |
| Utilisateurs, paramètres | oui | non |

Toutes ces règles sont appliquées par la base (RLS et déclencheurs), pas seulement par l'interface : `npm run test:db` les vérifie rôle par rôle. Une mission suit les onze étapes du parcours client, regroupées en quatre phases ; un abandon exige un motif et seule l'administration rouvre une mission close.

Les paramètres (coordonnées, réseaux, tarifs, affichage des tarifs) s'appliquent **immédiatement** au site public : chaque enregistrement invalide l'étiquette de cache concernée (`updateTag`). Le test de bout en bout des paramètres tourne dans un projet Playwright à part, après les autres, car il modifie ces réglages partagés.

En ligne, avant d'inviter de vraies personnes : brancher un service d'envoi d'e-mails (SMTP, par exemple Resend) et un domaine vérifié dans les réglages Auth du projet Supabase, désactiver les inscriptions libres, reprendre les modèles d'e-mails de `supabase/templates/` et autoriser l'adresse `https://<domaine>/espace/auth/confirmer` dans les URL de redirection.

Les limites d'authentification de `supabase/config.jsonc` (`auth.rate_limit` : 1 000 connexions et 1 000 vérifications par 5 minutes, 200 e-mails par heure) sont relevées pour les tests locaux. Ne les recopiez pas en ligne : gardez les valeurs par défaut de Supabase (Authentication → Rate Limits), et ne relevez que le nombre d'e-mails par heure, selon le service d'envoi.

## Textes

Tous les textes du site sont dans `messages/fr.json`. Ceux qui ne sont pas repris mot pour mot du mémoire sont listés dans [`docs/textes-reformules.md`](docs/textes-reformules.md).

## Formulaire de contact et sécurité des pages

- **Limite d'envois** : 5 demandes par visiteur et par heure, 100 au total. Le dépôt passe par la fonction `deposer_demande`, réservée au serveur : il faut `SUPABASE_SERVICE_ROLE_KEY` et `DIAGNOSTIC_SEL`. La reconnaissance du visiteur est fiable sur Vercel seulement.
- **En-têtes de sécurité** : `src/lib/entetes-securite.ts`, envoyés avec toutes les pages. Toute nouvelle source extérieure (vidéo, carte, mesure d'audience) doit y être ajoutée, sinon le navigateur la bloque.

## Suppression des demandes après 12 mois

Chaque nuit à 2 h UTC, la base supprime les demandes classées sans suite depuis 12 mois, avec leurs notes (tâche `supprimer-demandes-echues`, extension `pg_cron`, créée par la migration). Passages : `select * from cron.job_run_details order by start_time desc;`.

## Diagnostic express

La page publique `/diagnostic-express` lit la page d'accueil d'un site (adresse saisie par le visiteur) et affiche des constats automatiques tirés de la grille d'analyse du site web : appui, limite, à noter ou non vérifié. Pas d'intelligence artificielle, rien d'enregistré sur l'adresse ni le résultat.

- **Type de site** : le visiteur choisit le type (enseignement, organisme public, entreprise, association, plateforme) ; le plan attendu en dépend (`src/lib/diagnostic/types-site.ts`). Les constats, eux, sont les mêmes pour tous.
- **Aperçu** : la page d'accueil est redessinée avec les propres textes du site (nom, description, menu, actualités, coordonnées) et sa charte relevée : couleurs (`theme-color`, sinon les plus fréquentes, gris écartés), police (fichier de 300 Ko au plus) et logo (200 Ko au plus, type vérifié sur les octets). Police et logo sont renvoyés en adresses `data:` : le navigateur du visiteur ne contacte jamais le site analysé. Le texte de l'en-tête est noir ou blanc selon le meilleur contraste, sinon le fond reprend le bleu SIKOLO.
- **Sécurité** : seules les adresses publiques sont lues (réseaux internes refusés, redirections revérifiées), avec des limites de temps (15 s), de taille (2 Mo) et de liens vérifiés (20).
- **Limite d'essais** : 5 analyses par visiteur et par heure, 200 au total. Le visiteur est reconnu par une empreinte (SHA-256) de son adresse IP, salée par `DIAGNOSTIC_SEL` (`.env.local`, valeur longue et aléatoire, serveur uniquement), conservée 24 h.
- **Tests** : les tests de bout en bout analysent un faux site local (`tests/e2e/faux-site/serveur.mjs`, port 3201). Cette seule exception au refus des adresses internes passe par `DIAGNOSTIC_HOTES_TEST` et `SIKOLO_E2E`, et n'est jamais active sur Vercel.

## Premier jet par l'IA (phase 5)

Dans l'onglet Rapport, l'équipe peut demander un premier jet de la synthèse ou de la conclusion (`src/lib/ia/`, `src/lib/audit/actions-ia.ts`).

- **Clé** : `ANTHROPIC_API_KEY` dans `.env.local`, serveur uniquement (jamais `NEXT_PUBLIC_`). Sans clé, les boutons n'apparaissent pas.
- **Modèle** : `claude-opus-5-5`, effort `medium`, repli automatique en cas de refus (`fallbacks: "default"`).
- **Accord** : colonne `missions.ia_autorisee`, modifiable par l'administration seule ; la fonction `demander_premier_jet` vérifie l'accord, le périmètre et l'état de la mission avant tout envoi, et journalise la demande.
- **Données** : `extraireDonneesIa` n'envoie ni captures, ni institution, ni noms, ni identifiants.
- **Tests** : aucun appel au vrai service. Les tests de bout en bout utilisent une IA simulée (`SIKOLO_E2E=1` et `SIKOLO_IA_SIMULEE=1`, posés par `playwright.config.ts`).
