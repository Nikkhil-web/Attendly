# Attendly

Responsive attendance workspace for a single institution. Phase 1 provides the application foundation only; attendance and identity features are delivered in later phases.

## Prerequisites

- Node.js 22 or newer
- pnpm 10 or newer
- Docker Desktop with Compose

Run `pnpm install` once after cloning.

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

The repeatable seed creates the Attendly demo institution, current academic year, term, department, Grade 10 section, Biology subject offering, holiday, and four linked role accounts. The seeded demo password defaults to `AttendlyDemo2026!`; override `DEMO_ACCOUNT_PASSWORD` in `backend/.env` if needed. Demo accounts are `admin@attendly.local`, `teacher@attendly.local`, `student@attendly.local`, and `parent@attendly.local`. These credentials are for local demos only.

To rebuild a disposable local database from scratch, run `pnpm --filter @attendly/backend exec prisma migrate reset --force` and then `pnpm db:seed`. This destroys all data in the configured database. For normal schema updates, use `pnpm db:migrate`.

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
