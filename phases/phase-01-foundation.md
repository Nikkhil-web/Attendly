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
- [x] Student emails confirmed: the admin creates/provisions a unique email for every student during registration.
- [ ] Write ADR-001: PostgreSQL + Prisma (confirmed choice).
- [ ] Write ADR-002: email + password auth, JWT access token, rotating refresh cookie, Argon2.
- [ ] Write ADR-003: Tailwind CSS + accessible headless component approach (confirmed choice).
- [ ] Write ADR-004: face capture SDK, landmark/liveness approach, matching location, and retention.
- [ ] Write ADR-005: realtime transport for live monitoring (SSE vs Socket.IO).
- [ ] Write ADR-006: file storage (S3-compatible) and notification provider strategy.
- [ ] Record all ADRs in `docs/adr/` and link them from this file.

### B. Repository and tooling

- [ ] Define workspace layout: `backend/src/{config,middleware,modules,lib}`, `frontend/src/{app,features,components,lib}`, `docs/`, `phases/`.
- [ ] Add root `README.md` with prerequisites, setup, and run commands.
- [ ] Add `.env.example` for backend and frontend with documented variables.
- [ ] Add `.editorconfig`, `.gitignore` review, and formatting configuration.
- [ ] Standardize scripts: `dev`, `build`, `lint`, `typecheck`, `test`, `test:e2e`, `db:migrate`, `db:seed`.
- [x] Backend TypeScript migration confirmed; perform it during Phase 1 before auth work.
- [ ] Add PR template and conventional commit guidance.
- [ ] Add CI workflow: install, lint, typecheck, unit tests, build.

### C. Backend foundation

- [ ] Create an env/config module with startup validation and typed access.
- [ ] Split app creation from server startup; add graceful shutdown.
- [ ] Configure CORS allowlist, Helmet, JSON body limits, and compression.
- [ ] Add request ID propagation and structured request/error logging.
- [ ] Define error taxonomy and a central error-handling middleware.
- [ ] Add 404 handling and `/api/v1/health` + readiness endpoints.
- [ ] Create the `/api/v1` router skeleton with module registration.
- [ ] Add Zod request validation middleware and a consistent success/error response envelope.
- [ ] Add baseline rate limiting.
- [ ] Draft an OpenAPI spec skeleton (optional but recommended).

### D. Database and data conventions

- [ ] Add PostgreSQL via `docker-compose.yml` for local development.
- [ ] Initialize Prisma with migration and seed scripts.
- [ ] Define conventions: UUID/ULID primary keys, `createdAt`/`updatedAt`, soft delete, naming, indexes.
- [ ] Set up a separate test database and reset strategy.
- [ ] Seed a minimal admin account placeholder (real auth arrives in Phase 2).
- [ ] Document migration workflow and rollback approach.

### E. Frontend foundation

- [ ] Add React Router with public and protected route shells.
- [ ] Install and configure Tailwind CSS with design tokens and the chosen headless component primitives.
- [ ] Build app shell and layouts with navigation placeholders for all four roles.
- [ ] Add design tokens and base components: button, input, form field, card, table, modal, toast.
- [ ] Build the API client: base URL, error normalization, request IDs, auth hooks placeholder.
- [ ] Add TanStack Query and define server-state conventions.
- [ ] Add error boundary and reusable loading/empty/error states.
- [ ] Establish accessibility baseline: focus states, labels, keyboard navigation, color contrast.
- [ ] Configure the dev proxy from frontend to `/api/v1`.

### F. Testing and documentation

- [ ] Set up backend tests with Vitest + Supertest and one health-endpoint test.
- [ ] Set up frontend tests with Vitest + React Testing Library and one shell smoke test.
- [ ] Set up Playwright with a smoke test for app load and health check.
- [ ] Write local setup, troubleshooting, and environment documentation.
- [ ] Document the phase workflow and Definition of Done.

---

## Acceptance criteria

- [ ] A new developer can clone, install, configure `.env`, migrate, seed, and run both apps from the README.
- [ ] `GET /api/v1/health` returns a consistent envelope and verified DB connectivity.
- [ ] Frontend loads a shell, navigates between placeholder role routes, and handles API failure states.
- [ ] Tailwind CSS is configured, and base components use the shared design tokens.
- [ ] CI is green: lint, typecheck, unit tests, build.
- [ ] All ADRs are recorded and linked.
- [ ] The backend runs in TypeScript and the frontend build passes.
- [ ] No feature-specific attendance code has been written.

## Out of scope

- Real authentication, user tables, and role enforcement (Phase 2).
- Any face, QR, or attendance logic.
- Production deployment.

## Risks / decisions

- Backend is currently JavaScript; delaying the TypeScript decision increases migration cost.
- Choosing a face SDK prematurely can force a rewrite in Phase 4 — prototype before committing.
- Multi-tenancy is expensive to retrofit; decide now even if the answer is "single institution".
