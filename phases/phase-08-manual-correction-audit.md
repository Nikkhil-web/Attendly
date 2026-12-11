# Phase 8 — Manual Attendance Correction & Audit Trail

**Goal:** Teachers can manually mark or correct attendance with a mandatory reason, and every change is recorded in a transparent audit trail.

**Depends on:** Phase 7
**Unlocks:** Phase 9 and the dispute workflow in Phase 11
**Milestone:** M3

---

## Deliverables

- Correction model with before/after snapshots and reason codes.
- Teacher correction UI on the roster and record detail.
- Audit timeline per attendance record.
- Notifications to affected students.
- Permission and time-window rules.

---

## Tasks

### A. Data model

- [ ] Define `AttendanceCorrection` (record, previous status, new status, reason code, remarks, actor, timestamp).
- [ ] Define reason codes: medical, official activity, technical failure, late arrival, teacher error, other.
- [ ] Require non-empty remarks and validate length/quality.
- [ ] Store immutable before/after snapshots and the policy at the time of change.
- [ ] Link corrections to dispute IDs when applicable (forward-compatible with Phase 11).
- [ ] Define retention for correction history; never hard-delete audit entries.
- [ ] Add indexes for record, actor, and date-range queries.

### B. Backend workflow

- [ ] `PATCH /attendance/:recordId` for teacher/admin corrections.
- [ ] Enforce teacher scope: assigned class/section/subject only.
- [ ] Enforce a correction window (e.g. same day or configurable days) with an admin override.
- [ ] Prevent no-op edits and duplicate submissions.
- [ ] Transactionally update the record, append the correction, and append the audit log.
- [ ] Recalculate derived attendance percentages after a correction.
- [ ] Emit notifications/events for the student and live dashboard.
- [ ] Expose correction history per record and per session.
- [ ] Add admin-only correction reversal with its own reason.

### C. Teacher UI

- [ ] Add row actions on the live/session roster: mark present, absent, late, excused.
- [ ] Build a correction modal with reason code, mandatory remarks, and before/after preview.
- [ ] Show a warning when changing an auto-verified attendance.
- [ ] Show the correction history timeline in the student/session detail.
- [ ] Show who changed what, when, and why.
- [ ] Add filter to show records that were manually modified.
- [ ] Make the flow keyboard-accessible and mobile-usable.

### D. Audit and transparency

- [ ] Define audit event schema for attendance mutations (actor, role, IP, user agent, request ID, old/new values).
- [ ] Ensure audit entries are append-only and tamper-evident where feasible.
- [ ] Show students their own correction history with teacher remarks (privacy-reviewed).
- [ ] Add an admin-facing recent-corrections view (full console in Phase 14).
- [ ] Export session corrections for review (CSV) if needed.

### E. Notifications

- [ ] Notify the student when their attendance is corrected.
- [ ] Include reason category and new status, not sensitive free text.
- [ ] Queue notifications so correction succeeds even if delivery fails.
- [ ] Add a parent-notification hook for Phase 13.

### F. QA and docs

- [ ] Tests: authorization, window limits, mandatory reason, no-op rejection, audit immutability.
- [ ] Tests: percentage recalculation after corrections.
- [ ] Frontend tests for the correction modal and validation.
- [ ] Playwright test: teacher corrects attendance and sees the audit entry.
- [ ] Document correction policy, reason codes, and audit guarantees.

---

## Acceptance criteria

- [ ] A teacher can correct attendance only for their own class/subject.
- [ ] Every correction has a reason code and mandatory remarks.
- [ ] The audit entry captures actor, timestamp, old/new status, and context.
- [ ] Corrections update attendance percentages consistently.
- [ ] Students can see their own correction history.
- [ ] Correction audit entries cannot be edited or deleted through the app.
- [ ] Failed notification delivery does not roll back the correction.

## Out of scope

- Student-initiated disputes (Phase 11).
- Full institution-wide audit console (Phase 14).
- Automated attendance-policy changes.

## Risks / decisions

- Decide whether teachers can correct any historical date or only a bounded window.
- Decide whether admin approval is required for certain statuses (e.g. excused).
- Free-text remarks may contain sensitive data; define visibility rules before exposing them.
