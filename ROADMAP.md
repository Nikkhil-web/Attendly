# Attendly — Incremental Delivery Roadmap

> **Status: planning only.** No application features are implemented yet.
> This roadmap turns the feature brief into 15 independently shippable phases.
> Each phase has its own todo file in [`phases/`](./phases/).

---

## 1. What exists today

| Area | Current state |
|---|---|
| Frontend | React 19 + Vite + TypeScript scaffold (`frontend/src/App.tsx`) |
| Backend | Express 5 (ESM) single-file server (`backend/server.js`) |
| Database | None |
| Auth | None |
| UI library | None (default Vite styling only) |
| Tests / CI | None |
| Realtime / uploads / notifications | None |

The first phases therefore establish the foundation before any attendance feature is built.

---

## 2. Architecture (decided)

Confirmed decisions are recorded in the decision log in Section 6. Phase 1 writes the corresponding ADRs.

- **Scope**: single institution, responsive web only (no native app).
- **API**: REST under `/api/v1`, versioned, Zod-validated, consistent response envelope.
- **Database**: PostgreSQL + Prisma (migrations, seed data, relational integrity).
- **Backend language**: TypeScript; migrate the existing Express app during Phase 1.
- **Auth**: email + password for all roles; short-lived JWT access token + rotating refresh token in an `httpOnly` cookie; Argon2 password hashing; role + permission checks on every route. The student ID remains the institutional identifier, not the login credential.
- **Academic hierarchy**: Department → Class → Section.
- **Roles**: fixed four roles (Admin, Teacher, Student, Parent); permissions are assigned per role.
- **Frontend state/data**: React Router + TanStack Query for server state; small local store only where needed.
- **UI**: Tailwind CSS + accessible headless components. Mobile-first screens for students/parents.
- **Realtime**: SSE or Socket.IO for live attendance (decision in Phase 7, ADR earlier).
- **Face pipeline**: admin-assisted enrollment on campus; browser camera capture with on-device landmark/liveness checks; server-side encrypted template storage and matching. Guardian consent for minors; templates deleted on withdrawal/graduation. SDK decision deferred to Phase 4.
- **QR security**: short-lived, signed, rotating session tokens; one-time use per student; server-side validation of session, time window, and replay. No hard-coded defaults — admin configuration is mandatory before the first session.
- **Files**: S3-compatible object storage with signed URLs (lecture notes, dispute evidence).
- **Notifications**: in-app + email first; outbox table + background worker + provider adapters, with SMS and web push added later.
- **Audit**: append-only audit log with actor, action, entity, before/after, IP, user agent, request ID.
- **Testing**: Vitest + Supertest (API), React Testing Library (UI), Playwright (critical flows).

---

## 3. Phase overview

| # | Phase | Primary outcome | Features covered | Depends on |
|---|---|---|---|---|
| 1 | Foundation & Architecture | Runnable, tested, agreed project skeleton | Cross-cutting | — |
| 2 | Authentication & RBAC | Secure login for all four roles | F1 (access), F14 (login audit) | 1 |
| 3 | Academic Structure & User Management | Admin can create/manage users, classes, sections, subjects, links | F1 | 2 |
| 4 | Facial Enrollment & Biometric Privacy | Consent-based face enrollment and template storage | F1 (enrollment) | 3 |
| 5 | Attendance Sessions & Dynamic QR | Teacher sessions + rotating QR + attendance records | F2, F13 (base) | 4 |
| 6 | Student Attendance & Face Verification | Scan → challenge → verify → confirmed attendance | F2 | 5 |
| 7 | Teacher Live Attendance Monitoring | Real-time session monitoring and verification status | F7 | 6 |
| 8 | Manual Correction & Audit Trail | Audited teacher corrections with mandatory reasons | F9 | 7 |
| 9 | Student Dashboard Core | Profile, attendance history, subject stats, notes, announcements | F1 (student), lecture notes | 8 |
| 10 | Student Insights: Simulator & Calendar | What-if simulator and contribution calendar | F3, F4 | 9 |
| 11 | Dispute Center & Achievements | Correction requests workflow + gamified streaks/badges | F5, F6 | 10 |
| 12 | Teacher Analytics & Reports | Trends, at-risk students, daily/monthly reports | F8 | 11 |
| 13 | Parent Dashboard & Notifications | Child monitoring + multi-channel alerts | F10, F11 | 12 |
| 14 | Admin Analytics, QR Policy & Security Center | Institution analytics, central QR config, audit/security console | F12, F13 (full), F14 | 13 |
| 15 | Hardening, UAT & Launch | Secure, observable, deployed product | All | 14 |

---

## 4. Feature traceability

| Brief | Where it lands |
|---|---|
| Feature 1 — User creation / roles / face enrollment | Phases 2, 3, 4 |
| Feature 2 — QR scan + randomized face challenge | Phases 5, 6 |
| Feature 3 — What-if simulator | Phase 10 |
| Feature 4 — Contribution calendar | Phase 10 |
| Feature 5 — Attendance dispute center | Phase 11 |
| Feature 6 — Achievements & streaks | Phase 11 |
| Feature 7 — Teacher live monitoring | Phase 7 |
| Feature 8 — Teacher analytics | Phase 12 |
| Feature 9 — Manual correction + audit | Phase 8 |
| Feature 10 — Parent attendance monitoring | Phase 13 |
| Feature 11 — Parent notifications | Phase 13 |
| Feature 12 — Institution analytics | Phase 14 |
| Feature 13 — QR session management | Phase 5 (base), Phase 14 (central policy) |
| Feature 14 — Audit & security logs | Phase 2 (login), Phase 8 (attendance), Phase 14 (full console) |

> The brief's "4. Parent" section is empty. Parent scope is derived from Features 10 and 11: linked-child monitoring, notifications, dispute status, and attendance concerns. Confirm any additional parent capabilities before Phase 13.

---

## 5. Milestones

| Milestone | Phases | Demoable result |
|---|---|---|
| M1 — Platform ready | 1–3 | Admin logs in and creates teachers, students, parents, classes |
| M2 — Attendance loop | 4–7 | Student enrolls face, scans QR, passes challenge; teacher sees it live |
| M3 — Trust & student value | 8–11 | Corrections are audited; students get dashboard, simulator, calendar, disputes, badges |
| M4 — Insight & family | 12–14 | Teacher/admin analytics, parent alerts, security console |
| M5 — Launch | 15 | Hardened, tested, deployed release |

---

## 6. Decision log

Confirmed decisions (2026-12-11):

| # | Area | Decision | Consequence |
|---|---|---|---|
| 1 | Tenancy | Single institution | No tenant tables; institution settings are a singleton. |
| 2 | Delivery | Responsive web only | No native wrapper; camera and liveness must work in mobile browsers. |
| 3 | Database | PostgreSQL + Prisma | Phase 1 sets up migrations, seed, and test database. |
| 4 | Backend language | TypeScript | Migrate the existing Express app during Phase 1, before auth work. |
| 5 | Login | Email + password for **all** roles; admin creates each student email | Student ID remains the institutional identifier; every student email must be unique. |
| 6 | Academic hierarchy | Department → Class → Section | Department analytics in Phase 14 use this structure. |
| 7 | Roles | Fixed four roles | No custom roles in v1; the four role permission sets are configurable. |
| 8 | Parent model | Admin-created; one parent ↔ many children; multiple guardians per child | Phase 3 links and Phase 13 access enforce this. |
| 9 | Attendance threshold | 75% | Used by warnings, at-risk lists, and projections. |
| 10 | Late cutoff | 10 minutes after session start | Late arrival counts as **present** in the attendance percentage. |
| 11 | Excused absences | Excluded from the denominator | Attendance % = attended / (scheduled − excused). |
| 12 | Calendar | Mon–Fri, **Asia/Kolkata (IST)**, configurable holidays | All attendance, late, and calendar math uses IST. |
| 13 | Notification MVP | In-app + email | SMS and web push are added later. |
| 14 | Biometrics | Guardian consent for minors; delete on withdrawal/graduation; admin-assisted enrollment | No self-enrollment in v1; deletion is part of Phase 4. |
| 15 | Student data import | Manual entry only | No CSV import in Phase 3; keep import as a future enhancement. |
| 16 | QR defaults | No hard-coded defaults; admin must configure policy before the first session | Phase 5 blocks session start until expiry, rotation, and scan window are set. |
| 17 | UI styling | Tailwind CSS + accessible headless components | Phase 1 adds Tailwind and a small shared component layer. |

### Still open

- **Face SDK/model** and matching threshold (Phase 4).
- **Term dates** (configured in Phase 3; timezone is IST).
- **Hosting/cloud provider** and production email provider (SMS later, Phases 13 and 15).
- **Student email provisioning** — Phase 3 creates a unique login email address; Phase 15 configures provider-supported mailbox or alias provisioning and verifies delivery for password resets and notifications. The `.local` alias is development-only.
- **Session duration** — admin-configured, with no default; confirm a recommended starting value during Phase 5.
- **Dispute SLA and evidence retention** (Phase 11).

---

## 7. Working conventions

- One phase at a time. Do not start the next phase until the current **Definition of Done** is met.
- Every phase ships: migrations, API validation, permission checks, audit events where relevant, tests, and docs.
- Every user-facing screen includes loading, empty, error, and permission-denied states.
- Every attendance mutation is auditable and idempotent.
- Attendance math uses 75%, a 10-minute late cutoff, late = present, and excused absences excluded from the denominator.
- All attendance, session, and calendar times use Asia/Kolkata (IST).
- No QR session may start until the admin has configured the attendance policy.
- Critical paths get an E2E test before the phase is closed.
- Update the phase todo file as work progresses; keep decisions in the phase's "Decisions" section.

---

## 8. How to use the phase files

Each `phases/phase-NN-*.md` contains:

- Goal, dependencies, and deliverables
- Grouped task checklists (backend / frontend / data / QA / docs)
- Acceptance criteria
- Explicit out-of-scope items
- Risks / decisions to resolve

Start with [`phases/phase-01-foundation.md`](./phases/phase-01-foundation.md).
