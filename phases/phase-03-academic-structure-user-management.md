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

- [ ] Define `Institution` (or confirm single-institution config).
- [ ] Define `Department`, `AcademicYear`, `Term`, and `Holiday`.
- [ ] Store the institution timezone as `Asia/Kolkata` (IST) and the working week as Mon–Fri; holidays remain configurable.
- [ ] Define `Class`, `Section`, `Subject`, and `ClassSubject` (subject offered per class/section).
- [ ] Define `TeacherProfile` and `TeacherAssignment` (teacher → class/section/subject).
- [ ] Define `StudentProfile` (unique student ID, admin-provisioned unique email, personal info, guardian contacts, enrollment status).
- [ ] Define `ParentProfile` and `ParentStudentLink` (relationship, primary contact flag); allow multiple guardians per student and multiple children per parent.
- [ ] Define `Enrollment` (student → class/section/academic year, start/end, status).
- [ ] Add uniqueness constraints (student ID, class+section+year, teacher assignment).
- [ ] Seed a realistic demo institution for development.

### B. Admin APIs

- [ ] CRUD for departments, academic years/terms, classes, sections, and subjects.
- [ ] CRUD for class-subject offerings and teacher assignments.
- [ ] Create/update/deactivate teacher accounts (with optional invite flow).
- [ ] Create/update/deactivate parent accounts and link/unlink students.
- [ ] Register students with generated unique IDs, personal information, and an admin-created unique email.
- [ ] Define the student email convention (domain/format) and create the mailbox or alias during registration.
- [ ] Assign/reassign students to classes and sections with enrollment history.
- [ ] Enforce unique emails on student, teacher, and parent creation.
- [ ] Add search, filter, sort, and pagination to all list endpoints.
- [ ] Enforce admin-only authorization and audit every create/update/deactivate.
- [ ] Prevent destructive deletes when dependent records exist; prefer deactivation.

### C. Admin frontend

- [ ] Build an admin layout with navigation for users, academics, and attendance.
- [ ] Build a paginated data-table component with filters and bulk actions.
- [ ] Build teacher management: list, create, edit, deactivate.
- [ ] Build student registration wizard: personal info → guardian → class/section → review.
- [ ] Build student list with profile drawer and enrollment history.
- [ ] Build parent management with child linking.
- [ ] Build class/section/subject management screens.
- [ ] Build teacher assignment screen with conflict detection.
- [ ] Add confirmation dialogs and clear success/error feedback.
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

- Student ID format (e.g. `STU-2026-0001`) must be finalized before registration data exists.
- Parent accounts are always admin-created in v1; self-registration is out of scope.
- All students need a unique email because email is the login identifier. The admin creates/provisions it during registration; ensure the address can receive password resets and notifications or is backed by a working alias.
- Whether students can belong to multiple sections/subjects (electives) — affects enrollment modeling.
