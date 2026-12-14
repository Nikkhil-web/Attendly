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
- [ ] Provision a deliverable student mailbox or alias during registration (provider configuration is not available yet; generated `.local` login aliases are not deliverable).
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
- [ ] Show enrollment/face-enrollment status badges, with face enrollment deferred to Phase 4.

### D. Validation and integrity

- [ ] Validate email/phone formats, duplicate student IDs, and duplicate assignments.
- [ ] Enforce that a teacher can only be assigned to existing class-subject offerings.
- [ ] Enforce one active enrollment per student per academic year.
- [ ] Add server-side validation mirroring all frontend rules.
- [ ] Add database transactions for multi-record operations (student + enrollment + links).

### E. QA and docs

- [ ] API tests for CRUD, pagination, duplicate handling, and role denial.
- [ ] Frontend tests for the registration wizard and table states.
- [ ] Playwright test: admin creates a teacher, a student, and a parent link.
- [ ] Document the academic data model, ID-generation rules, and required student email policy.

---

## Acceptance criteria

- [ ] An admin can create a class, section, and subject, then assign a teacher.
- [ ] An admin can register a student, assign a class/section, and link a parent.
- [ ] An admin must provide or provision a unique student email; duplicates are rejected.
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
- All students need a unique email because email is the login identifier. The admin creates/provisions it during registration; ensure the address can receive password resets and notifications or is backed by a working alias.
- Whether students can belong to multiple sections/subjects (electives) — affects enrollment modeling.

