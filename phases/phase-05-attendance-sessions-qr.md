# Phase 5 — Attendance Sessions & Dynamic QR Engine

**Goal:** Let teachers start attendance sessions and display a secure, rotating QR code, while the backend validates scans and maintains attendance records.

**Depends on:** Phase 4
**Unlocks:** Phase 6 (student verification) and Phase 7 (live monitoring)
**Milestone:** M2

---

## Deliverables

- Attendance session and record models with policy rules.
- Teacher session start/pause/end APIs.
- Signed, rotating, short-lived QR tokens with replay protection.
- Full-screen projector display.
- Student scan pre-validation endpoint.
- Base QR configuration for admins (full policy center in Phase 14).

---

## Tasks

### A. Data model and rules

- [ ] Define `AttendanceSession` (class/section/subject, teacher, scheduled time, start/end, status, QR policy snapshot).
- [ ] Define `AttendanceRecord` (session, student, status, markedBy, markedAt, method, confidence, remarks).
- [ ] Define attendance statuses: `PRESENT`, `LATE`, `ABSENT`, `EXCUSED`.
- [ ] Define `QrScanAttempt` for validation/failure diagnostics.
- [ ] Define `AttendancePolicy` fields: scan window, late threshold (10 minutes), QR expiry, rotation interval, verification required. No hard-coded defaults; the admin must set the initial values.
- [ ] Treat the policy as a required prerequisite: block session creation/start until an active policy exists.
- [ ] Add uniqueness: one record per student per session; one active session per class/section/subject/time.
- [ ] Define timezone handling for session windows and late calculations in Asia/Kolkata (IST).

### B. Session lifecycle APIs

- [ ] `POST /sessions` to create a session (teacher assigned to class-subject only).
- [ ] `POST /sessions/:id/start` with validation of schedule, conflicts, and an active QR policy.
- [ ] Reject session start with a clear setup error when the admin has not configured QR expiry, rotation, and scan window.
- [ ] `POST /sessions/:id/pause` and `POST /sessions/:id/end`.
- [ ] `POST /sessions/:id/extend` with an audited reason.
- [ ] `GET /sessions/:id` with roster and current counts.
- [ ] `GET /teacher/sessions` for today/upcoming/past.
- [ ] Auto-close stale sessions and mark unresolved students absent via a scheduled job.
- [ ] Audit session create/start/pause/extend/end and policy overrides.

### C. Dynamic QR engine

- [ ] Design the token payload: session ID, nonce, issued-at, expiry, key ID.
- [ ] Sign tokens server-side (HMAC/JWT) and never expose the signing secret to clients.
- [ ] Rotate tokens at a configurable interval; invalidate previous token after a grace period.
- [ ] Validate signature, session status, time window, expiry, and clock skew.
- [ ] Prevent replay: one successful scan per student per rotation/session.
- [ ] Support key rotation without breaking active sessions.
- [ ] Add rate limits and anomaly logging for repeated invalid scans.
- [ ] Define offline/degraded behavior (no client-side QR forgery; fail closed).
- [ ] Build `GET /sessions/:id/qr` for the current token + display metadata.
- [ ] Build projector page: full-screen QR, session/class/subject, countdown, auto-refresh, connection indicator.
- [ ] Add a manual short code fallback only if policy allows it.

### D. Student scan pre-validation

- [ ] `POST /attendance/scan` accepting the QR token and authenticated student.
- [ ] Validate student enrollment in the session's class/section.
- [ ] Reject expired, reused, malformed, or wrong-session tokens with distinct safe errors.
- [ ] Check the allowed scanning window and late cutoff.
- [ ] Return a short-lived verification challenge ticket (consumed in Phase 6).
- [ ] Do not mark attendance at this step.

### E. Admin configuration (base)

- [ ] `GET/PATCH /admin/attendance-policy` for QR expiry, rotation, scan window, late threshold, verification requirement.
- [ ] Make policy setup mandatory: no session can start until the admin saves the initial QR configuration.
- [ ] Recommend starting values in the UI (e.g. 60-second QR, 10-minute window) without silently applying them.
- [ ] Store policy versions and audit changes.
- [ ] Expose read-only effective policy to teachers on the session screen.
- [ ] Defer per-class overrides and full rule builder to Phase 14.

### F. QA and docs

- [ ] Tests: token expiry, tampering, rotation, replay, wrong session, ineligible student.
- [ ] Tests: session conflict, unauthorized teacher, late boundary, auto-close.
- [ ] Frontend tests for start/end controls and projector countdown.
- [ ] Load-test QR generation/validation for a realistic classroom burst.
- [ ] Document the QR security model and clock-skew assumptions.

---

## Acceptance criteria

- [ ] Only the assigned teacher can start/end a session for a class-subject.
- [ ] The projector shows a QR that rotates and expires per policy.
- [ ] A tampered, expired, or replayed token is rejected.
- [ ] A student outside the class/section cannot obtain a verification ticket.
- [ ] Attendance is not marked merely by scanning.
- [ ] A stale session auto-closes and produces a reviewable absent list.
- [ ] A session cannot start until the admin has configured the QR policy.
- [ ] All session and policy changes are audited.

## Out of scope

- Face challenge and matching (Phase 6).
- Live dashboards (Phase 7).
- Per-class QR overrides and advanced rule builder (Phase 14).

## Risks / decisions

- Projector devices may have unreliable clocks; rely on server time, not client time.
- Token rotation interval vs scan latency must be tuned to avoid false rejections.
- Screenshot sharing of QR codes is expected; face verification and one-time tickets are the real controls.
- Decide whether geolocation/room binding is required; it was not in the brief.
