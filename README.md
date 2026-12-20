# Keyhold

Property management for owners, managers and tenants: one app, three views, a tile dashboard each person arranges.

- Architecture: [docs/architecture.md](docs/architecture.md)
- Build plan and phases: [docs/plan/phases.md](docs/plan/phases.md)
- Design prototypes (open in a browser): [docs/design](docs/design)

## Status

Phase 0 (Foundations) is in place: monorepo, PostgreSQL with row level security between organizations, an Express API with role scoping, and the portal shell with the module registry and animated tile dashboard. Tiles marked "Sample until Phase 1" show placeholder figures until their module ships.

## Run it locally

You need Node 22, pnpm 10 and Docker (or Postgres 16+ running locally).

```bash
cp .env.example .env                       # then edit if needed
docker compose -f infra/docker-compose.yml up -d
pnpm install
set -a; source .env; set +a
pnpm db:seed                               # migrates and adds sample data
pnpm --filter @keyhold/api dev             # API on http://localhost:4000
pnpm --filter @keyhold/web dev             # portal on http://localhost:5173
```

Sign in with any seeded account: Alex (manager), Mark (owner), Priya (tenant) or Lee (a manager in a second organization, to see the data walls).

## Renaming the product

The product name, tagline and theme color live in `packages/brand/brand.json`. Change it there and the portal, page title and API logs follow. A test fails if the name is hard coded anywhere in app code.

## Tests

```bash
pnpm test        # needs TEST_DATABASE_URL (a database the tests may wipe)
pnpm typecheck
pnpm build
```

## Layout

| Path | What it is |
| --- | --- |
| `apps/api` | Express + TypeScript API, one folder per domain module |
| `apps/web` | React + Vite portal; `src/registry/modules.tsx` declares every section and tile |
| `packages/db` | SQL migrations, Drizzle schema, `withOrg` data wall wrapper, display IDs |
| `packages/brand` | Product name and theme color (`brand.json`) |
| `packages/contracts` | Zod schemas and types shared by API and portal |
| `infra` | Local Postgres and Redis |
| `docs` | Architecture, plan, design prototypes |
