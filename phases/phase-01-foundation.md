# Phase 1 — Foundation, Architecture & Developer Experience

**Goal:** Turn the two scaffolds into a runnable, tested, consistent project skeleton with agreed technical decisions.

**Depends on:** nothing
**Unlocks:** every later phase
**Milestone:** M1

---

## Deliverables

- Architecture decision records (ADRs) for the stack choices.
- Backend and frontend project structure with shared conventions.
- PostgreSQL running locally with Prisma migrations and seed workflow.
- Working `/api/v1/health` endpoint and a frontend shell with routing.
- CI pipeline running lint, typecheck, tests, and build.
- Local setup documentation.

---

## Tasks

### A. Product and architecture decisions

- [x] Role model confirmed: fixed four roles — Admin (full), Teacher (assigned classes only), Student (self only), Parent (linked children only).
- [x] Attendance policy confirmed: 75% minimum, late cutoff 10 minutes after session start, late counts as present, excused absences excluded from the denominator.
- [x] Database confirmed: PostgreSQL + Prisma.
- [x] Auth model confirmed: email + password for all roles; student ID remains the institutional identifier, not the login credential.
- [x] Tenancy confirmed: single institution.
- [x] Mobile delivery confirmed: responsive web only, no native app.
- [x] Academic hierarchy confirmed: Department → Class → Section.
- [x] Parent model confirmed: admin-created accounts; one parent can link multiple children; multiple guardians per child allowed.
- [x] Notification MVP confirmed: in-app + email first; SMS and push later.
- [x] Biometrics confirmed: guardian consent for minors, admin-assisted enrollment, delete templates on withdrawal/graduation.
- [x] QR policy confirmed: no hard-coded defaults; admin configuration is mandatory before the first session.
- [x] Student data confirmed: manual entry only; CSV import deferred.
- [x] Timezone confirmed: Asia/Kolkata (IST); working week is Mon–Fri with configurable holidays.
- [x] UI styling confirmed: Tailwind CSS + accessible headless components.
- [x] Student emails confirmed: the admin assigns a unique email login address to every student during registration; production mailbox or alias delivery is configured in Phase 15.
- [x] Write ADR-001: PostgreSQL + Prisma (confirmed choice).
- [x] Write ADR-002: email + password auth, JWT access token, rotating refresh cookie, Argon2.
- [x] Write ADR-003: Tailwind CSS + accessible headless component approach (confirmed choice).
- [x] Write ADR-004: face pipeline direction recorded; SDK/model explicitly provisional for Phase 4 prototype.
- [x] Write ADR-005: SSE preferred; Phase 7 validation and fallback criteria recorded.
- [x] Write ADR-006: S3-compatible storage and outbox/provider adapters; vendors deferred to owning phases.
- [x] Record all ADRs in `docs/adr/` and link them from this file.

### B. Repository and tooling

- [x] Define workspace layout: `backend/src/{config,middleware,modules,lib}`, `frontend/src/{app,features,components,lib}`, `docs/`, `phases/`.
- [x] Add root `README.md` with prerequisites, setup, and run commands.
- [x] Add `.env.example` for backend and frontend with documented variables.
- [x] Add `.editorconfig`, `.gitignore` review, and formatting configuration.
- [x] Standardize scripts: `dev`, `build`, `lint`, `typecheck`, `test`, `test:e2e`, `db:migrate`, `db:seed`.
- [x] Backend TypeScript migration confirmed; perform it during Phase 1 before auth work.
- [x] Add PR template and conventional commit guidance.
- [x] Add CI workflow: install, lint, typecheck, unit tests, build.

### C. Backend foundation

- [x] Create an env/config module with startup validation and typed access.
- [x] Split app creation from server startup; add graceful shutdown.
- [x] Configure CORS allowlist, Helmet, JSON body limits, and compression.
- [x] Add request ID propagation and structured request/error logging.
- [x] Define error taxonomy and a central error-handling middleware.
- [x] Add 404 handling and `/api/v1/health` + readiness endpoints.
- [x] Create the `/api/v1` router skeleton with module registration.
- [x] Define the consistent success/error envelope; Zod error normalization is centralized. Add request-body validation when the first domain routes arrive.
- [x] Add baseline rate limiting.
- [x] Draft an OpenAPI spec skeleton (optional but recommended).

### D. Database and data conventions

- [x] Add PostgreSQL via `docker-compose.yml` for local development.
- [x] Initialize Prisma with migration and seed scripts.
- [x] Define conventions: UUID primary keys, `createdAt`/`updatedAt`, domain-specific soft delete, camelCase Prisma fields mapped to snake_case database names, explicit relation indexes; record in docs.
- [x] Set up a separate test database and reset strategy.
- [x] Seed workflow is present and intentionally creates no login placeholder; authentication account arrives with Phase 2.
- [x] Document migration workflow and rollback approach.

### E. Frontend foundation

- [x] Add React Router with public and protected route shells. (Protected shell awaits Phase 2 auth.)
- [x] Install and configure Tailwind CSS with design tokens. (Native semantic primitives used pending concrete accessibility needs.)
- [x] Build app shell and layouts with navigation placeholders for all four roles.
- [x] Add design tokens and base components: button, input, form field, card, table, modal, toast.
- [x] Build the API client: base URL, error normalization, request IDs, auth hooks placeholder.
- [x] Add TanStack Query and define server-state conventions.
- [x] Add error boundary and reusable loading/empty/error states.
- [x] Establish accessibility baseline: focus states, labels, keyboard navigation, color contrast.
- [x] Configure the dev proxy from frontend to `/api/v1`.

### F. Testing and documentation

- [x] Set up backend tests with Vitest + Supertest and health/404 endpoint tests.
- [x] Set up frontend tests with Vitest + React Testing Library and role shell/API error state tests.
- [x] Set up Playwright with app navigation and API failure state smoke tests. (Health endpoint is covered in backend Supertest tests.)
- [x] Write local setup and environment documentation.
- [x] Document the phase workflow and Definition of Done.

---

## Acceptance criteria

- [x] A new developer can clone, install, configure `.env`, migrate, seed, and run both apps from the README.
- [x] `GET /api/v1/health` returns a consistent envelope; `/api/v1/health/ready` verifies DB connectivity.
- [x] Frontend loads a shell, navigates between placeholder role routes, and handles API failure states.
- [x] Tailwind CSS is configured, and base components use the shared design tokens.
- [x] CI is green: lint, typecheck, unit tests, build.
- [x] All ADRs are recorded and linked.
- [x] The backend runs in TypeScript and the frontend build passes.
- [x] No feature-specific attendance code has been written.

## Out of scope

- Real authentication, user tables, and role enforcement (Phase 2).
- Any face, QR, or attendance logic.
- Production deployment.

## Risks / decisions

- Backend is currently JavaScript; delaying the TypeScript decision increases migration cost.
- Choosing a face SDK prematurely can force a rewrite in Phase 4 — prototype before committing.
- Multi-tenancy is expensive to retrofit; decide now even if the answer is "single institution".
