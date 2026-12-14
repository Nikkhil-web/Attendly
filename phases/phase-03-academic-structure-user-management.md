# Phase 3 — Academic Structure & Admin User Management

**Goal:** Let admins model the institution and create/manage teachers, students, parents, classes, sections, subjects, and assignments.

**Depends on:** Phase 2
**Unlocks:** Phase 4 (enrollment) and Phase 5 (sessions)
**Milestone:** M1

---

## Deliverables

- Academic structure models and admin CRUD APIs.
- Student registration with personal information, admin-created email, and class/section assignment.
- Teacher accounts, parent accounts, and parent-student links.
- Teacher-to-subject/class assignments.
- Admin management screens with search, filters, and pagination.
- Manual student/staff entry only; CSV import is deferred.

---

## Tasks

### Task dependency and completion rules

Each task is implemented and reviewed as a self-contained increment. A task may depend on the current phase's earlier tasks and on the declared prerequisite phase (Phase 2), but it must not require implementation of a later task or phase. Later tasks may extend these contracts; they must not be prerequisites for closing an earlier task.

| Task | May depend on | Completion boundary |
|---|---|---|
| A. Data model | Phase 2 auth identities and roles | Academic and profile data needed by Phase 3 exist. No Phase 4 biometric or Phase 5 attendance models are required. |
| B. Admin APIs | Task A and Phase 2 auth | Phase 3 CRUD, validation, authorization, and audit behavior work with the Phase 3 data model. Email provider setup is an environment integration; it does not gate unrelated user or academic CRUD. |
| C. Admin frontend | Tasks A and B | Screens work against Phase 3 APIs. Future features may add fields or actions without being required for these screens to ship. |
| D. Validation and integrity | Task A; API rules are implemented with Task B | Invariants are enforced by the Phase 3 backend. The frontend may mirror those rules, but server integrity does not wait for later UI or phases. |
| E. QA and docs | The Phase 3 behavior being verified | Phase 3 tests and docs cover Phase 3 contracts only; future-phase integrations are documented as deferred. |

Task C can be implemented and reviewed against the Task B API contracts without waiting for Task D. Task D hardens cross-record integrity on those APIs; it depends on the data model and API behavior, not on the frontend. Phase 3 is complete only after all required integrity checks in D are satisfied, while earlier task work remains independently reviewable.

### Explicit future-phase integration boundaries

- Phase 3 owns student enrollment status and academic enrollment history. Face-enrollment state and actions belong to Phase 4; Phase 3 screens must not require a Phase 4 model or endpoint. The existing face-enrollment badge item is therefore a Phase 4 integration, not a Phase 3 completion gate.
- Phase 3 may expose an Attendance navigation entry or placeholder, but attendance sessions, attendance data, and attendance actions belong to Phase 5. A working attendance feature is not required to complete Phase 3 navigation.
- Phase 3 requires a unique email address for each user account. A deliverable mailbox or alias requires provider configuration; that operational integration must not block academic structure, account CRUD, or parent linking. The non-deliverable `.local` alias must remain clearly identified as development-only and must not be represented as a production mailbox.
- Phase 4 and later phases consume Phase 3 student, enrollment, class, section, and assignment contracts. Their work may extend those contracts, but Phase 3 does not wait for those extensions.

### A. Data model

- [x] Define `Institution` (or confirm single-institution config).
- [x] Define `Department`, `AcademicYear`, `Term`, and `Holiday`.
- [x] Store the institution timezone as `Asia/Kolkata` (IST) and the working week as Mon–Fri; holidays remain configurable.
- [x] Define `Class`, `Section`, `Subject`, and `ClassSubject` (subject offered per class/section).
- [x] Define `TeacherProfile` and `TeacherAssignment` (teacher → class/section/subject).
- [x] Define `StudentProfile` (unique student ID, admin-provisioned unique email, personal info, guardian contacts, enrollment status).
- [x] Define `ParentProfile` and `ParentStudentLink` (relationship, primary contact flag); allow multiple guardians per student and multiple children per parent.
- [x] Define `Enrollment` (student → class/section/academic year, start/end, status).
- [x] Add uniqueness constraints (student ID, class+section+year, teacher assignment).
- [x] Seed a realistic demo institution for development.

### B. Admin APIs

- [x] CRUD for departments, academic years/terms, classes, sections, and subjects.
- [x] CRUD for class-subject offerings and teacher assignments.
- [x] Create/update/deactivate teacher accounts (with optional invite flow).
- [x] Create/update/deactivate parent accounts and link/unlink students.
- [x] Register students with generated unique IDs, personal information, and an admin-created unique email.
- [x] Assign/reassign students to classes and sections with enrollment history.
- [x] Enforce unique emails on student, teacher, and parent creation.
- [x] Add search, filter, sort, and pagination to all list endpoints.
- [x] Enforce admin-only authorization and audit every create/update/deactivate.
- [x] Prevent destructive deletes when dependent records exist; prefer deactivation.

### C. Admin frontend

- [x] Build an admin layout with navigation for users, academics, and attendance.
- [x] Build a paginated data-table component with filters and bulk actions.
- [x] Build teacher management: list, create, edit, deactivate.
- [x] Build student registration wizard: personal info → guardian → class/section → review.
- [x] Build student list with profile drawer and enrollment history.
- [x] Build parent management with child linking.
- [x] Build class/section/subject management screens.
- [x] Build teacher assignment screen with conflict detection.
- [x] Add confirmation dialogs and clear success/error feedback.
- [x] Show the student's enrollment status badge and mark face enrollment as deferred until Phase 4 provides per-student status.

### D. Validation and integrity

- [x] Validate email/phone formats, duplicate student IDs, and duplicate assignments.
- [x] Enforce that a teacher can only be assigned to existing class-subject offerings.
- [x] Enforce one active enrollment per student per academic year.
- [x] Add server-side validation mirroring all frontend rules.
- [x] Add database transactions for multi-record operations (student + enrollment + links).

### E. QA and docs

- [x] API tests for CRUD, pagination, duplicate handling, and role denial.
- [x] Frontend tests for the registration wizard and table states.
- [x] Playwright test: admin creates a teacher, a student, and a parent link.
- [x] Document the academic data model, ID-generation rules, and required student email policy.

---

## Acceptance criteria

- [ ] An admin can create a class, section, and subject, then assign a teacher.
- [ ] An admin can register a student, assign a class/section, and link a parent.
- [ ] An admin can assign a unique student email/login address; duplicates are rejected. Production mailbox or alias delivery is tracked in Phase 15 and is not required to complete Phase 3 account and academic management.
- [ ] Enrollments, classes, and sections use the Asia/Kolkata (IST) calendar with Mon–Fri working days.
- [ ] Deactivated users cannot be assigned to new classes.
- [ ] Duplicate student IDs, emails, and assignments are rejected with clear errors.
- [ ] All admin mutations are audited.
- [ ] Teachers see only their assignments; students/parents see only their own records.

## Out of scope

- Face enrollment (Phase 4).
- Attendance sessions and QR (Phase 5).
- Institution-wide analytics (Phase 14).
- CSV import and migration from existing systems (future enhancement).

## Risks / decisions

- Sections belong to an academic year; section names are unique within a class and year. Student enrollment is unique per student and academic year, preserving enrollment history across years.
- A `ClassSubject` may be class-wide (`sectionId` null) or section-specific. Teacher assignments point to an offering and repeat class/section/subject identifiers for scoped queries; API validation must ensure they match the offering.
- Institution working days use ISO weekday numbers: Monday=1 through Sunday=7; the default `[1, 2, 3, 4, 5]` means Mon-Fri.
- Student IDs are generated as `STU-<start year>-<8 uppercase hexadecimal characters>`; admins may supply an ID explicitly, which remains unique.
- Students may use an admin-supplied email or the generated login alias `student.<student-id>@attendly.local`. The alias is not a mailbox. User accounts remain invited with a random, unrevealed credential; password setup uses the existing reset flow. Real mailbox delivery requires a configured provider.



- Student IDs use `STU-<start year>-<8 uppercase hexadecimal characters>` by default; administrators may provide a different unique ID.
- Parent accounts are always admin-created in v1; self-registration is out of scope.
- All students need a unique email because email is the login identifier. Phase 3 creates the account with a unique address; production mailbox or alias provisioning and deliverability are handled in Phase 15. The generated `.local` alias is development-only and cannot receive password resets or notifications.
- Whether students can belong to multiple sections/subjects (electives) — affects enrollment modeling.

