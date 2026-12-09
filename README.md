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

En ligne, avant d'inviter de vraies personnes : brancher un service d'envoi d'e-mails (SMTP, par exemple Resend) et un domaine vérifié dans les réglages Auth du projet Supabase, désactiver les inscriptions libres, reprendre les modèles d'e-mails de `supabase/templates/` et autoriser l'adresse `https://<domaine>/espace/auth/confirmer` dans les URL de redirection.

## Textes

Tous les textes du site sont dans `messages/fr.json`. Ceux qui ne sont pas repris mot pour mot du mémoire sont listés dans [`docs/textes-reformules.md`](docs/textes-reformules.md).
