# Phase 11 — Attendance Dispute Center & Achievements

**Goal:** Let students challenge incorrect attendance with evidence and track outcomes, while rewarding consistent attendance with streaks, badges, and achievements.

**Depends on:** Phase 10
**Unlocks:** Phase 12
**Milestone:** M3

---

## Deliverables

- Dispute submission, evidence upload, review queue, and status tracking.
- Teacher/admin resolution workflow that updates attendance with audit.
- Notification hooks for students and parents.
- Achievement definitions, evaluation engine, streak logic, and badge UI.

---

## Tasks

### A. Dispute data model

- [ ] Define `AttendanceDispute` (student, attendance record/session, category, description, status, timestamps).
- [ ] Define `DisputeEvidence` (file metadata, storage key, uploader, scan status).
- [ ] Define statuses: `OPEN`, `UNDER_REVIEW`, `APPROVED`, `REJECTED`, `WITHDRAWN`.
- [ ] Define allowed transitions and who can perform each.
- [ ] Enforce one open dispute per attendance record per student.
- [ ] Add SLA/due date and resolution metadata.
- [ ] Audit every transition and evidence access.

### B. Dispute APIs

- [ ] `POST /student/disputes` with record validation and ownership checks.
- [ ] `GET /student/disputes` and `GET /student/disputes/:id`.
- [ ] `POST /student/disputes/:id/withdraw`.
- [ ] Evidence upload with type/size limits, malware scanning, and signed URLs.
- [ ] Teacher/admin review endpoints: list queue, assign, request more info, approve, reject.
- [ ] Approval updates the attendance record transactionally with a correction reason.
- [ ] Rejection requires a written reason.
- [ ] Queue notifications for the student and linked parents.
- [ ] Rate-limit submissions and prevent evidence leaks.

### C. Student dispute UI

- [ ] Build a dispute list with status chips and filters.
- [ ] Build a submission flow: select class/record → category → description → evidence → review.
- [ ] Show clear eligibility rules and evidence guidance.
- [ ] Build a dispute detail page with a timeline and resolution.
- [ ] Show "what happens next" and expected response time.
- [ ] Support withdrawing an open dispute with confirmation.
- [ ] Handle upload progress and failures.

### D. Review UI (teacher/admin)

- [ ] Build a review queue with filters and SLA indicators.
- [ ] Show the attendance record, student history, and evidence in one view.
- [ ] Provide approve/reject actions with mandatory notes.
- [ ] Prevent reviewers from deciding their own conflict-of-interest cases if policy requires.
- [ ] Show the resulting attendance change and audit entry.
- [ ] Add bulk actions only if safe and audited.

### E. Achievements and streaks

- [ ] Define achievement catalog: first attendance, 7/30/100-day streak, perfect month, comeback, early bird, subject champion.
- [ ] Define evaluation rules, thresholds, and Asia/Kolkata (IST) calendar behavior.
- [ ] Define `Achievement` and `StudentAchievement` (progress, unlockedAt, seenAt).
- [ ] Evaluate achievements event-driven after attendance changes and nightly for streaks.
- [ ] Make awards idempotent and reversible when records are corrected.
- [ ] Build `GET /student/achievements` with locked/unlocked progress.
- [ ] Build a badge gallery with progress bars and new-award celebration.
- [ ] Add streak display on the student dashboard.
- [ ] Avoid dark patterns and ensure achievements never encourage attending while ill (policy note).

### F. QA and docs

- [ ] Tests: dispute ownership, transitions, duplicate prevention, evidence authorization.
- [ ] Tests: approval updates attendance and audit; rejection does not change attendance.
- [ ] Tests: streak boundaries, IST calendar changes, corrections, and idempotent awards.
- [ ] Frontend tests for submission, timeline, and badge states.
- [ ] Playwright test: submit a dispute, approve it, and see the updated attendance.
- [ ] Document dispute policy, SLAs, and achievement rules.

---

## Acceptance criteria

- [ ] A student can dispute only their own attendance record and attach evidence.
- [ ] Only authorized teachers/admins can resolve disputes.
- [ ] Approval corrects attendance through the audited correction path.
- [ ] Students can track status and see the resolution reason.
- [ ] Dispute events notify the student and linked parents.
- [ ] Achievements and streaks update after attendance changes without duplicates.
- [ ] Correcting attendance reverses invalidated achievements correctly.

## Out of scope

- Appeals against a rejected dispute (note as future work).
- Cross-institution leaderboards.
- Parent-submitted disputes (parents can view status only unless policy says otherwise).

## Risks / decisions

- Evidence may contain sensitive images; define visibility, retention, and deletion rules.
- Dispute SLAs need staff ownership or the queue will stall.
- Achievement rules can create perverse incentives; review with academic staff.
