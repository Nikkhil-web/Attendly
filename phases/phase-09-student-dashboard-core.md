# Phase 9 — Student Dashboard Core

**Goal:** Give students a reliable home for profile, attendance history, monthly and subject-wise percentages, low-attendance warnings, teacher announcements, and lecture notes.

**Depends on:** Phase 8
**Unlocks:** Phases 10, 11, and the parent dashboard
**Milestone:** M3

---

## Deliverables

- Attendance aggregation APIs with timezone-safe calculations.
- Student dashboard with summary cards, subject table, and daily history.
- Low-attendance warning logic and UI.
- Teacher announcements and lecture-note upload.
- Student access to announcements and notes.

---

## Tasks

### A. Aggregation and data model

- [x] Attendance formula confirmed: 75% minimum; late counts as present; excused absences are excluded from the denominator — `attended / (scheduled − excused)`.
- [x] Late cutoff confirmed: 10 minutes after session start.
- [ ] Encode the formula once in a shared domain service and reuse it everywhere.
- [ ] Define academic-calendar-aware working days (Mon–Fri) and configurable holidays in Asia/Kolkata (IST).
- [ ] Build reusable aggregation queries for overall, monthly, subject-wise, and date-range summaries.
- [ ] Add indexes/materialized views where needed for dashboard performance.
- [ ] Ensure corrections and disputes update aggregates consistently.
- [ ] Define threshold configuration: institution default of 75%, with a per-student override only if policy requires it.

### B. Student APIs

- [ ] `GET /student/profile` with safe personal and enrollment info.
- [ ] `GET /student/attendance/summary?period=` for overall/current month.
- [ ] `GET /student/attendance/subjects` with subject-wise totals.
- [ ] `GET /student/attendance/history?from=&to=` with session details.
- [ ] `GET /student/announcements` scoped to class/section.
- [ ] `GET /student/notes` scoped to enrolled subjects/classes.
- [ ] Enforce self-only access and reject ID tampering.
- [ ] Return explicit "no classes" vs "no data" semantics.

### C. Student dashboard UI

- [ ] Build the student layout and navigation.
- [ ] Build summary cards: overall %, present/late/absent counts, current streak placeholder.
- [ ] Build a progress ring/bar with threshold marker.
- [ ] Build the subject-wise table with per-subject percentages.
- [ ] Build daily attendance history with status, subject, and time.
- [ ] Add date-range and month filters.
- [ ] Add low-attendance banner with clear guidance.
- [ ] Add announcements feed and note downloads.
- [ ] Handle loading, empty, error, and offline states gracefully.
- [ ] Ensure mobile-first responsiveness and accessibility.

### D. Announcements and lecture notes (teacher side)

- [ ] Build announcement CRUD for teachers, scoped to assigned classes.
- [ ] Support rich text or safe Markdown with sanitization.
- [ ] Build lecture-note upload with title, subject, class, description, and file type/size limits.
- [ ] Store files in object storage and serve via short-lived signed URLs.
- [ ] Enforce that students can download only notes for their enrolled subjects.
- [ ] Add publish/unpublish and delete controls with audit.
- [ ] Scan uploads for malware and reject unsupported file types.
- [ ] Show upload/processing states and failure recovery.

### E. Warnings and notifications

- [ ] Define the low-attendance trigger at 75% (or projected to fall below it).
- [ ] Show the warning in the student dashboard.
- [ ] Add an in-app notification when the threshold is crossed.
- [ ] Avoid notification spam with deduplication and cooldowns.
- [ ] Prepare parent notification hooks for Phase 13.

### F. QA and docs

- [ ] Unit-test percentage math across edge cases: no classes, all excused, late counts present, month boundaries, IST timezone, Mon–Fri calendar.
- [ ] API tests for self-only access and scoping.
- [ ] Frontend tests for summary, filters, and empty/error states.
- [ ] Playwright test: student sees attendance after a marked session.
- [ ] Test signed URL expiry and unauthorized downloads.
- [ ] Document the percentage formula and aggregation semantics.

---

## Acceptance criteria

- [ ] A student sees correct overall, monthly, and subject-wise attendance.
- [ ] History reflects verified, manual, and corrected records.
- [ ] A student cannot access another student's data by changing an ID.
- [ ] Low-attendance warnings appear according to policy and do not spam.
- [ ] Students can read announcements and download notes for their enrolled subjects only.
- [ ] Teachers can upload notes and publish announcements for their own classes.

## Out of scope

- What-if simulator and contribution calendar (Phase 10).
- Disputes and achievements (Phase 11).
- Parent view (Phase 13).
- Advanced teacher analytics (Phase 12).

## Risks / decisions

- Percentage rules must be identical everywhere; centralize them in one domain service.
- Large histories need pagination and efficient queries.
- File storage/CDN costs and signed-URL expiry need policy.
