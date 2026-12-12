# Attendly

Responsive attendance workspace for a single institution. Phase 1 provides the application foundation only; attendance and identity features are delivered in later phases.

## Prerequisites

- Node.js 22 or newer
- pnpm 10 or newer
- Docker Desktop with Compose

Run `pnpm install` once after cloning to generate the root workspace lockfile before setup; commit the resulting `pnpm-lock.yaml` when dependency resolution is available.

## Local setup

```sh
pnpm install
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
docker compose up -d postgres
pnpm --filter @attendly/backend db:generate
pnpm --filter @attendly/backend db:migrate -- --name foundation
pnpm --filter @attendly/backend db:seed
```

In two terminals run `pnpm dev:backend` and `pnpm dev:frontend`. The web app is at http://localhost:5173, API liveness at http://localhost:8000/api/v1/health, and database readiness at http://localhost:8000/api/v1/health/ready.

The Phase 1 seed verifies the database connection and creates no accounts. Authentication and real seed users belong to Phase 2. Local database credentials in Compose are for development only.

## Workspace commands

| Command | Purpose |
|---|---|
| `pnpm dev:backend` / `pnpm dev:frontend` | Run the API or web app |
| `pnpm build` | Build both packages |
| `pnpm lint` / `pnpm typecheck` | Static checks |
| `pnpm test` | Unit and API tests |
| `pnpm test:e2e` | Playwright smoke checks |
| `pnpm db:migrate` / `pnpm db:seed` | Local database workflow |

Read [architecture decisions](docs/adr/README.md) and the [phase workflow](docs/phase-workflow.md) before contributing. Copy and fill `.env.example` files for local configuration; never commit `.env` files.
