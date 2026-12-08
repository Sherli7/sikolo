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

## Textes

Tous les textes du site sont dans `messages/fr.json`. Ceux qui ne sont pas repris mot pour mot du mémoire sont listés dans [`docs/textes-reformules.md`](docs/textes-reformules.md).
